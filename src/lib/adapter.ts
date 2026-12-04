/**
 * Data layer: one small adapter interface with two implementations.
 *
 * - `local`     — browser localStorage. Default. The demo works with zero
 *                 config; data never leaves the visitor's browser.
 * - `supabase`  — Supabase Postgres (+ Auth, RLS, Storage). Used when
 *                 NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 *                 are set and the migrations in supabase/migrations/ applied.
 */
import type {
  Donation,
  Expense,
  LedgerState,
  StatementLine,
} from "./types";
import { seedState } from "./seed";
import { getSupabase } from "./supabase";

export interface DataAdapter {
  readonly kind: "local" | "supabase";
  load(): Promise<LedgerState>;
  saveDonation(d: Donation): Promise<void>;
  saveExpense(e: Expense): Promise<void>;
  updateExpense(id: string, patch: Partial<Expense>): Promise<void>;
  saveStatementLines(lines: StatementLine[]): Promise<void>;
  updateStatementLine(id: string, patch: Partial<StatementLine>): Promise<void>;
  /** Upload a receipt file; returns a URL/path to store on the expense. */
  uploadReceipt(file: File): Promise<{ name: string; url: string }>;
  reset(): Promise<LedgerState>;
}

const LOCAL_KEY = "ledgerflow-state-v1";

/* ---------------- local adapter (localStorage) ---------------- */

class LocalAdapter implements DataAdapter {
  readonly kind = "local" as const;

  private read(): LedgerState {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) return JSON.parse(raw) as LedgerState;
    } catch {
      /* corrupted storage -> reseed below */
    }
    const seed = seedState();
    localStorage.setItem(LOCAL_KEY, JSON.stringify(seed));
    return seed;
  }

  private write(state: LedgerState): void {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
  }

  async load(): Promise<LedgerState> {
    return this.read();
  }

  async saveDonation(d: Donation): Promise<void> {
    const s = this.read();
    s.donations = [d, ...s.donations];
    this.write(s);
  }

  async saveExpense(e: Expense): Promise<void> {
    const s = this.read();
    s.expenses = [e, ...s.expenses];
    this.write(s);
  }

  async updateExpense(id: string, patch: Partial<Expense>): Promise<void> {
    const s = this.read();
    s.expenses = s.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e));
    this.write(s);
  }

  async saveStatementLines(lines: StatementLine[]): Promise<void> {
    const s = this.read();
    s.statementLines = [...lines, ...s.statementLines];
    this.write(s);
  }

  async updateStatementLine(id: string, patch: Partial<StatementLine>): Promise<void> {
    const s = this.read();
    s.statementLines = s.statementLines.map((l) =>
      l.id === id ? { ...l, ...patch } : l
    );
    this.write(s);
  }

  /** Local mode: keep the file as a data URL in the stored record. */
  async uploadReceipt(file: File): Promise<{ name: string; url: string }> {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { name: file.name, url };
  }

  async reset(): Promise<LedgerState> {
    const seed = seedState();
    this.write(seed);
    return seed;
  }
}

/* ---------------- supabase adapter ---------------- */

function toDbDonation(d: Donation) {
  return {
    id: d.id,
    donor: d.donor,
    fund_id: d.fundId,
    amount: d.amount,
    method: d.method,
    date: d.date,
    note: d.note ?? null,
  };
}

function fromDbDonation(r: Record<string, unknown>): Donation {
  return {
    id: String(r.id),
    donor: String(r.donor),
    fundId: String(r.fund_id),
    amount: Number(r.amount),
    method: r.method as Donation["method"],
    date: String(r.date),
    note: (r.note as string | null) ?? undefined,
  };
}

function toDbExpense(e: Expense) {
  return {
    id: e.id,
    title: e.title,
    category: e.category,
    amount: e.amount,
    date: e.date,
    status: e.status,
    submitted_by: e.submittedBy,
    receipt_name: e.receiptName ?? null,
    receipt_url: e.receiptUrl ?? null,
  };
}

function fromDbExpense(r: Record<string, unknown>): Expense {
  return {
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    amount: Number(r.amount),
    date: String(r.date),
    status: r.status as Expense["status"],
    submittedBy: String(r.submitted_by),
    receiptName: (r.receipt_name as string | null) ?? undefined,
    receiptUrl: (r.receipt_url as string | null) ?? undefined,
  };
}

