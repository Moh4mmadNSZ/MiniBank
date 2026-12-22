import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ArrowLeftRight, ArrowRight, CheckCircle2 } from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useAsyncData } from "../hooks/useAsyncData";
import { useToast } from "../components/ui/toast";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { SelectInput, TextInput } from "../components/ui/field";
import { Modal } from "../components/ui/modal";
import { Skeleton } from "../components/ui/skeleton";
import { EmptyState, ErrorState } from "../components/ui/states";
import { errorMessage } from "../api/errors";
import { formatDateTime, formatMoney, parseMoneyInput } from "../lib/format";
import { validateTransfer } from "../lib/validation";
import type { Account, Transaction } from "../api/types";

interface Draft {
  from: string;
  to: string;
  amount: string;
}

const emptyDraft: Draft = { from: "", to: "", amount: "" };

export function TransferPage() {
  const api = useApi();
  const toast = useToast();

  const accountsState = useAsyncData<Account[]>((signal) => api.listAccounts(signal), []);

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Transaction | null>(null);

  const accounts = accountsState.data ?? [];
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const source = accountMap.get(Number(draft.from));
  const destination = accountMap.get(Number(draft.to));
  const amountMinor = parseMoneyInput(draft.amount);

  const setField = (field: keyof Draft) => (value: string) => {
    setDraft((d) => ({ ...d, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setServerError(null);
  };

  const openReview = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateTransfer({
      from: draft.from ? Number(draft.from) : null,
      to: draft.to ? Number(draft.to) : null,
      amountMinor,
    });
    const mapped: Partial<Record<keyof Draft, string>> = {
      from: validation.from,
      to: validation.to,
      amount: validation.amountMinor,
    };
    setErrors(mapped);
    if (Object.values(mapped).some(Boolean)) return;
    setReviewOpen(true);
  };

  const confirmTransfer = async () => {
    if (submitting) return; // duplicate-submission guard
    setSubmitting(true);
    setServerError(null);
    try {
      const tx = await api.transfer(Number(draft.from), Number(draft.to), amountMinor!);
      toast.push({
        kind: "success",
        title: "Transfer confirmed",
        description: `${formatMoney(tx.amount)} moved — ledger entry #${tx.id}.`,
      });
      setCompleted(tx);
      setReviewOpen(false);
      setDraft(emptyDraft);
      accountsState.refetch();
    } catch (error) {
      const message = errorMessage(error);
      setServerError(message);
      toast.push({ kind: "error", title: "Transfer failed", description: message });
    } finally {
      setSubmitting(false);
    }
  };

  if (accountsState.loading) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-8 w-48" />
        <Card className="max-w-xl p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-4 h-10 w-full" />
          <Skeleton className="mt-4 h-10 w-40" />
        </Card>
      </div>
    );
  }

  if (accountsState.error) {
    return (
      <Card className="max-w-xl">
        <ErrorState error={accountsState.error} onRetry={accountsState.refetch} />
      </Card>
    );
  }

  if (accounts.length < 2) {
    return (
      <Card className="max-w-xl">
        <EmptyState
          icon={<ArrowLeftRight aria-hidden="true" className="size-6" />}
          title="At least two accounts are required"
          description="Transfers move money between two different accounts. Create another account first."
          action={
            <Link
              to="/accounts/new"
              className="inline-flex h-9 items-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              Create account
            </Link>
          }
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Transfer</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Moves money between two accounts atomically via <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-white/10">POST /transfers</code>.
        </p>
      </div>

      {completed && (
        <Card className="border-emerald-200 dark:border-emerald-500/30">
          <CardContent className="flex items-start gap-3 p-4">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-500" />
            <div className="text-sm">
              <p className="font-semibold text-slate-900 dark:text-white">
                Transfer confirmed — {formatMoney(completed.amount)}
              </p>
              <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                Ledger entry #{completed.id} recorded at {formatDateTime(completed.createdAt)}.
              </p>
            </div>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setCompleted(null)}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>New transfer</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={openReview} className="flex flex-col gap-4" noValidate>
            <SelectInput
              label="From account"
              value={draft.from}
              error={errors.from}
              onChange={(e) => setField("from")(e.target.value)}
              disabled={submitting}
            >
              <option value="">Select source…</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.owner} (#{account.id}) — {formatMoney(account.balance)}
                </option>
              ))}
            </SelectInput>

            <SelectInput
              label="To account"
              value={draft.to}
              error={errors.to}
              onChange={(e) => setField("to")(e.target.value)}
              disabled={submitting}
            >
              <option value="">Select destination…</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id} disabled={String(account.id) === draft.from}>
                  {account.owner} (#{account.id}) — {formatMoney(account.balance)}
                </option>
              ))}
            </SelectInput>

            <TextInput
              label="Amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={draft.amount}
              error={errors.amount}
              hint={source ? `Available: ${formatMoney(source.balance)}` : undefined}
              onChange={(e) => setField("amount")(e.target.value)}
              disabled={submitting}
            />

            {serverError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {serverError}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="self-start">
              Review transfer
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>

      <Modal
        open={reviewOpen}
        onClose={() => !submitting && setReviewOpen(false)}
        title="Review transfer"
        description="Confirm the details before the money moves."
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 dark:bg-white/5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{source?.owner}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Balance after: {source ? formatMoney(source.balance - (amountMinor ?? 0)) : "—"}
              </p>
            </div>
            <ArrowLeftRight aria-hidden="true" className="size-5 shrink-0 text-emerald-500" />
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{destination?.owner}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Balance after: {destination ? formatMoney(destination.balance + (amountMinor ?? 0)) : "—"}
              </p>
            </div>
          </div>
          <p className="text-center text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(amountMinor ?? 0)}
          </p>
          {serverError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {serverError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setReviewOpen(false)} disabled={submitting}>
              Back
            </Button>
            <Button type="button" loading={submitting} onClick={confirmTransfer}>
              Confirm transfer
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}