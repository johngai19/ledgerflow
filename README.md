# LedgerFlow

I built LedgerFlow as a finance ledger for a small community organisation:
donations and giving, expenses with approval, and bank reconciliation. It
runs on Next.js 14 (App Router, TypeScript) with Tailwind CSS, and Supabase
for Auth, Postgres, and Storage when configured. Without Supabase configured
it runs on the local adapter, with state in localStorage.

All data in the demo is sample data. The organisation is labelled "Demo
Community Fund". Every donor, transaction, and figure is invented. No real
organisation, person, or transaction is represented, and no claim is made
about real users.

## What it does

- **Donations** — record a donation (donor, fund, amount, method, date),
  filter by fund and date range, and see monthly totals.
- **Expenses** — submit an expense with a category and an optional receipt
  attachment; expenses go through an approval flow
  (pending → approved / rejected). Only an admin can approve or reject.
- **Bank reconciliation** — import a bank statement as CSV (parsed in the
  browser), see exact-amount match suggestions against ledger entries, mark
  lines reconciled, and track unreconciled items plus a running balance.
  A sample statement is included at `public/sample-bank-statement.csv`.
- **Funds & reports** — per-fund balances, income-vs-expense by month
  (plain-SVG bar chart, no chart library), donations by fund, expenses by
  category.
- **Auth & access** — email/password sign-in via Supabase Auth when
  configured. Roles are `admin` / `treasurer` / `viewer` and are enforced by
  Postgres row-level security (see migrations) as well as by the UI. In local
  mode a role switcher in the header applies the same enforcement.

## Stack

Next.js 14 (App Router, TypeScript) + Tailwind CSS, static export
(`output: 'export'`, so it hosts on GitHub Pages with no server).
Supabase JS client for Auth, Postgres, and Storage when configured.

## Architecture

The data layer is one small interface, `DataAdapter` (`src/lib/adapter.ts`),
with two implementations behind it:

| Adapter | When | Behaviour |
| --- | --- | --- |
| `local` (default) | `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` unset | State in `localStorage`; receipts kept as metadata in the expense record. The demo works with zero config and no data leaves the browser. |
| `supabase` | Both env vars set | Reads/writes Supabase Postgres; receipts upload to Storage. |

The app picks the adapter at startup from the environment; the UI
components never know which one is active.

### Supabase design

- **Tables** (`supabase/migrations/001_init.sql`): `profiles`, `funds`,
  `donations`, `expenses`, `statement_lines`.
- **Auth**: Supabase Auth, email/password. A trigger creates a `profiles`
  row (default role `viewer`) on sign-up; an admin promotes users by
  updating `profiles.role`.
- **RLS**: every table has row-level security on. Viewers read everything;
  treasurers and admins insert donations, expenses, and statement lines;
  only admins change expense status or fund rows; donations are
  insert-only (a ledger entry is never silently edited).
- **Storage** (`supabase/migrations/002_storage.sql`): a private `receipts`
  bucket — signed-in users can read, treasurers/admins can upload, admins
  can delete. The app stores the storage path on the expense row.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export in ./out
```

To serve the export: `npx serve out` (or use the Dockerfile).

## Point it at Supabase

1. Create a Supabase project.
2. Apply the migrations: `supabase db push`, or run
   `supabase/migrations/001_init.sql` then `002_storage.sql` in the SQL editor.
3. Copy `.env.example` to `.env.local` and fill in
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. In Supabase Auth, enable email/password sign-in and create a user; set
   their role in the `profiles` table (`admin` to approve expenses).
5. `npm run dev` — the header badge switches to "Supabase adapter".

## Limits

The public demo runs on the **local adapter**: no backend, no account, and
entries live only in the visitor's own browser. The Supabase path above is
the same code with a database behind it — the migrations, RLS policies,
and Storage bucket are included and ready to apply, but the hosted demo
does not connect to any Supabase project.

## Docker

```bash
docker build -t ledgerflow .
docker run -p 8080:80 ledgerflow   # http://localhost:8080
```
