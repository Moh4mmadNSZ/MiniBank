import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, Wallet } from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useAsyncData } from "../hooks/useAsyncData";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Skeleton, TransactionRowSkeleton } from "../components/ui/skeleton";
import { EmptyState, ErrorState } from "../components/ui/states";
import { AmountActionModal, type AmountActionMode } from "../components/accounts/amount-modal";
import { TransactionList, TransactionRow } from "../components/transactions/transaction-item";
import { formatDate, formatMoney } from "../lib/format";
import type { Account, Transaction } from "../api/types";

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const accountId = Number(id);
  const api = useApi();
  const [action, setAction] = useState<AmountActionMode | null>(null);

  const accountState = useAsyncData<Account>((signal) => api.getAccount(accountId, signal), [id]);

  const transactionsState = useAsyncData<Transaction[]>((signal) => api.listTransactions(accountId, signal), [id]);

  const account = accountState.data;
  const accounts = useMemo(() => (account ? [account] : []), [account]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const transactions = useMemo(
    () => [...(transactionsState.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [transactionsState.data],
  );

  const refresh = () => {
    accountState.refetch();
    transactionsState.refetch();
  };

  if (accountState.loading) {
    return (
      <div className="flex flex-col gap-5">
        <Card className="p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-9 w-48" />
        </Card>
        <Card className="p-6">
          <Skeleton className="h-4 w-32" />
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (accountState.error) {
    return (
      <Card>
        <ErrorState error={accountState.error} onRetry={accountState.refetch} />
      </Card>
    );
  }

  if (!account) return null;

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500 dark:text-slate-400">
        <Link to="/accounts" className="hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-emerald-500">
          Accounts
        </Link>
        <span aria-hidden="true" className="mx-1.5">/</span>
        <span className="font-medium text-slate-900 dark:text-slate-100">{account.owner}</span>
      </nav>

      <Card className="relative overflow-hidden p-6">
        <div aria-hidden="true" className="absolute -right-10 -top-12 size-40 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Wallet aria-hidden="true" className="size-6" />
            </span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">{account.owner}</h1>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Account #{account.id} · opened {formatDate(account.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAction("deposit")}>
              <ArrowDownToLine aria-hidden="true" className="size-4" />
              Deposit
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setAction("withdraw")}>
              <ArrowUpFromLine aria-hidden="true" className="size-4" />
              Withdraw
            </Button>
          </div>
        </div>
        <p className="mt-5 text-4xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {formatMoney(account.balance)}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Current balance</p>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            All transactions <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {transactionsState.loading ? (
            <ul>
              {[0, 1, 2].map((i) => (
                <TransactionRowSkeleton key={i} />
              ))}
            </ul>
          ) : transactionsState.error ? (
            <ErrorState error={transactionsState.error} onRetry={transactionsState.refetch} />
          ) : transactions.length === 0 ? (
            <EmptyState
              title="No transactions for this account"
              description="Deposits, withdrawals and transfers involving this account will appear here."
            />
          ) : (
            <TransactionList>
              {transactions.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} accounts={accountMap} focusAccountId={account.id} />
              ))}
            </TransactionList>
          )}
        </CardContent>
      </Card>

      <AmountActionModal
        open={action !== null}
        mode={action ?? "deposit"}
        accounts={accounts}
        fixedAccountId={account.id}
        onClose={() => setAction(null)}
        onCompleted={refresh}
      />
    </div>
  );
}