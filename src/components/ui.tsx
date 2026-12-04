import type { ReactNode } from "react";
import { money } from "@/lib/types";

export function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {sub && <p className="mt-1 text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

/** Minimal grouped bar chart in plain SVG — no chart library needed. */
export function GroupedBars({
  labels,
  income,
  expense,
}: {
  labels: string[];
  income: number[];
  expense: number[];
}) {
  const max = Math.max(1, ...income, ...expense);
  const W = 640;
  const H = 220;
  const pad = 28;
  const n = labels.length;
  const groupW = (W - pad * 2) / Math.max(n, 1);
  const barW = Math.min(26, (groupW - 12) / 2);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Monthly income versus expense bar chart">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad} x2={W - pad} y1={y(max * f)} y2={y(max * f)} stroke="#e5e7eb" />
            <text x={pad - 4} y={y(max * f) + 4} textAnchor="end" fontSize="10" fill="#6b7280">
              {money(max * f)}
            </text>
          </g>
        ))}
        {labels.map((label, i) => (
          <g key={label}>
            <rect x={pad + i * groupW + (groupW / 2 - barW - 2)} y={y(income[i])} width={barW} height={H - pad - y(income[i])} rx={2} fill="#2f7d5b" />
            <rect x={pad + i * groupW + groupW / 2 + 2} y={y(expense[i])} width={barW} height={H - pad - y(expense[i])} rx={2} fill="#c2703d" />
            <text x={pad + i * groupW + groupW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#374151">
              {label}
            </text>
          </g>
        ))}
      </svg>
      <p className="mt-1 text-xs text-gray-500">
        <span className="mr-3"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-ledger-500" />Income</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#c2703d]" />Approved expenses</span>
      </p>
    </div>
  );
}
