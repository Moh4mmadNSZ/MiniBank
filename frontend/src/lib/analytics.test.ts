import { describe, expect, it } from "vitest";
import { balanceProgression, currentMonthTotals, monthlyCashflow, totalBalance } from "./analytics";
import type { Account, Transaction } from "../api/types";

const now = new Date(2026, 11, 22, 12, 0, 0); // fixed "today"

function tx(partial: Partial<Transaction> & Pick<Transaction, "type" | "amount">): Transaction {
  return {
    id: 1,
    createdAt: now.toISOString(),
    ...partial,
  };
}

describe("monthlyCashflow", () => {
  it("buckets deposits and withdrawals into months", () => {
    const buckets = monthlyCashflow(
      [
        tx({ type: "deposit", amount: 10_000 }),
        tx({ type: "withdraw", amount: 2_500 }),
      ],
      6,
      now,
    );
    const current = buckets[buckets.length - 1]!;
    expect(current.income).toBe(10_000);
    expect(current.expense).toBe(2_500);
    expect(buckets).toHaveLength(6);
  });

  it("can exclude transfer legs for aggregate views", () => {
    const transfer = tx({ type: "transfer", amount: 5_000, from: 1, to: 2 });
    const withTransfers = monthlyCashflow([transfer], 6, now, true);
    const without = monthlyCashflow([transfer], 6, now, false);
    expect(withTransfers[withTransfers.length - 1]!.income).toBe(5_000);
    expect(withTransfers[withTransfers.length - 1]!.expense).toBe(5_000);
    expect(without[without.length - 1]!.income).toBe(0);
    expect(without[without.length - 1]!.expense).toBe(0);
  });

  it("ignores transactions outside the window", () => {
    const old = tx({ type: "deposit", amount: 999, createdAt: new Date(2020, 0, 15).toISOString() });
    const buckets = monthlyCashflow([old], 6, now);
    expect(buckets.reduce((sum, b) => sum + b.income, 0)).toBe(0);
  });
});

describe("balanceProgression", () => {
  it("replays the ledger backwards from the current balance", () => {
    const deposit = tx({ type: "deposit", amount: 10_000, to: 1, createdAt: new Date(2026, 10, 5).toISOString() });
    const withdraw = tx({ type: "withdraw", amount: 3_000, from: 1, createdAt: new Date(2026, 11, 2).toISOString() });
    const points = balanceProgression(7_000, [deposit, withdraw], 6, now);
    // The most recent point equals the current balance; earlier points are lower.
    expect(points[points.length - 1]!.balance).toBe(7_000);
    expect(points[0]!.balance).toBeLessThan(7_000);
  });

  it("leaves the total untouched for internal transfers", () => {
    const transfer = tx({ type: "transfer", amount: 4_000, from: 1, to: 2 });
    const points = balanceProgression(10_000, [transfer], 6, now);
    expect(points.every((p) => p.balance === 10_000)).toBe(true);
  });
});

describe("totalBalance", () => {
  it("sums account balances", () => {
    const accounts: Account[] = [
      { id: 1, owner: "A", balance: 500, createdAt: now.toISOString() },
      { id: 2, owner: "B", balance: -200, createdAt: now.toISOString() },
    ];
    expect(totalBalance(accounts)).toBe(300);
    expect(totalBalance([])).toBe(0);
  });
});

describe("currentMonthTotals", () => {
  it("counts only the current month", () => {
    const lastMonth = tx({ type: "deposit", amount: 7_000, createdAt: new Date(2026, 10, 20).toISOString() });
    const thisMonth = tx({ type: "withdraw", amount: 1_500 });
    const totals = currentMonthTotals([lastMonth, thisMonth], now, false);
    expect(totals.income).toBe(0);
    expect(totals.expense).toBe(1_500);
  });
});