import type { Metadata } from "next";
import { LedgerProvider } from "@/lib/store";
import Header from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "LedgerFlow — Demo Community Fund",
  description:
    "Finance ledger for a small community organisation: donations, expenses with approval, and bank reconciliation. Sample data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LedgerProvider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-gray-500">
            LedgerFlow demo — all figures are <strong>sample data</strong> for
            demonstration only. No real organisation, person, or transaction is
            represented. In local mode your entries are stored only in this
            browser (localStorage); point the app at Supabase to persist them
            in Postgres with row-level security.
          </footer>
        </LedgerProvider>
      </body>
    </html>
  );
}
