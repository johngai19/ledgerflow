"use client";

import Link from "next/link";
import { useLedger, fundBalance } from "@/lib/store";
import { money } from "@/lib/types";
import { Card, Stat, GroupedBars } from "@/components/ui";

function monthKey(d: string) {
  return d.slice(0, 7);
}

export default function Dashboard() {
  const { state, loading, role } = useLedger();

  if (loading || !state) {
    return <p className="text-gray-500">Loading ledger…</p>;
  }

  const totalIncome = state.donations.reduce((s, d) => s + d.amount, 0);
  const totalApproved = state.expenses
    .filter((e) => e.status === "approved")
    .reduce((s, e) => s + e.amount, 0);
  const pendingCount = state.expenses.filter((e) => e.status === "pending").length;
  const pendingTotal = state.expenses
    .filter((e) => e.status === "pending")
    .reduce((s, e) => s + e.amount, 0);
  const unreconciled = state.statementLines.filter((l) => !l.reconciled).length;
  const balance =
    state.openingBankBalance +
    state.statementLines.reduce((s, l) => s + l.amount, 0);

  // Last 6 months, income vs approved expenses.
  const months: string[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const incomeByMonth = months.map((m) =>
    state.donations.filter((d) => monthKey(d.date) === m).reduce((s, d) => s + d.amount, 0)
  );
  const expenseByMonth = months.map((m) =>
    state.expenses
      .filter((e) => e.status === "approved" && monthKey(e.date) === m)
      .reduce((s, e) => s + e.amount, 0)
  );
  const monthLabel = (m: string) =>
    new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short" });

  const recentDonations = [...state.donations].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const recentExpenses = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-gray-600">
          A treasurer&apos;s view of the Demo Community Fund — sample data only.
          {role === "viewer" && " You are signed in as a viewer (read-only)."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total donations" value={money(totalIncome)} sub={`${state.donations.length} gifts recorded`} />
        <Stat label="Approved expenses" value={money(totalApproved)} sub={`${state.expenses.filter((e) => e.status === "approved").length} approved`} />
        <Stat label="Awaiting approval" value={money(pendingTotal)} sub={`${pendingCount} expense${pendingCount === 1 ? "" : "s"} pending`} />
        <Stat label="Bank balance (statements)" value={money(balance)} sub={`${unreconciled} statement line${unreconciled === 1 ? "" : "s"} unreconciled`} />
      </div>

      <Card title="Income vs approved expenses — last 6 months">
        <GroupedBars labels={months.map(monthLabel)} income={incomeByMonth} expense={expenseByMonth} />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Fund balances" action={<Link className="text-sm text-ledger-600 underline" href="/funds">All funds &amp; reports →</Link>}>
          <ul className="space-y-2">
            {state.funds.map((f) => (
              <li key={f.id} className="flex justify-between text-sm">
                <span>{f.name}</span>
                <span className="font-semibold">{money(fundBalance(state, f.id))}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Needs attention" action={<Link className="text-sm text-ledger-600 underline" href="/expenses">Expenses →</Link>}>
          {pendingCount === 0 && unreconciled === 0 ? (
            <p className="text-sm text-gray-500">Nothing outstanding — every expense is decided and every statement line is reconciled.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {pendingCount > 0 && <li>• {pendingCount} expense{pendingCount === 1 ? "" : "s"} awaiting approval ({money(pendingTotal)}).</li>}
              {unreconciled > 0 && <li>• {unreconciled} bank statement line{unreconciled === 1 ? "" : "s"} still unreconciled — <Link className="text-ledger-600 underline" href="/reconcile">reconcile now</Link>.</li>}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Recent donations" action={<Link className="text-sm text-ledger-600 underline" href="/donations">All donations →</Link>}>
          <ul className="space-y-2 text-sm">
            {recentDonations.map((d) => (
              <li key={d.id} className="flex justify-between gap-2">
                <span>{d.donor} · {state.funds.find((f) => f.id === d.fundId)?.name ?? d.fundId} · {d.date}</span>
                <span className="font-semibold">{money(d.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Recent expenses" action={<Link className="text-sm text-ledger-600 underline" href="/expenses">All expenses →</Link>}>
          <ul className="space-y-2 text-sm">
            {recentExpenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <span>{e.title} · {e.date} · <span className="capitalize">{e.status}</span></span>
                <span className="font-semibold">{money(e.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
