"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLedger, SAMPLE_ORG_NAME } from "@/lib/store";
import type { Role } from "@/lib/types";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/donations", label: "Donations" },
  { href: "/expenses", label: "Expenses" },
  { href: "/reconcile", label: "Reconciliation" },
  { href: "/funds", label: "Funds & Reports" },
];

const ROLES: Role[] = ["admin", "treasurer", "viewer"];

export default function Header() {
  const pathname = usePathname();
  const {
    adapterKind, supabaseConfigured, role, setRole,
    userEmail, signIn, signOut, resetSampleData,
  } = useLedger();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);

  async function handleSignIn() {
    const err = await signIn(email, password);
    setAuthMsg(err ?? "Signed in.");
    if (!err) setShowSignIn(false);
  }

  return (
    <header className="bg-ledger-700 text-white">
      <div className="mx-auto max-w-6xl px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{SAMPLE_ORG_NAME}</h1>
            <p className="text-xs text-ledger-100">
              LedgerFlow — donations, expenses &amp; bank reconciliation ·{" "}
              <span className="font-semibold">Sample data</span> for demonstration
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-2.5 py-1">
              {adapterKind === "supabase"
                ? "Supabase adapter — live database"
                : "Local adapter — data stays in this browser"}
            </span>
            {supabaseConfigured ? (
              userEmail ? (
                <>
                  <span className="rounded-full bg-white/15 px-2.5 py-1">{userEmail}</span>
                  <button
                    onClick={signOut}
                    className="rounded-full bg-white px-3 py-1 font-medium text-ledger-700"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setShowSignIn((v) => !v)}
                  className="rounded-full bg-white px-3 py-1 font-medium text-ledger-700"
                >
                  Sign in
                </button>
              )
            ) : (
              <>
                <label className="sr-only" htmlFor="role-select">Demo role</label>
                <select
                  id="role-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-auto rounded-full bg-white px-2 py-1 text-xs font-medium text-ledger-700"
                  title="Demo role switcher — in Supabase mode the role comes from your profile row"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      Role: {r}
                    </option>
                  ))}
                </select>
              </>
            )}
            <button
              onClick={() => {
                if (confirm("Reset all data back to the sample dataset?")) resetSampleData();
              }}
              className="rounded-full border border-white/40 px-3 py-1"
              title="Restore the sample dataset"
            >
              Reset sample data
            </button>
          </div>
        </div>

        {showSignIn && supabaseConfigured && (
          <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-white/10 p-3">
            <div>
              <label className="text-white/80" htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="treasurer@example.org" />
            </div>
            <div>
              <label className="text-white/80" htmlFor="auth-password">Password</label>
              <input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <button onClick={handleSignIn} className="rounded-md bg-white px-4 py-2 text-sm font-medium text-ledger-700">
              Sign in with Supabase Auth
            </button>
            {authMsg && <p className="w-full text-xs text-white/90">{authMsg}</p>}
          </div>
        )}

        <nav className="mt-4 flex flex-wrap gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                pathname === item.href
                  ? "bg-white text-ledger-700"
                  : "text-white/85 hover:bg-white/10"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
