/**
 * Normalized API errors. The backend answers failures with
 * {"error": "<message>"} and 400/404/409/500 statuses; network problems are
 * normalized into the same shape so the UI has exactly one error contract.
 */

export type ApiErrorKind =
  | "validation" // 400 — bad input (amount, owner, ids)
  | "not-found" // 404
  | "conflict" // 409 — e.g. insufficient funds
  | "server" // 5xx or malformed response
  | "network" // request could not be completed
  | "timeout" // request exceeded the deadline
  | "aborted"; // cancelled by the caller

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Human-friendly text for any thrown value coming from the API layer. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.kind === "network") return "Could not reach the MiniBank API. Check your connection or API URL.";
    if (error.kind === "timeout") return "The MiniBank API did not respond in time.";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}