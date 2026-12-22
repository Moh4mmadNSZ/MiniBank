import type { Account, Transaction } from "../api/types";

export interface MonthBucket {
  /** Short label, e.g. "Jul". */
  label: string;
  /** Total deposits + incoming transfers in this month (minor units). */
  income: number;
  /** Total withdrawals + outgoing transfers in this month (minor units). */
  expense: number;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Bucket ledger entries into the last `months` calendar months (including the
 * current one). Derived entirely from real transaction data — no invented
 * numbers. An account with no history yields zero buckets, which the UI
 * renders as an explicit empty state.
 *
 * `includeTransfers` counts transfer legs as income/expense. For an
 * all-accounts aggregate pass false: moving money between two accounts you
 * already see is not income or expense, and counting both legs would
 * double-count.
 */
export function monthlyCashflow(
  transactions: Transaction[],
  months = 6,
  now = new Date(),
  includeTransfers = true,
): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  const index = new Map<string, number>();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    index.set(key, buckets.length);
    buckets.push({ label: MONTH_LABELS[d.getMonth()]!, income: 0, expense: 0 });
  }

  for (const tx of transactions) {
    const date = new Date(tx.createdAt);
    const slot = index.get(`${date.getFullYear()}-${date.getMonth()}`);
    if (slot === undefined) continue; // outside the window
    const bucket = buckets[slot]!;
    if (tx.type === "deposit") bucket.income += tx.amount;
    else if (tx.type === "withdraw") bucket.expense += tx.amount;
    else if (includeTransfers) {
      // A transfer is income for its destination and expense for its source.
      if (tx.to !== undefined) bucket.income += tx.amount;
      if (tx.from !== undefined) bucket.expense += tx.amount;
    }
  }

  return buckets;
}

/**
 * Balance at the end of each of the last `months` calendar months, derived by
 * replaying the real ledger backwards from the current total. The final point
 * is the live balance ("now"); each earlier point subtracts the net effect of
 * every transaction that happened after that month ended. Internal transfers
 * net to zero across the aggregate, so they don't move the total.
 */
export function balanceProgression(
  currentBalance: number,
  transactions: Transaction[],
  months = 6,
  now = new Date(),
): Array<{ label: string; balance: number }> {
  const points: Array<{ label: string; balance: number }> = [];

  for (let i = months - 1; i >= 0; i--) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = MONTH_LABELS[monthStart.getMonth()]!;

    if (i === 0) {
      // The current month is still in progress: its point is the live total.
      points.push({ label, balance: currentBalance });
      continue;
    }

    // End-of-month balance = current balance minus everything that moved
    // money from the start of this month onwards.
    const boundary = monthStart.getTime();
    let balance = currentBalance;
    for (const tx of transactions) {
      if (new Date(tx.createdAt).getTime() < boundary) continue;
      if (tx.to !== undefined) balance -= tx.amount;
      if (tx.from !== undefined) balance += tx.amount;
    }
    points.push({ label, balance });
  }

  return points;
}

export function totalBalance(accounts: Account[]): number {
  return accounts.reduce((sum, account) => sum + account.balance, 0);
}

/** Income/expense totals for the current calendar month. */
export function currentMonthTotals(
  transactions: Transaction[],
  now = new Date(),
  includeTransfers = true,
): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    const d = new Date(tx.createdAt);
    if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) continue;
    if (tx.type === "deposit") income += tx.amount;
    else if (tx.type === "withdraw") expense += tx.amount;
    else if (includeTransfers) {
      if (tx.to !== undefined) income += tx.amount;
      if (tx.from !== undefined) expense += tx.amount;
    }
  }
  return { income, expense };
}