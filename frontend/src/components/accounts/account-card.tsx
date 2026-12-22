import { Link } from "react-router";
import { ArrowUpRight, Wallet } from "lucide-react";
import { Card } from "../ui/card";
import { formatMoney, formatDate } from "../../lib/format";
import type { Account } from "../../api/types";

export function AccountCard({ account }: { account: Account }) {
  return (
    <Card className="group relative overflow-hidden p-5 transition-shadow hover:shadow-md">
      <div
        aria-hidden="true"
        className="absolute -right-8 -top-8 size-24 rounded-full bg-emerald-500/10 blur-2xl transition-opacity group-hover:opacity-80"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
            <Wallet aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{account.owner}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Account #{account.id} · opened {formatDate(account.createdAt)}
            </p>
          </div>
        </div>
        <Link
          to={`/accounts/${account.id}`}
          aria-label={`Open account ${account.owner}`}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-500"
        >
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {formatMoney(account.balance)}
      </p>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Balance</p>
    </Card>
  );
}