/**
 * Typed models mirroring the MiniBank backend JSON contract exactly.
 *
 * Backend shapes (internal/bank/bank.go):
 *   Account:     { id, owner, balance, created_at }
 *   Transaction: { id, type, from?, to?, amount, created_at }
 *
 * Money is an integer in the smallest unit (see lib/format.ts for display).
 */

export interface Account {
  id: number;
  owner: string;
  /** Integer amount in the smallest currency unit. */
  balance: number;
  /** RFC 3339 timestamp. */
  createdAt: string;
}

export type TransactionType = "deposit" | "withdraw" | "transfer";

export interface Transaction {
  id: number;
  type: TransactionType;
  /** Absent for deposits (backend uses omitempty). */
  from?: number;
  /** Absent for withdrawals. */
  to?: number;
  amount: number;
  createdAt: string;
}

export interface HealthStatus {
  status: string;
}

/** Wire formats (snake_case) as returned by the Go backend. */
export interface WireAccount {
  id: number;
  owner: string;
  balance: number;
  created_at: string;
}

export interface WireTransaction {
  id: number;
  type: TransactionType;
  from?: number;
  to?: number;
  amount: number;
  created_at: string;
}

export function toAccount(w: WireAccount): Account {
  return { id: w.id, owner: w.owner, balance: w.balance, createdAt: w.created_at };
}

export function toTransaction(w: WireTransaction): Transaction {
  return {
    id: w.id,
    type: w.type,
    ...(w.from !== undefined ? { from: w.from } : {}),
    ...(w.to !== undefined ? { to: w.to } : {}),
    amount: w.amount,
    createdAt: w.created_at,
  };
}