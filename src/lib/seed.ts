import type { LedgerState } from "./types";

/**
 * Clearly labelled SAMPLE data. Nothing here is a real person, a real
 * organisation, or a real transaction — it exists only so the demo can be
 * explored without any setup. The UI and README both say so.
 */
export const SAMPLE_ORG_NAME = "Demo Community Fund";

export function seedState(): LedgerState {
  return {
    openingBankBalance: 1250.0,
    funds: [
      { id: "fund-general", name: "General Fund", openingBalance: 800 },
      { id: "fund-building", name: "Building Fund", openingBalance: 350 },
      { id: "fund-missions", name: "Missions Fund", openingBalance: 100 },
    ],
    donations: [
      { id: "d1", donor: "Sample Donor A", fundId: "fund-general", amount: 120, method: "bank transfer", date: "2026-10-05", note: "Monthly giving" },
      { id: "d2", donor: "Sample Donor B", fundId: "fund-general", amount: 50, method: "cash", date: "2026-10-12", note: "Sunday collection" },
      { id: "d3", donor: "Sample Donor A", fundId: "fund-building", amount: 200, method: "bank transfer", date: "2026-10-19" },
      { id: "d4", donor: "Sample Donor C", fundId: "fund-missions", amount: 75, method: "card", date: "2026-11-02" },
      { id: "d5", donor: "Sample Donor B", fundId: "fund-general", amount: 120, method: "bank transfer", date: "2026-11-05", note: "Monthly giving" },
      { id: "d6", donor: "Sample Donor D", fundId: "fund-general", amount: 250, method: "bank transfer", date: "2026-11-16", note: "Gift day" },
      { id: "d7", donor: "Sample Donor A", fundId: "fund-general", amount: 120, method: "bank transfer", date: "2026-12-01", note: "Monthly giving" },
      { id: "d8", donor: "Sample Donor C", fundId: "fund-building", amount: 90, method: "cash", date: "2026-12-03" },
    ],
    expenses: [
      { id: "e1", title: "Hall heating — November", category: "Utilities", amount: 86.4, date: "2026-11-10", status: "approved", submittedBy: "Sample Treasurer" },
      { id: "e2", title: "Tea, coffee & biscuits", category: "Events & hospitality", amount: 24.5, date: "2026-11-14", status: "approved", submittedBy: "Sample Treasurer" },
      { id: "e3", title: "Printer paper & ink", category: "Supplies", amount: 41.99, date: "2026-11-22", status: "approved", submittedBy: "Sample Treasurer" },
      { id: "e4", title: "Christmas event decorations", category: "Events & hospitality", amount: 63.2, date: "2026-12-02", status: "pending", submittedBy: "Sample Treasurer" },
    ],
    statementLines: [],
  };
}
