"use client";

import { useMemo, useState } from "react";
import { useLedger } from "@/lib/store";
import { DONATION_METHODS, money, type Donation } from "@/lib/types";
import { Card } from "@/components/ui";

export default function DonationsPage() {
  const { state, loading, addDonation, role } = useLedger();
  const [donor, setDonor] = useState("");
  const [fundId, setFundId] = useState("fund-general");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Donation["method"]>("bank transfer");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [filterFund, setFilterFund] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!state) return [];
    return [...state.donations]
      .filter((d) => (filterFund === "all" ? true : d.fundId === filterFund))
      .filter((d) => (from ? d.date >= from : true))
      .filter((d) => (to ? d.date <= to : true))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state, filterFund, from, to]);

  const filteredTotal = filtered.reduce((s, d) => s + d.amount, 0);

  const monthly = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of filtered) {
      const k = d.date.slice(0, 7);
      map.set(k, (map.get(k) ?? 0) + d.amount);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!donor.trim() || !(value > 0)) {
      setMsg("Enter a donor name and an amount greater than zero.");
      return;
    }
    await addDonation({ donor: donor.trim(), fundId, amount: value, method, date, note: note.trim() || undefined });
    setMsg(`Recorded ${money(value)} from ${donor.trim()}.`);
    setDonor("");
    setAmount("");
    setNote("");
  }

  if (loading || !state) return <p className="text-gray-500">Loading…</p>;
  const canEdit = role !== "viewer";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Donations &amp; giving</h1>

      <Card title="Record a donation">
        {!canEdit && <p className="mb-3 text-sm text-amber-700">Viewers are read-only — switch to treasurer or admin to record donations.</p>}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="donor">Donor</label>
            <input id="donor" value={donor} onChange={(e) => setDonor(e.target.value)} placeholder="e.g. Sample Donor A" disabled={!canEdit} />
          </div>
          <div>
            <label htmlFor="fund">Fund</label>
            <select id="fund" value={fundId} onChange={(e) => setFundId(e.target.value)} disabled={!canEdit}>
              {state.funds.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="amount">Amount (£)</label>
            <input id="amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" disabled={!canEdit} />
          </div>
          <div>
            <label htmlFor="method">Method</label>
            <select id="method" value={method} onChange={(e) => setMethod(e.target.value as Donation["method"])} disabled={!canEdit}>
              {DONATION_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={!canEdit} />
          </div>
          <div>
            <label htmlFor="note">Note (optional)</label>
            <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Monthly giving" disabled={!canEdit} />
          </div>
          <div className="md:col-span-3">
            <button type="submit" disabled={!canEdit} className="rounded-md bg-ledger-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
              Record donation
            </button>
            {msg && <span className="ml-3 text-sm text-ledger-700">{msg}</span>}
          </div>
        </form>
      </Card>

      <Card title={`Donations (${filtered.length}) — total ${money(filteredTotal)}`}>
        <div className="mb-4 flex flex-wrap gap-3">
          <div>
            <label htmlFor="filter-fund">Fund</label>
            <select id="filter-fund" value={filterFund} onChange={(e) => setFilterFund(e.target.value)}>
              <option value="all">All funds</option>
              {state.funds.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label htmlFor="to">To</label>
            <input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-2">Date</th>
                <th className="py-2 pr-2">Donor</th>
                <th className="py-2 pr-2">Fund</th>
                <th className="py-2 pr-2">Method</th>
                <th className="py-2 pr-2">Note</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className="border-b">
                  <td className="py-2 pr-2">{d.date}</td>
                  <td className="py-2 pr-2">{d.donor}</td>
                  <td className="py-2 pr-2">{state.funds.find((f) => f.id === d.fundId)?.name ?? d.fundId}</td>
                  <td className="py-2 pr-2 capitalize">{d.method}</td>
                  <td className="py-2 pr-2 text-gray-500">{d.note ?? "—"}</td>
                  <td className="py-2 text-right font-medium">{money(d.amount)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="py-4 text-center text-gray-500">No donations match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Monthly totals (filtered)">
        {monthly.length === 0 ? (
          <p className="text-sm text-gray-500">No donations in this selection.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {monthly.map(([m, total]) => (
              <li key={m} className="flex justify-between">
                <span>{new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</span>
                <span className="font-semibold">{money(total)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
