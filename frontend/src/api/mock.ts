/**
 * Isolated in-memory mock of the MiniBank backend contract.
 *
 * It exists ONLY for explicit demo mode (VITE_API_MODE=mock) and for tests.
 * It mirrors the real backend rules (internal/bank/bank.go and
 * internal/api/handlers.go) so demo behavior stays honest:
 *   - owner must be 2–40 characters (runes) after trimming
 *   - amount must be an integer in [1, 1_000_000_000]
 *   - transfers require different accounts, sufficient funds
 *   - transaction lists are oldest-first; deposits carry only "to",
 *     withdrawals only "from", transfers both
 *
 * Seeded demo data is clearly synthetic; the app shows a persistent
 * "demo data" banner whenever this adapter is active.
 */

import { ApiError } from "./errors";
import type { Account, Transaction, TransactionType } from "./types";

const MIN_OWNER = 2;
const MAX_OWNER = 40;
const MIN_AMOUNT = 1;
const MAX_AMOUNT = 1_000_000_000;

export interface MockBackend {
  readonly mode: "mock";
  /** Signatures mirror BankApi; the signal argument is accepted and ignored. */
  listAccounts(signal?: AbortSignal): Promise<Account[]>;
  getAccount(id: number, signal?: AbortSignal): Promise<Account>;
  createAccount(owner: string): Promise<Account>;
  deposit(id: number, amount: number): Promise<Account>;
  withdraw(id: number, amount: number): Promise<Account>;
  transfer(from: number, to: number, amount: number): Promise<Transaction>;
  listTransactions(id: number, signal?: AbortSignal): Promise<Transaction[]>;
}

/** Small deterministic PRNG so demo data is stable across reloads. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validateOwner(raw: string): string {
  const owner = raw.trim();
  const n = [...owner].length; // runes, like the backend
  if (n < MIN_OWNER || n > MAX_OWNER) {
    throw new ApiError("validation", `owner must be ${MIN_OWNER} to ${MAX_OWNER} characters long`, 400);
  }
  return owner;
}

function validateAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw new ApiError(
      "validation",
      `amount must be an integer between ${MIN_AMOUNT} and ${MAX_AMOUNT}`,
      400,
    );
  }
}

function validateId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError("validation", "id must be a positive integer", 400);
  }
}

/** Build ~6 months of plausible demo history ending today. */
function seedDemoData(): { accounts: Account[]; transactions: Transaction[] } {
  const rand = mulberry32(20240517);
  const now = Date.now();
  const day = 86_400_000;

  const accounts: Account[] = [
    { id: 1, owner: "Demo User", balance: 0, createdAt: new Date(now - 200 * day).toISOString() },
    { id: 2, owner: "Sara", balance: 0, createdAt: new Date(now - 180 * day).toISOString() },
  ];

  const transactions: Transaction[] = [];
  let txId = 0;
  const push = (type: TransactionType, at: number, amount: number, from?: number, to?: number) => {
    txId += 1;
    transactions.push({
      id: txId,
      type,
      ...(from !== undefined ? { from } : {}),
      ...(to !== undefined ? { to } : {}),
      amount,
      createdAt: new Date(at).toISOString(),
    });
  };

  // Opening deposits, then a monthly rhythm of salary, rent, spending and
  // transfers between the two demo accounts.
  for (let month = 5; month >= 0; month--) {
    const base = now - month * 30 * day;
    push("deposit", base - 28 * day, 42_500, undefined, 1); // salary
    if (month < 5) push("deposit", base - 27 * day, 18_000, undefined, 2); // side income
    push("withdraw", base - 20 * day, 15_000 + Math.floor(rand() * 5_000), 1); // rent-ish
    push("transfer", base - 15 * day, 8_000, 1, 2); // savings transfer
    push("withdraw", base - 10 * day, 4_500 + Math.floor(rand() * 6_000), 1); // groceries
    push("withdraw", base - 6 * day, 2_500 + Math.floor(rand() * 3_000), 2); // misc
    if (month % 2 === 0) push("transfer", base - 3 * day, 3_000, 2, 1);
  }

  transactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // Recompute ids in chronological order and balances from the ledger.
  transactions.forEach((tx, i) => {
    tx.id = i + 1;
    if (tx.to !== undefined) {
      const acc = accounts.find((a) => a.id === tx.to);
      if (acc) acc.balance += tx.amount;
    }
    if (tx.from !== undefined) {
      const acc = accounts.find((a) => a.id === tx.from);
      if (acc) acc.balance -= tx.amount;
    }
  });

  return { accounts, transactions };
}

export function createMockBackend(): MockBackend {
  const { accounts, transactions } = seedDemoData();
  let nextAccountId = Math.max(...accounts.map((a) => a.id)) + 1;
  let nextTxId = Math.max(0, ...transactions.map((t) => t.id)) + 1;
  // Simulate modest network latency so loading states are exercised.
  const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 120));

  const findAccount = (id: number): Account => {
    validateId(id);
    const account = accounts.find((a) => a.id === id);
    if (!account) throw new ApiError("not-found", "account not found", 404);
    return account;
  };

  const record = (tx: Omit<Transaction, "id" | "createdAt">): Transaction => {
    nextTxId += 1;
    const entry: Transaction = { ...tx, id: nextTxId, createdAt: new Date().toISOString() };
    transactions.push(entry);
    return entry;
  };

  return {
    mode: "mock",
    async listAccounts() {
      await delay();
      // Return copies: callers must never be able to mutate mock state.
      return accounts.map((a) => ({ ...a })).sort((a, b) => a.id - b.id);
    },
    async getAccount(id) {
      await delay();
      return { ...findAccount(id) };
    },
    async createAccount(owner) {
      await delay();
      const name = validateOwner(owner);
      const account: Account = { id: nextAccountId++, owner: name, balance: 0, createdAt: new Date().toISOString() };
      accounts.push(account);
      return { ...account };
    },
    async deposit(id, amount) {
      await delay();
      const account = findAccount(id);
      validateAmount(amount);
      account.balance += amount;
      record({ type: "deposit", to: account.id, amount });
      return { ...account };
    },
    async withdraw(id, amount) {
      await delay();
      const account = findAccount(id);
      validateAmount(amount);
      if (account.balance < amount) {
        throw new ApiError("conflict", "insufficient funds", 409);
      }
      account.balance -= amount;
      record({ type: "withdraw", from: account.id, amount });
      return { ...account };
    },
    async transfer(from, to, amount) {
      await delay();
      validateId(from);
      validateId(to);
      if (from === to) throw new ApiError("validation", "from and to must be different accounts", 400);
      validateAmount(amount);
      const source = findAccount(from);
      findAccount(to);
      if (source.balance < amount) {
        throw new ApiError("conflict", "insufficient funds", 409);
      }
      source.balance -= amount;
      const target = accounts.find((a) => a.id === to)!;
      target.balance += amount;
      return record({ type: "transfer", from, to, amount });
    },
    async listTransactions(id) {
      await delay();
      findAccount(id);
      return transactions
        .filter((t) => t.from === id || t.to === id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((t) => ({ ...t }));
    },
  };
}