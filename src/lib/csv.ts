import type { StatementLine } from "./types";
import { uid } from "./types";

/**
 * Parse a bank-statement CSV in the browser.
 * Expected columns: date,description,amount
 * Amounts: positive = money in, negative = money out. A header row is
 * detected and skipped; quoted fields and £ signs are tolerated.
 */
export function parseStatementCsv(
  text: string
): { lines: Omit<StatementLine, "id" | "reconciled">[]; skipped: number } {
  const lines: Omit<StatementLine, "id" | "reconciled">[] = [];
  let skipped = 0;

  const rows = splitRows(text);
  for (const row of rows) {
    if (row.length < 3) {
      skipped++;
      continue;
    }
    const [rawDate, rawDesc, rawAmount] = row.map((c) => c.trim());
    if (/date/i.test(rawDate) && /description/i.test(rawDesc)) {
      skipped++; // header row
      continue;
    }
    const date = normaliseDate(rawDate);
    const amount = Number(rawAmount.replace(/[£,\s]/g, ""));
    if (!date || !rawDesc || Number.isNaN(amount)) {
      skipped++;
      continue;
    }
    lines.push({ date, description: rawDesc, amount });
  }
  return { lines, skipped };
}

function splitRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      pushField();
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (field !== "" || row.length > 0) pushRow();
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) pushRow();
  return rows;
}

/** Accept YYYY-MM-DD, DD/MM/YYYY, or DD-MM-YYYY; return YYYY-MM-DD. */
function normaliseDate(raw: string): string | null {
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return raw;
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return null;
}

export function statementLineKey(l: { date: string; description: string; amount: number }) {
  return `${l.date}|${l.description}|${l.amount}`;
}

export { uid };
