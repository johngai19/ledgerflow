"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  Donation,
  Expense,
  ExpenseStatus,
  LedgerState,
  Role,
  StatementLine,
} from "./types";
import { uid } from "./types";
import { createAdapter, type DataAdapter } from "./adapter";
import { seedState, SAMPLE_ORG_NAME } from "./seed";
import { getSupabase, supabaseConfigured } from "./supabase";

export interface LedgerContextValue {
  state: LedgerState | null;
  loading: boolean;
  error: string | null;
  adapterKind: "local" | "supabase";
  supabaseConfigured: boolean;
  /** Demo role switcher (local mode). In Supabase mode the role comes from the profiles table. */
  role: Role;
  setRole: (r: Role) => void;
  userEmail: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  addDonation: (d: Omit<Donation, "id">) => Promise<void>;
  addExpense: (
    e: Omit<Expense, "id" | "status" | "submittedBy">,
    receipt?: File | null
  ) => Promise<void>;
  setExpenseStatus: (id: string, status: ExpenseStatus) => Promise<void>;
  importStatement: (lines: Omit<StatementLine, "id" | "reconciled">[]) => Promise<void>;
  reconcileLine: (
    lineId: string,
    match: { id: string; kind: "donation" | "expense" } | null
  ) => Promise<void>;
  resetSampleData: () => Promise<void>;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error("useLedger must be used inside <LedgerProvider>");
  return ctx;
}

/** Fund balance = opening balance + donations − approved expenses. */
export function fundBalance(state: LedgerState, fundId: string): number {
  const fund = state.funds.find((f) => f.id === fundId);
  if (!fund) return 0;
  const income = state.donations
    .filter((d) => d.fundId === fundId)
    .reduce((s, d) => s + d.amount, 0);
  // Expenses are not fund-scoped in this demo; they draw on the General Fund.
  const out =
    fundId === "fund-general"
      ? state.expenses
          .filter((e) => e.status === "approved")
          .reduce((s, e) => s + e.amount, 0)
      : 0;
  return fund.openingBalance + income - out;
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [adapter] = useState<DataAdapter>(() => createAdapter());
  const [state, setState] = useState<LedgerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<Role>("admin");
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adapter
      .load()
      .then((s) => {
        if (!cancelled) setState(s);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
          setState(seedState());
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  // Supabase Auth session (only when configured).
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email ?? null);
      if (data.session) {
        sb.from("profiles")
          .select("role")
          .eq("id", data.session.user.id)
          .single()
          .then(({ data: p }) => {
            if (p?.role) setRole(p.role as Role);
          });
      }
    });
    const { data: sub } = sb.auth.onAuthStateChange((_ev, session) => {
      setUserEmail(session?.user.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const run = useCallback(
    async (fn: (s: LedgerState) => LedgerState, persist: () => Promise<void>) => {
      try {
        await persist();
        setState((prev) => (prev ? fn(prev) : prev));
        setError(null);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : String(e));
        throw e;
      }
    },
    []
  );

  const addDonation = useCallback(
    async (d: Omit<Donation, "id">) => {
      const full: Donation = { ...d, id: uid() };
      await run(
        (s) => ({ ...s, donations: [full, ...s.donations] }),
        () => adapter.saveDonation(full)
      );
    },
    [adapter, run]
  );

  const addExpense = useCallback(
    async (
      e: Omit<Expense, "id" | "status" | "submittedBy">,
      receipt?: File | null
    ) => {
      let receiptName: string | undefined;
      let receiptUrl: string | undefined;
      if (receipt) {
        const up = await adapter.uploadReceipt(receipt);
        receiptName = up.name;
        receiptUrl = up.url;
      }
      const full: Expense = {
        ...e,
        id: uid(),
        status: "pending",
        submittedBy: userEmail ?? "Demo treasurer",
        receiptName,
        receiptUrl,
      };
      await run(
        (s) => ({ ...s, expenses: [full, ...s.expenses] }),
        () => adapter.saveExpense(full)
      );
    },
    [adapter, run, userEmail]
  );

  const setExpenseStatus = useCallback(
    async (id: string, status: ExpenseStatus) => {
      await run(
        (s) => ({
          ...s,
          expenses: s.expenses.map((x) => (x.id === id ? { ...x, status } : x)),
        }),
        () => adapter.updateExpense(id, { status })
      );
    },
    [adapter, run]
  );

  const importStatement = useCallback(
    async (lines: Omit<StatementLine, "id" | "reconciled">[]) => {
      const full: StatementLine[] = lines.map((l) => ({
        ...l,
        id: uid(),
        reconciled: false,
      }));
      await run(
        (s) => ({ ...s, statementLines: [...full, ...s.statementLines] }),
        () => adapter.saveStatementLines(full)
      );
    },
    [adapter, run]
  );

  const reconcileLine = useCallback(
    async (
      lineId: string,
      match: { id: string; kind: "donation" | "expense" } | null
    ) => {
      const patch: Partial<StatementLine> = match
        ? {
            reconciled: true,
            matchedLedgerId: match.id,
            matchedLedgerKind: match.kind,
          }
        : { reconciled: false, matchedLedgerId: undefined, matchedLedgerKind: undefined };
      await run(
        (s) => ({
          ...s,
          statementLines: s.statementLines.map((l) =>
            l.id === lineId ? { ...l, ...patch } : l
          ),
        }),
        () => adapter.updateStatementLine(lineId, patch)
      );
    },
    [adapter, run]
  );

  const resetSampleData = useCallback(async () => {
    const fresh = await adapter.reset();
    setState(fresh);
  }, [adapter]);

  const signIn = useCallback(async (email: string, password: string) => {
    const sb = getSupabase();
    if (!sb) return "Supabase is not configured — the demo runs on the local adapter.";
    const { error: err } = await sb.auth.signInWithPassword({ email, password });
    return err ? err.message : null;
  }, []);

  const signOut = useCallback(async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    setUserEmail(null);
    setRole("viewer");
  }, []);

  const value = useMemo<LedgerContextValue>(
    () => ({
      state,
      loading,
      error,
      adapterKind: adapter.kind,
      supabaseConfigured,
      role,
      setRole,
      userEmail,
      signIn,
      signOut,
      addDonation,
      addExpense,
      setExpenseStatus,
      importStatement,
      reconcileLine,
      resetSampleData,
    }),
    [
      state, loading, error, adapter, role, userEmail,
      signIn, signOut, addDonation, addExpense, setExpenseStatus,
      importStatement, reconcileLine, resetSampleData,
    ]
  );

  return (
    <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
  );
}

export { SAMPLE_ORG_NAME };
