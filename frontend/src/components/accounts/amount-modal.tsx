import { useState, type FormEvent } from "react";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Modal } from "../ui/modal";
import { Button } from "../ui/button";
import { TextInput, SelectInput } from "../ui/field";
import { useToast } from "../ui/toast";
import { useApi } from "../../api/ApiContext";
import { errorMessage, isApiError } from "../../api/errors";
import { formatMoney, parseMoneyInput } from "../../lib/format";
import { validateAmountMinor } from "../../lib/validation";
import type { Account } from "../../api/types";

export type AmountActionMode = "deposit" | "withdraw";

interface AmountActionModalProps {
  open: boolean;
  mode: AmountActionMode;
  accounts: Account[];
  /** Preselected account (account detail page); omit for a picker. */
  fixedAccountId?: number;
  onClose: () => void;
  /** Called after a successful operation so the caller can refetch. */
  onCompleted: () => void;
}

/**
 * Deposit / withdraw dialog wired to the real endpoints. Validates locally
 * (mirroring backend rules), blocks duplicate submissions, and only reports
 * success when the API actually confirms the change.
 */
export function AmountActionModal({ open, mode, accounts, fixedAccountId, onClose, onCompleted }: AmountActionModalProps) {
  const api = useApi();
  const toast = useToast();
  const [accountId, setAccountId] = useState<string>(fixedAccountId ? String(fixedAccountId) : "");
  const [amountInput, setAmountInput] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isDeposit = mode === "deposit";
  const title = isDeposit ? "Deposit funds" : "Withdraw funds";

  const reset = () => {
    setAmountInput("");
    setAmountError(null);
    setServerError(null);
    if (!fixedAccountId) setAccountId("");
  };

  const handleClose = () => {
    if (submitting) return; // never cancel mid-request
    reset();
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return; // duplicate-submission guard

    const id = Number(accountId);
    const amount = parseMoneyInput(amountInput);
    const errors: { account?: string; amount?: string } = {};
    if (!accountId || !Number.isInteger(id) || id <= 0) errors.account = "Choose an account.";
    const amountError = validateAmountMinor(amount);
    if (amountError) errors.amount = amountError;

    setAmountError(errors.amount ?? null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    setServerError(null);
    try {
      if (isDeposit) await api.deposit(id, amount!);
      else await api.withdraw(id, amount!);
      toast.push({
        kind: "success",
        title: isDeposit ? "Deposit confirmed" : "Withdrawal confirmed",
        description: `${isDeposit ? "Deposited" : "Withdrew"} ${formatMoney(amount!)} — the API confirmed the new balance.`,
      });
      onCompleted();
      reset();
      onClose();
    } catch (error) {
      const message = errorMessage(error);
      // Conflicts (e.g. insufficient funds) attach to the amount field so the
      // message appears exactly once, next to the input; other failures get
      // the banner. Never both, to avoid duplicate announcements.
      if (isApiError(error) && error.kind === "conflict") {
        setAmountError(message);
      } else {
        setServerError(message);
      }
      toast.push({
        kind: "error",
        title: isDeposit ? "Deposit failed" : "Withdrawal failed",
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      description={
        isDeposit
          ? "Adds funds to the selected account via the real deposit endpoint."
          : "Removes funds from the selected account. The API rejects amounts above the balance."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {fixedAccountId === undefined && (
          <SelectInput
            label="Account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            disabled={submitting}
          >
            <option value="">Select an account…</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.owner} (#{account.id})
              </option>
            ))}
          </SelectInput>
        )}
        <TextInput
          label="Amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amountInput}
          onChange={(e) => {
            setAmountInput(e.target.value);
            setAmountError(null);
          }}
          error={amountError}
          disabled={submitting}
        />
        {serverError && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {serverError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isDeposit ? (
              <>
                <ArrowDownToLine aria-hidden="true" className="size-4" /> Deposit
              </>
            ) : (
              <>
                <ArrowUpFromLine aria-hidden="true" className="size-4" /> Withdraw
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}