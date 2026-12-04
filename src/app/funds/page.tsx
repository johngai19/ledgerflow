"use client";

import { useMemo } from "react";
import { useLedger, fundBalance } from "@/lib/store";
import { money } from "@/lib/types";
import { Card, GroupedBars } from "@/components/ui";

export default function FundsPage() {
  const { state, loading } = useLedger();

  const months = useMemo(() => {
    const out: string[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    return out;
  }, []);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of (state?.expenses ?? []).filter((x) => x.status === "approved")) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [state]);

  const byFund = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of state?.donations ?? []) {
      map.set(d.fundId, (map.get(d.fundId) ?? 0) + d.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [state]);

  if (loading || !state) return <p className="text-gray-500">Loading…</p>;

  const incomeByMonth = months.map((m) =>
    state.donations.filter((d) => d.date.slice(0, 7) === m).reduce((s, d) => s + d.amount, 0)
  );
  const expenseByMonth = months.map((m) =>
    state.expenses
      .filter((e) => e.status === "approved" && e.date.slice(0, 7) === m)
      .reduce((s, e) => s + e.amount, 0)
  );
  const monthLabel = (m: string) =>
    new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Funds &amp; reports</h1>

      <Card title="Fund balances">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-2">Fund</th>
                <th className="py-2 pr-2 text-right">Opening</th>
                <th className="py-2 pr-2 text-right">Donations in</th>
                <th className="py-2 pr-2 text-right">Approved expenses out*</th>
                <th className="py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {state.funds.map((f) => {
                const income = state.donations.filter((d) => d.fundId === f.id).reduce((s, d) => s + d.amount, 0);
                const out = f.id === "fund-general"
                  ? state.expenses.filter((e) => e.status === "approved").reduce((s, e) => s + e.amount, 0)
                  : 0;
                return (
                  <tr key={f.id} className="border-b">
                    <td className="py-2 pr-2 font-medium">{f.name}</td>
                    <td className="py-2 pr-2 text-right">{money(f.openingBalance)}</td>
                    <td className="py-2 pr-2 text-right text-green-700">{money(income)}</td>
                    <td className="py-2 pr-2 text-right text-red-700">{out ? `−${money(out)}` : "—"}</td>
                    <td className="py-2 text-right font-bold">{money(fundBalance(state, f.id))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          * In this demo, expenses are charged against the General Fund; restricted
          funds (Building, Missions) only receive donations.
        </p>
      </Card>

      <Card title="Income vs approved expenses — last 6 months">
        <GroupedBars labels={months.map(monthLabel)} income={incomeByMonth} expense={expenseByMonth} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-2 pr-2">Month</th>
                <th className="py-2 pr-2 text-right">Income</th>
                <th className="py-2 pr-2 text-right">Expenses</th>
                <th className="py-2 text-right">Net</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => (
                <tr key={m} className="border-b">
                  <td className="py-2 pr-2">{new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</td>
                  <td className="py-2 pr-2 text-right text-green-700">{money(incomeByMonth[i])}</td>
                  <td className="py-2 pr-2 text-right text-red-700">{money(expenseByMonth[i])}</td>
                  <td className={`py-2 text-right font-medium ${incomeByMonth[i] - expenseByMonth[i] >= 0 ? "" : "text-red-700"}`}>
                    {money(incomeByMonth[i] - expenseByMonth[i])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Donations by fund">
          <ul className="space-y-2 text-sm">
            {byFund.map(([fundId, total]) => (
              <li key={fundId} className="flex justify-between">
                <span>{state.funds.find((f) => f.id === fundId)?.name ?? fundId}</span>
                <span className="font-semibold">{money(total)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Approved expenses by category">
          <ul className="space-y-2 text-sm">
            {byCategory.length === 0 && <li className="text-gray-500">No approved expenses yet.</li>}
            {byCategory.map(([cat, total]) => (
              <li key={cat} className="flex justify-between">
                <span>{cat}</span>
                <span className="font-semibold">{money(total)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
