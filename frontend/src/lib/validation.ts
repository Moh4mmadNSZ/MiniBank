/**
 * Client-side validation mirroring the backend rules (internal/bank/bank.go)
 * so users get immediate feedback before a request is sent. The server
 * remains the source of truth — these checks never replace API errors.
 */

export const MIN_OWNER_LENGTH = 2;
export const MAX_OWNER_LENGTH = 40;
export const MIN_AMOUNT_MINOR = 1;
export const MAX_AMOUNT_MINOR = 1_000_000_000;

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function validateOwner(owner: string): string | null {
  const trimmed = owner.trim();
  const length = [...trimmed].length;
  if (length < MIN_OWNER_LENGTH || length > MAX_OWNER_LENGTH) {
    return `Owner must be ${MIN_OWNER_LENGTH} to ${MAX_OWNER_LENGTH} characters.`;
  }
  return null;
}

export function validateAmountMinor(amount: number | null): string | null {
  if (amount === null) return "Enter a valid amount.";
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT_MINOR || amount > MAX_AMOUNT_MINOR) {
    return "Amount must be a whole number within the allowed range.";
  }
  return null;
}

export interface TransferDraft {
  from: number | null;
  to: number | null;
  amountMinor: number | null;
}

export function validateTransfer(draft: TransferDraft): FieldErrors<TransferDraft> {
  const errors: FieldErrors<TransferDraft> = {};
  if (draft.from === null) errors.from = "Choose the source account.";
  if (draft.to === null) errors.to = "Choose the destination account.";
  if (draft.from !== null && draft.to !== null && draft.from === draft.to) {
    errors.to = "Source and destination must be different accounts.";
  }
  const amountError = validateAmountMinor(draft.amountMinor);
  if (amountError) errors.amountMinor = amountError;
  return errors;
}