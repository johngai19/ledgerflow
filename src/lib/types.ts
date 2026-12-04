export type Role = "admin" | "treasurer" | "viewer";
export type ExpenseStatus = "pending" | "approved" | "rejected";

export interface Fund {
  id: string;
  name: string;
  /** Opening balance for this fund, in the org's currency. */
  openingBalance: number;
}

export interface Donation {
  id: string;
  donor: string;
  fundId: string;
  amount: number;
  method: "bank transfer" | "cash" | "card" | "cheque" | "other";
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  status: ExpenseStatus;
  submittedBy: string;
  /** Receipt file name, if one was attached. */
  receiptName?: string;
  /** Where the receipt lives: a Supabase Storage path, or a data URL in local mode. */
  receiptUrl?: string;
}

export interface StatementLine {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  /** Positive = money in, negative = money out. */
  amount: number;
  reconciled: boolean;
  /** Ledger entry this line was matched to, if any. */
  matchedLedgerId?: string;
  matchedLedgerKind?: "donation" | "expense";
}

export interface LedgerState {
  funds: Fund[];
  donations: Donation[];
  expenses: Expense[];
  statementLines: StatementLine[];
  /** Opening bank balance used as the starting point for the running balance. */
  openingBankBalance: number;
}

export const EXPENSE_CATEGORIES = [
  "Venue & facilities",
  "Utilities",
  "Supplies",
  "Events & hospitality",
  "Ministry & outreach",
  "Admin & insurance",
  "Other",
] as const;

export const DONATION_METHODS: Donation["method"][] = [
  "bank transfer",
  "cash",
  "card",
  "cheque",
  "other",
];

export function money(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(n);
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
