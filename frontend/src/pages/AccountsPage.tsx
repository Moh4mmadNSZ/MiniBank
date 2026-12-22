import { Link } from "react-router";
import { Plus, Wallet } from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useAsyncData } from "../hooks/useAsyncData";
import { Card } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { EmptyState, ErrorState } from "../components/ui/states";
import { AccountCard } from "../components/accounts/account-card";
import type { Account } from "../api/types";

export function AccountsPage() {
  const api = useApi();
  const state = useAsyncData<Account[]>((signal) => api.listAccounts(signal), []);

  const accounts = state.data ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Accounts</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Every account in the ledger, sorted by id — exactly as the API returns them.
          </p>
        </div>
        <Link
          to="/accounts/new"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
        >
          <Plus aria-hidden="true" className="size-4" />
          New account
        </Link>
      </div>

      {state.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="mt-4 h-7 w-28" />
            </Card>
          ))}
        </div>
      ) : state.error ? (
        <Card>
          <ErrorState error={state.error} onRetry={state.refetch} />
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}
    </div>
  );
}