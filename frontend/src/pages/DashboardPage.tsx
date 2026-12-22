import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ArrowUpRight,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useAsyncData } from "../hooks/useAsyncData";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Skeleton, TransactionRowSkeleton } from "../components/ui/skeleton";
import { EmptyState, ErrorState } from "../components/ui/states";
import { AccountCard } from "../components/accounts/account-card";
import { AmountActionModal, type AmountActionMode } from "../components/accounts/amount-modal";
import { TransactionList, TransactionRow } from "../components/transactions/transaction-item";
import { BalanceChart, CashflowChart } from "../components/charts/charts";
import { balanceProgression, currentMonthTotals, monthlyCashflow, totalBalance } from "../lib/analytics";
import { formatMoney, formatDate, greeting } from "../lib/format";
import type { Account, Transaction } from "../api/types";

/** Merge per-account ledgers, deduplicating transfer legs by transaction id. */
function mergeLedgers(pages: Transaction[][]): Transaction[] {
  const seen = new Set<number>();
  const merged: Transaction[] = [];
  for (const page of pages) {
    for (const tx of page) {
      if (seen.has(tx.id)) continue;
      seen.add(tx.id);
      merged.push(tx);
    }
  }
  return merged.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function DashboardPage() {
  const api = useApi();
  const [action, setAction] = useState<AmountActionMode | null>(null);

  const accountsState = useAsyncData<Account[]>((signal) => api.listAccounts(signal), []);

  const accountIdsKey = accountsState.data?.map((a) => a.id).join(",") ?? "";

  const ledgerState = useAsyncData<Transaction[]>(
    (signal) => {
      const accounts = accountsState.data;
      if (!accounts || accounts.length === 0) return Promise.resolve([]);
      return Promise.all(accounts.map((a) => api.listTransactions(a.id, signal))).then(mergeLedgers);
    },
    [accountIdsKey],
  );

  const accounts = useMemo(() => accountsState.data ?? [], [accountsState.data]);
  const transactions = useMemo(() => ledgerState.data ?? [], [ledgerState.data]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const totals = useMemo(() => currentMonthTotals(transactions, new Date(), false), [transactions]);
  const cashflow = useMemo(() => monthlyCashflow(transactions, 6, new Date(), false), [transactions]);
  const progression = useMemo(
    () => balanceProgression(totalBalance(accounts), transactions, 6, new Date()),
    [accounts, transactions],
  );

  const recent = useMemo(
    () => [...transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [transactions],
  );

  const refreshAll = () => {
    accountsState.refetch();
    ledgerState.refetch();
  };

  const today = formatDate(new Date().toISOString());

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {greeting()}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{today}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setAction("deposit")} disabled={accounts.length === 0}>
            <ArrowDownToLine aria-hidden="true" className="size-4" />
            Deposit
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAction("withdraw")} disabled={accounts.length === 0}>
            <ArrowUpFromLine aria-hidden="true" className="size-4" />
            Withdraw
          </Button>
          <Link
            to="/transfer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <ArrowLeftRight aria-hidden="true" className="size-4" />
            Transfer
          </Link>
        </div>
      </div>

      {/* Summary cards */}
      {accountsState.loading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-7 w-32" />
            </Card>
          ))}
        </div>
      ) : accountsState.error ? (
        <Card>
          <ErrorState error={accountsState.error} onRetry={accountsState.refetch} />
        </Card>
      ) : accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wallet aria-hidden="true" className="size-6" />}
            title="No accounts yet"
            description="Create your first account to start using the ledger."
            action={
              <Link
                to="/accounts/new"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
              >
                <Plus aria-hidden="true" className="size-4" />
                Create account
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="relative overflow-hidden p-5 sm:col-span-1">
            <div
              aria-hidden="true"
              className="absolute -right-10 -top-10 size-32 rounded-full bg-emerald-500/10 blur-2xl"
            />
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase">
              <Wallet aria-hidden="true" className="size-3.5" />
              Total balance
            </CardTitle>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {formatMoney(totalBalance(accounts))}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Across {accounts.length} account{accounts.length === 1 ? "" : "s"}
            </p>
          </Card>
          <Card className="p-5">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase">
              <TrendingUp aria-hidden="true" className="size-3.5 text-emerald-500" />
              Income this month
            </CardTitle>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMoney(totals.income)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Deposits, this calendar month</p>
          </Card>
          <Card className="p-5">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase">
              <TrendingDown aria-hidden="true" className="size-3.5 text-rose-500" />
              Expenses this month
            </CardTitle>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatMoney(totals.expense)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Withdrawals, this calendar month</p>
          </Card>
        </div>
      )}

      {/* Accounts */}
      {!accountsState.loading && !accountsState.error && accounts.length > 0 && (
        <section aria-label="Accounts">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Accounts</h2>
            <Link
              to="/accounts"
              className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              Manage <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => (
              <AccountCard key={account.id} account={account} />
            ))}
          </div>
        </section>
      )}

      {/* Charts */}
      {!accountsState.loading && !accountsState.error && accounts.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Cash flow — last 6 months</CardTitle>
            </CardHeader>
            <CardContent>
              {ledgerState.loading ? (
                <Skeleton className="h-56 w-full" />
              ) : ledgerState.error ? (
                <ErrorState error={ledgerState.error} onRetry={ledgerState.refetch} />
              ) : transactions.length === 0 ? (
                <EmptyState title="No activity yet" description="Charts appear once transactions exist." />
              ) : (
                <>
                  <CashflowChart data={cashflow} />
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    Deposits and withdrawals only; transfers between your accounts are internal moves.
                  </p>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Balance trend</CardTitle>
            </CardHeader>
            <CardContent>
              {ledgerState.loading ? (
                <Skeleton className="h-48 w-full" />
              ) : ledgerState.error ? (
                <ErrorState error={ledgerState.error} onRetry={ledgerState.refetch} />
              ) : transactions.length === 0 ? (
                <EmptyState title="No history yet" description="The trend appears once transactions exist." />
              ) : (
                <BalanceChart data={progression} />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent activity */}
      {!accountsState.loading && !accountsState.error && accounts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <Link
              to="/transactions"
              className="text-sm font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            {ledgerState.loading ? (
              <ul>
                {[0, 1, 2, 3].map((i) => (
                  <TransactionRowSkeleton key={i} />
                ))}
              </ul>
            ) : ledgerState.error ? (
              <ErrorState error={ledgerState.error} onRetry={ledgerState.refetch} />
            ) : recent.length === 0 ? (
              <EmptyState title="No transactions yet" description="Deposits, withdrawals and transfers will show up here." />
            ) : (
              <TransactionList>
                {recent.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} accounts={accountMap} />
                ))}
              </TransactionList>
            )}
          </CardContent>
        </Card>
      )}

      <AmountActionModal
        open={action !== null}
        mode={action ?? "deposit"}
        accounts={accounts}
        onClose={() => setAction(null)}
        onCompleted={refreshAll}
      />
    </div>
  );
}