function toDbLine(l: StatementLine) {
  return {
    id: l.id,
    date: l.date,
    description: l.description,
    amount: l.amount,
    reconciled: l.reconciled,
    matched_ledger_id: l.matchedLedgerId ?? null,
    matched_ledger_kind: l.matchedLedgerKind ?? null,
  };
}

function fromDbLine(r: Record<string, unknown>): StatementLine {
  return {
    id: String(r.id),
    date: String(r.date),
    description: String(r.description),
    amount: Number(r.amount),
    reconciled: Boolean(r.reconciled),
    matchedLedgerId: (r.matched_ledger_id as string | null) ?? undefined,
    matchedLedgerKind: (r.matched_ledger_kind as string | null) as
      | StatementLine["matchedLedgerKind"]
      | undefined,
  };
}

class SupabaseAdapter implements DataAdapter {
  readonly kind = "supabase" as const;

  private sb() {
    const c = getSupabase();
    if (!c) throw new Error("Supabase is not configured");
    return c;
  }

  async load(): Promise<LedgerState> {
    const sb = this.sb();
    const [funds, donations, expenses, lines] = await Promise.all([
      sb.from("funds").select("*"),
      sb.from("donations").select("*").order("date", { ascending: false }),
      sb.from("expenses").select("*").order("date", { ascending: false }),
      sb.from("statement_lines").select("*").order("date", { ascending: false }),
    ]);
    for (const r of [funds, donations, expenses, lines]) {
      if (r.error) throw new Error(r.error.message);
    }
    const seed = seedState();
    return {
      openingBankBalance: seed.openingBankBalance,
      funds: (funds.data ?? []).map((f: Record<string, unknown>) => ({
        id: String(f.id),
        name: String(f.name),
        openingBalance: Number(f.opening_balance),
      })),
      donations: (donations.data ?? []).map(fromDbDonation),
      expenses: (expenses.data ?? []).map(fromDbExpense),
      statementLines: (lines.data ?? []).map(fromDbLine),
    };
  }

  async saveDonation(d: Donation): Promise<void> {
    const { error } = await this.sb().from("donations").insert(toDbDonation(d));
    if (error) throw new Error(error.message);
  }

  async saveExpense(e: Expense): Promise<void> {
    const { error } = await this.sb().from("expenses").insert(toDbExpense(e));
    if (error) throw new Error(error.message);
  }

  async updateExpense(id: string, patch: Partial<Expense>): Promise<void> {
    const dbPatch: Record<string, unknown> = {};
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.category !== undefined) dbPatch.category = patch.category;
    if (patch.amount !== undefined) dbPatch.amount = patch.amount;
    if (patch.date !== undefined) dbPatch.date = patch.date;
    if (patch.receiptName !== undefined) dbPatch.receipt_name = patch.receiptName;
    if (patch.receiptUrl !== undefined) dbPatch.receipt_url = patch.receiptUrl;
    const { error } = await this.sb()
      .from("expenses")
      .update(dbPatch)
      .eq("id", id);
    if (error) throw new Error(error.message);
  }

  async saveStatementLines(lines: StatementLine[]): Promise<void> {
    const { error } = await this.sb()
      .from("statement_lines")
      .insert(lines.map(toDbLine));
    if (error) throw new Error(error.message);
  }

  async updateStatementLine(id: string, patch: Partial<StatementLine>): Promise<void> {
    const { error } = await this.sb()
      .from("statement_lines")
      .update({
        reconciled: patch.reconciled,
        matched_ledger_id: patch.matchedLedgerId ?? null,
        matched_ledger_kind: patch.matchedLedgerKind ?? null,
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
  }

  /** Supabase mode: receipt files go to the private `receipts` Storage bucket. */
  async uploadReceipt(file: File): Promise<{ name: string; url: string }> {
    const sb = this.sb();
    const path = `${Date.now()}-${file.name}`;
    const { error } = await sb.storage.from("receipts").upload(path, file);
    if (error) throw new Error(error.message);
    return { name: file.name, url: path };
  }

  async reset(): Promise<LedgerState> {
    // No destructive reset against a shared database from the demo UI.
    return this.load();
  }
}

/** Pick the adapter: Supabase when configured, otherwise local. */
export function createAdapter(): DataAdapter {
  return getSupabase() ? new SupabaseAdapter() : new LocalAdapter();
}
