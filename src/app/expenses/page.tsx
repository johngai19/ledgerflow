"use client";

import { useMemo, useRef, useState } from "react";
import { useLedger } from "@/lib/store";
import { EXPENSE_CATEGORIES, money, type ExpenseStatus } from "@/lib/types";
import { Card } from "@/components/ui";

const STATUS_STYLE: Record<ExpenseStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

export default function ExpensesPage() {
  const { state, loading, addExpense, setExpenseStatus, role, adapterKind } = useLedger();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterStatus, setFilterStatus] = useState<"all" | ExpenseStatus>("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    if (!state) return [];
    return [...state.expenses]
      .filter((e) => (filterStatus === "all" ? true : e.status === filterStatus))
      .filter((e) => (filterCategory === "all" ? true : e.category === filterCategory))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state, filterStatus, filterCategory]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!title.trim() || !(value > 0)) {
      setMsg("Enter a title and an amount greater than zero.");
      return;
    }
    setBusy(true);
    try {
      const file = fileRef.current?.files?.[0] ?? null;
      await addExpense(
        { title: title.trim(), category, amount: value, date },
        file
      );
      setMsg(`Submitted ${money(value)} — “${title.trim()}” is now pending approval.`);
      setTitle("");
      setAmount("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !state) return <p className="text-gray-500">Loading…</p>;
  const canSubmit = role !== "viewer";
  const canApprove = role === "admin";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Expenses</h1>

      <Card title="Submit an expense">
        {!canSubmit && <p className="mb-3 text-sm text-amber-700">Viewers are read-only.</p>}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <label htmlFor="exp-title">What was it for?</label>
            <input id="exp-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hall heating — December" disabled={!canSubmit} />
          </div>
          <div>
            <label htmlFor="exp-amount">Amount (£)</label>
            <input id="exp-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" disabled={!canSubmit} />
          </div>
          <div>
            <label htmlFor="exp-category">Category</label>
            <select id="exp-category" value={category} onChange={(e) => setCategory(e.target.value)} disabled={!canSubmit}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="exp-date">Date</label>
            <input id="exp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={!canSubmit} />
          </div>
          <div>
            <label htmlFor="exp-receipt">Receipt (optional)</label>
            <input id="exp-receipt" ref={fileRef} type="file" accept="image/*,.pdf" disabled={!canSubmit} />
            <p className="mt-1 text-xs text-gray-500">
              {adapterKind === "supabase"
                ? "Stored in the private Supabase Storage bucket “receipts”."
                : "Stored with the expense in this browser (local mode)."}
            </p>
          </div>
          <div className="md:col-span-3">
            <button type="submit" disabled={!canSubmit || busy} className="rounded-md bg-ledger-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
              {busy ? "Submitting…" : "Submit for approval"}
            </button>
            {msg && <span className="ml-3 text-sm text-ledger-700">{msg}</span>}
          </div>
        </form>
      </Card>

      <Card title={`Expenses (${filtered.length})`}>
        <div className="mb-4 flex flex-wrap gap-3">
          <div>
            <label htmlFor="filter-status">Status</label>
            <select id="filter-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as "all" | ExpenseStatus)}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-cat">Category</label>
            <select id="filter-cat" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        {!canApprove && (
          <p className="mb-3 text-sm text-gray-600">Only an admin can approve or reject expenses. (Demo: switch the role in the header to admin.)</p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-2">Date</th>
                <th className="py-2 pr-2">Expense</th>
                <th className="py-2 pr-2">Category</th>
                <th className="py-2 pr-2">Receipt</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 text-right">Amount</th>
                <th className="py-2 text-right">Decision</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} className="border-b align-top">
                  <td className="py-2 pr-2 whitespace-nowrap">{e.date}</td>
                  <td className="py-2 pr-2">
                    {e.title}
                    <span className="block text-xs text-gray-500">by {e.submittedBy}</span>
                  </td>
                  <td className="py-2 pr-2">{e.category}</td>
                  <td className="py-2 pr-2">
                    {e.receiptName ? (
                      e.receiptUrl?.startsWith("data:") ? (
                        <a className="text-ledger-600 underline" href={e.receiptUrl} download={e.receiptName}>{e.receiptName}</a>
                      ) : (
                        <span title={e.receiptUrl}>{e.receiptName}</span>
                      )
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="py-2 pr-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[e.status]}`}>{e.status}</span>
                  </td>
                  <td className="py-2 text-right font-medium">{money(e.amount)}</td>
                  <td className="py-2 text-right">
                    {e.status === "pending" && canApprove ? (
                      <span className="space-x-2 whitespace-nowrap">
                        <button onClick={() => setExpenseStatus(e.id, "approved")} className="rounded bg-green-600 px-2 py-1 text-xs font-medium text-white">Approve</button>
                        <button onClick={() => setExpenseStatus(e.id, "rejected")} className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white">Reject</button>
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="py-4 text-center text-gray-500">No expenses match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
