"use client";

import { useMemo, useRef, useState } from "react";
import { useLedger } from "@/lib/store";
import { parseStatementCsv } from "@/lib/csv";
import { money } from "@/lib/types";
import { Card, Stat } from "@/components/ui";

interface LedgerOption {
  id: string;
  kind: "donation" | "expense";
  label: string;
  amount: number;
  date: string;
}

/** Suggested match: same amount (within 1p), closest in date first. */
function suggest(
  lineAmount: number,
  options: LedgerOption[]
): LedgerOption | null {
  const same = options.filter((o) => Math.abs(Math.abs(o.amount) - Math.abs(lineAmount)) < 0.011);
  if (same.length === 0) return null;
  return same[0];
}

export default function ReconcilePage() {
  const { state, loading, importStatement, reconcileLine, role } = useLedger();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const options: LedgerOption[] = useMemo(() => {
    if (!state) return [];
    const donations: LedgerOption[] = state.donations.map((d) => ({
      id: d.id, kind: "donation", label: `Donation — ${d.donor}`, amount: d.amount, date: d.date,
    }));
    const expenses: LedgerOption[] = state.expenses
      .filter((e) => e.status === "approved")
      .map((e) => ({ id: e.id, kind: "expense", label: `Expense — ${e.title}`, amount: e.amount, date: e.date }));
    return [...donations, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
  }, [state]);

  const sortedLines = useMemo(() => {
    if (!state) return [];
    return [...state.statementLines].sort((a, b) => a.date.localeCompare(b.date));
  }, [state]);

  // Running balance over statement lines in date order.
  const running = useMemo(() => {
    if (!state) return new Map<string, number>();
    let bal = state.openingBankBalance;
    const map = new Map<string, number>();
    for (const l of sortedLines) {
      bal += l.amount;
      map.set(l.id, bal);
    }
    return map;
  }, [state, sortedLines]);

  async function handleFile(file: File) {
    setBusy(true);
    try {
      const text = await file.text();
      const { lines, skipped } = parseStatementCsv(text);
      if (lines.length === 0) {
        setMsg("No usable lines found in that file. Expected columns: date,description,amount.");
        return;
      }
      await importStatement(lines);
      setMsg(`Imported ${lines.length} statement line${lines.length === 1 ? "" : "s"}${skipped ? ` (${skipped} row${skipped === 1 ? "" : "s"} skipped)` : ""}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function loadSample() {
    setBusy(true);
    try {
      const res = await fetch("sample-bank-statement.csv");
      if (!res.ok) throw new Error(`Could not load the sample CSV (${res.status}).`);
      const { lines, skipped } = parseStatementCsv(await res.text());
      await importStatement(lines);
      setMsg(`Imported ${lines.length} sample statement lines${skipped ? ` (${skipped} skipped)` : ""}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !state) return <p className="text-gray-500">Loading…</p>;
  const canEdit = role !== "viewer";
  const reconciled = sortedLines.filter((l) => l.reconciled);
  const unreconciled = sortedLines.filter((l) => !l.reconciled);
  const closing = state.openingBankBalance + sortedLines.reduce((s, l) => s + l.amount, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Bank reconciliation</h1>
      <p className="text-sm text-gray-600">
        Import a bank statement (CSV: <code>date,description,amount</code>), then match
        each line to a ledger entry. Positive amounts are money in, negative are money out.
      </p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Opening balance" value={money(state.openingBankBalance)} />
        <Stat label="Statement lines" value={String(sortedLines.length)} sub={`${reconciled.length} reconciled · ${unreconciled.length} outstanding`} />
        <Stat label="Closing balance" value={money(closing)} sub="Opening + all statement lines" />
        <Stat label="Unreconciled total" value={money(unreconciled.reduce((s, l) => s + l.amount, 0))} sub={`${unreconciled.length} line${unreconciled.length === 1 ? "" : "s"} to clear`} />
      </div>

      <Card title="Import a statement">
        {!canEdit && <p className="mb-3 text-sm text-amber-700">Viewers are read-only.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            disabled={!canEdit || busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
            className="w-auto"
          />
          <span className="text-sm text-gray-500">or</span>
          <button onClick={loadSample} disabled={!canEdit || busy} className="rounded-md bg-ledger-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
            Load sample statement
          </button>
          <a href="sample-bank-statement.csv" download className="text-sm text-ledger-600 underline">
            Download the sample CSV
          </a>
        </div>
        {msg && <p className="mt-3 text-sm text-ledger-700">{msg}</p>}
      </Card>

      {sortedLines.length > 0 && (
        <Card title="Statement lines">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Description</th>
                  <th className="py-2 pr-2 text-right">Amount</th>
                  <th className="py-2 pr-2 text-right">Running balance</th>
                  <th className="py-2 pr-2">Match</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedLines.map((line) => {
                  const suggestion = line.reconciled ? null : suggest(line.amount, options);
                  const matched = line.matchedLedgerId
                    ? options.find((o) => o.id === line.matchedLedgerId)
                    : null;
                  return (
                    <tr key={line.id} className="border-b align-top">
                      <td className="py-2 pr-2 whitespace-nowrap">{line.date}</td>
                      <td className="py-2 pr-2">{line.description}</td>
                      <td className={`py-2 pr-2 text-right font-medium ${line.amount < 0 ? "text-red-700" : "text-green-700"}`}>
                        {money(line.amount)}
                      </td>
                      <td className="py-2 pr-2 text-right">{money(running.get(line.id) ?? 0)}</td>
                      <td className="py-2 pr-2">
                        {line.reconciled ? (
                          <span className="text-gray-600">
                            {matched ? `${matched.label} (${money(matched.amount)})` : "Matched"}
                          </span>
                        ) : (
                          <span className="flex flex-wrap items-center gap-2">
                            <select
                              value={selected[line.id] ?? (suggestion ? `${suggestion.kind}:${suggestion.id}` : "")}
                              onChange={(e) => setSelected((s) => ({ ...s, [line.id]: e.target.value }))}
                              disabled={!canEdit}
                              className="w-64"
                              aria-label={`Match for ${line.description}`}
                            >
                              <option value="">— No match —</option>
                              {options.map((o) => (
                                <option key={`${o.kind}:${o.id}`} value={`${o.kind}:${o.id}`}>
                                  {o.label} · {o.date} · {money(o.amount)}
                                </option>
                              ))}
                            </select>
                            <button
                              disabled={!canEdit}
                              onClick={() => {
                                const val = selected[line.id] ?? (suggestion ? `${suggestion.kind}:${suggestion.id}` : "");
                                if (!val) return;
                                const [kind, id] = val.split(":");
                                reconcileLine(line.id, { id, kind: kind as "donation" | "expense" });
                              }}
                              className="rounded bg-ledger-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-40"
                            >
                              Reconcile
                            </button>
                            {suggestion && !selected[line.id] && (
                              <span className="text-xs text-gray-500">Suggested: {suggestion.label}</span>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right">
                        {line.reconciled ? (
                          <span>
                            <span className="mr-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Reconciled</span>
                            <button
                              disabled={!canEdit}
                              onClick={() => reconcileLine(line.id, null)}
                              className="text-xs text-ledger-600 underline disabled:opacity-40"
                            >
                              Undo
                            </button>
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Unreconciled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
