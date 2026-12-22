import { describe, expect, it } from "vitest";
import { createMockBackend } from "./mock";
import { ApiError, isApiError } from "./errors";

/**
 * The mock adapter must honor the same contract as the real backend, so the
 * demo mode never behaves more permissively than production.
 */
describe("mock backend contract", () => {
  it("seeds demo accounts with balances consistent with the ledger", async () => {
    const api = createMockBackend();
    const accounts = await api.listAccounts();
    expect(accounts.length).toBeGreaterThan(0);

    for (const account of accounts) {
      const ledger = await api.listTransactions(account.id);
      let balance = 0;
      for (const tx of ledger) {
        if (tx.to === account.id) balance += tx.amount;
        if (tx.from === account.id) balance -= tx.amount;
      }
      expect(account.balance).toBe(balance);
    }
  });

  it("returns transaction lists oldest-first", async () => {
    const api = createMockBackend();
    const ledger = await api.listTransactions(1);
    const times = ledger.map((t) => new Date(t.createdAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("rejects invalid owners with a validation error", async () => {
    const api = createMockBackend();
    await expect(api.createAccount("A")).rejects.toMatchObject({ kind: "validation", status: 400 });
    await expect(api.createAccount("   ")).rejects.toMatchObject({ kind: "validation" });
  });

  it("rejects amounts outside 1..1e9", async () => {
    const api = createMockBackend();
    await expect(api.deposit(1, 0)).rejects.toMatchObject({ kind: "validation" });
    await expect(api.deposit(1, 1_000_000_001)).rejects.toMatchObject({ kind: "validation" });
    await expect(api.deposit(1, 1.5)).rejects.toMatchObject({ kind: "validation" });
  });

  it("rejects withdrawals above the balance with a conflict error", async () => {
    const api = createMockBackend();
    const account = await api.getAccount(1);
    await expect(api.withdraw(1, account.balance + 1)).rejects.toSatisfy(
      (error: unknown) => isApiError(error) && error.kind === "conflict" && error.status === 409,
    );
    // The failed withdrawal must not change the balance.
    const after = await api.getAccount(1);
    expect(after.balance).toBe(account.balance);
  });

  it("transfers move money and record both legs", async () => {
    const api = createMockBackend();
    const before = await api.listAccounts();
    const from = before.find((a) => a.balance > 10_000)!;
    const to = before.find((a) => a.id !== from.id)!;

    const tx = await api.transfer(from.id, to.id, 5_000);
    expect(tx.type).toBe("transfer");
    expect(tx.from).toBe(from.id);
    expect(tx.to).toBe(to.id);

    const after = await api.listAccounts();
    const movedFrom = after.find((a) => a.id === from.id)!;
    const movedTo = after.find((a) => a.id === to.id)!;
    expect(movedFrom.balance).toBe(from.balance - 5_000);
    expect(movedTo.balance).toBe(to.balance + 5_000);
  });

  it("rejects self-transfers and unknown accounts", async () => {
    const api = createMockBackend();
    await expect(api.transfer(1, 1, 100)).rejects.toMatchObject({ kind: "validation" });
    await expect(api.getAccount(9999)).rejects.toSatisfy(
      (error: unknown) => isApiError(error) && error.kind === "not-found" && error.status === 404,
    );
    await expect(api.listTransactions(0)).rejects.toBeInstanceOf(ApiError);
  });
});