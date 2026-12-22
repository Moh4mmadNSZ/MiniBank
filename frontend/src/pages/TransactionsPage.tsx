import { useMemo, useState } from "react";
import { Search, ListFilter, ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useAsyncData } from "../hooks/useAsyncData";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { SelectInput, TextInput } from "../components/ui/field";
import { TransactionRowSkeleton } from "../components/ui/skeleton";
import { EmptyState, ErrorState } from "../components/ui/states";
import { Modal } from "../components/ui/modal";
import { Badge, transactionTone } from "../components/ui/badge";
import { TransactionList, TransactionRow, transactionTitle } from "../components/transactions/transaction-item";
import { formatDateTime, formatMoney } from "../lib/format";
import type { Account, Transaction, TransactionType } from "../api/types";

const PAGE_SIZE = 20;

type TypeFilter = "all" | TransactionType;

function mergeLedgers(pages: Transaction[][]): Transaction[] {
  const seen = new Set<number>();
  const merged: Transaction[] = [];
  for (const page of pages) {
    for (const tx of page) {
      if (!seen.has(tx.id)) {
        seen.add(tx.id);
        merged.push(tx);
      }
    }
  }
  return merged;
}

export function TransactionsPage() {
  const api = useApi();
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Transaction | null>(null);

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
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const from = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const to = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    return [...(ledgerState.data ?? [])]
      .filter((tx) => {
        if (accountFilter !== "all") {
          const id = Number(accountFilter);
          if (tx.from !== id && tx.to !== id) return false;
        }
        if (typeFilter !== "all" && tx.type !== typeFilter) return false;
        const time = new Date(tx.createdAt).getTime();
        if (from !== null && time < from) return false;
        if (to !== null && time > to) return false;
        if (query) {
          const haystack = [
            tx.type,
            String(tx.amount),
            tx.from !== undefined ? accountMap.get(tx.from)?.owner ?? "" : "",
            tx.to !== undefined ? accountMap.get(tx.to)?.owner ?? "" : "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [ledgerState.data, accountFilter, typeFilter, search, fromDate, toDate, accountMap]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const activeFilters = accountFilter !== "all" || typeFilter !== "all" || search !== "" || fromDate !== "" || toDate !== "";

  const resetFilters = () => {
    setAccountFilter("all");
    setTypeFilter("all");
    setSearch("");
    setFromDate("");
    setToDate("");
    setVisibleCount(PAGE_SIZE);
  };

  const loading = accountsState.loading || ledgerState.loading;
  const error = accountsState.error ?? ledgerState.error;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Transactions</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          The ledger endpoint returns full histories, so search and filters run locally in the browser.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <SelectInput
            label="Account"
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="all">All accounts</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.owner} (#{account.id})
              </option>
            ))}
          </SelectInput>
          <SelectInput
            label="Type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as TypeFilter);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="all">All types</option>
            <option value="deposit">Deposits</option>
            <option value="withdraw">Withdrawals</option>
            <option value="transfer">Transfers</option>
          </SelectInput>
          <TextInput
            label="Search"
            type="search"
            placeholder="Owner, type, amount…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          />
          <TextInput
            label="From"
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => {
              setFromDate(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          />
          <TextInput
            label="To"
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => {
              setToDate(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <ListFilter aria-hidden="true" className="size-3.5" />
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </CardTitle>
          {activeFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {loading ? (
            <ul>
              {[0, 1, 2, 3, 4].map((i) => (
                <TransactionRowSkeleton key={i} />
              ))}
            </ul>
          ) : error ? (
            <ErrorState
              error={error}
              onRetry={() => {
                accountsState.refetch();
                ledgerState.refetch();
              }}
            />
          ) : accounts.length === 0 ? (
            <EmptyState
              title="No accounts yet"
              description="Create an account first — transactions belong to accounts."
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Search aria-hidden="true" className="size-6" />}
              title={activeFilters ? "No matching transactions" : "No transactions yet"}
              description={
                activeFilters
                  ? "Try widening the date range or clearing the search."
                  : "Deposits, withdrawals and transfers will appear here."
              }
              action={
                activeFilters ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <TransactionList>
                {visible.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} accounts={accountMap} onSelect={setSelected} />
                ))}
              </TransactionList>
              {hasMore && (
                <div className="flex justify-center border-t border-slate-100 p-3 dark:border-white/5">
                  <Button variant="secondary" size="sm" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                    Show {Math.min(PAGE_SIZE, filtered.length - visibleCount)} more
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <TransactionDetailModal tx={selected} accountMap={accountMap} onClose={() => setSelected(null)} />
    </div>
  );
}

const typeIcons = {
  deposit: ArrowDownLeft,
  withdraw: ArrowUpRight,
  transfer: ArrowLeftRight,
} as const;

function TransactionDetailModal({
  tx,
  accountMap,
  onClose,
}: {
  tx: Transaction | null;
  accountMap: Map<number, Account>;
  onClose: () => void;
}) {
  if (!tx) return null;
  const Icon = typeIcons[tx.type];
  const name = (id: number | undefined) => (id !== undefined ? accountMap.get(id)?.owner ?? `Account #${id}` : null);

  return (
    <Modal open onClose={onClose} title="Transaction details" description={`Ledger entry #${tx.id}`}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-lg font-semibold text-slate-900 dark:text-white">{formatMoney(tx.amount)}</p>
            <Badge tone={transactionTone(tx.type)}>{tx.type}</Badge>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Date</dt>
            <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{formatDateTime(tx.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Summary</dt>
            <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
              {transactionTitle(tx, accountMap)}
            </dd>
          </div>
          {name(tx.from) && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">From</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{name(tx.from)}</dd>
            </div>
          )}
          {name(tx.to) && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">To</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{name(tx.to)}</dd>
            </div>
          )}
        </dl>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}