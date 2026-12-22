import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, CircleDollarSign } from "lucide-react";
import { cn } from "../../lib/cn";
import type { ReactNode } from "react";
import { formatMoney, formatRelativeDay } from "../../lib/format";
import type { Account, Transaction } from "../../api/types";
import { Badge, transactionTone } from "../ui/badge";

const typeIcons = {
  deposit: ArrowDownLeft,
  withdraw: ArrowUpRight,
  transfer: ArrowLeftRight,
} as const;

const typeIconClasses = {
  deposit: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  withdraw: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  transfer: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
} as const;

/** Human label for a transaction relative to a specific account view. */
export function transactionTitle(tx: Transaction, accounts: Map<number, Account>, focusAccountId?: number): string {
  const name = (id: number | undefined) =>
    id !== undefined ? (accounts.get(id)?.owner ?? `Account #${id}`) : "—";

  switch (tx.type) {
    case "deposit":
      return "Deposit";
    case "withdraw":
      return "Withdrawal";
    case "transfer": {
      if (focusAccountId !== undefined && tx.from === focusAccountId) {
        return `Transfer to ${name(tx.to)}`;
      }
      if (focusAccountId !== undefined && tx.to === focusAccountId) {
        return `Transfer from ${name(tx.from)}`;
      }
      return `Transfer ${name(tx.from)} → ${name(tx.to)}`;
    }
  }
}

/** Signed amount from the perspective of one account (undefined = neutral). */
export function signedAmount(tx: Transaction, focusAccountId?: number): { text: string; positive: boolean | null } {
  const amount = formatMoney(tx.amount);
  if (focusAccountId === undefined) return { text: amount, positive: null };
  if (tx.to === focusAccountId) return { text: `+${amount}`, positive: true };
  if (tx.from === focusAccountId) return { text: `−${amount}`, positive: false };
  return { text: amount, positive: null };
}

export interface TransactionRowProps {
  tx: Transaction;
  accounts: Map<number, Account>;
  focusAccountId?: number;
  /** Clicking a row opens the detail view. */
  onSelect?: (tx: Transaction) => void;
}

export function TransactionRow({ tx, accounts, focusAccountId, onSelect }: TransactionRowProps) {
  const Icon = typeIcons[tx.type];
  const title = transactionTitle(tx, accounts, focusAccountId);
  const { text, positive } = signedAmount(tx, focusAccountId);

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", typeIconClasses[tx.type])}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">{title}</span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>{formatRelativeDay(tx.createdAt)}</span>
          <Badge tone={transactionTone(tx.type)} className="px-2 py-0">
            <CircleDollarSign aria-hidden="true" className="size-3" />
            {tx.type}
          </Badge>
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-sm font-semibold tabular-nums",
          positive === true && "text-emerald-600 dark:text-emerald-400",
          positive === false && "text-slate-900 dark:text-slate-100",
          positive === null && "text-slate-700 dark:text-slate-300",
        )}
      >
        {text}
      </span>
    </>
  );

  if (!onSelect) {
    return <li className="flex items-center gap-4 px-5 py-3.5">{content}</li>;
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(tx)}
        className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
      >
        {content}
      </button>
    </li>
  );
}

export function TransactionList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-slate-100 dark:divide-white/5">{children}</ul>;
}