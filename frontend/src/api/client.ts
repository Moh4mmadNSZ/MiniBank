/**
 * Centralized, typed API client.
 *
 * One interface (BankApi) with two implementations:
 *   - live:   fetch against the real MiniBank backend
 *   - mock:   the isolated in-memory adapter (explicit demo mode only)
 *
 * The live client enforces a request timeout, cancels stale requests, and
 * normalizes every failure into ApiError. It never falls back to mock data:
 * if the backend is unreachable, callers receive a network ApiError.
 */

import { REQUEST_TIMEOUT_MS, type AppConfig } from "./config";
import { ApiError } from "./errors";
import { createMockBackend, type MockBackend } from "./mock";
import { toAccount, toTransaction, type Account, type Transaction, type WireAccount, type WireTransaction } from "./types";

export interface BankApi {
  readonly mode: AppConfig["mode"];
  /** Reads accept an optional AbortSignal so stale requests can be cancelled. */
  listAccounts(signal?: AbortSignal): Promise<Account[]>;
  getAccount(id: number, signal?: AbortSignal): Promise<Account>;
  createAccount(owner: string): Promise<Account>;
  deposit(id: number, amount: number): Promise<Account>;
  withdraw(id: number, amount: number): Promise<Account>;
  transfer(from: number, to: number, amount: number): Promise<Transaction>;
  listTransactions(id: number, signal?: AbortSignal): Promise<Transaction[]>;
}

interface RequestOptions {
  signal?: AbortSignal;
}

async function request<T>(
  cfg: AppConfig,
  method: "GET" | "POST",
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), REQUEST_TIMEOUT_MS);

  // Chain the caller's signal into our timeout controller.
  const onCallerAbort = () => controller.abort(options.signal?.reason);
  if (options.signal) {
    if (options.signal.aborted) controller.abort(options.signal.reason);
    else options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${cfg.baseUrl}${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      const reason = controller.signal.reason;
      if (reason instanceof DOMException && reason.name === "TimeoutError") {
        throw new ApiError("timeout", "The MiniBank API did not respond in time.");
      }
      throw new ApiError("aborted", "Request cancelled.");
    }
    throw new ApiError("network", "Could not reach the MiniBank API.");
  } finally {
    clearTimeout(timeout);
    if (options.signal) options.signal.removeEventListener("abort", onCallerAbort);
  }

  if (!response.ok) {
    // Backend error contract: {"error": "<message>"} — tolerate malformed bodies.
    let message = `Request failed (${response.status})`;
    try {
      const payload: unknown = await response.json();
      if (
        typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof (payload as { error: unknown }).error === "string"
      ) {
        message = (payload as { error: string }).error;
      }
    } catch {
      // keep the generic message
    }
    const kind =
      response.status === 400
        ? "validation"
        : response.status === 404
          ? "not-found"
          : response.status === 409
            ? "conflict"
            : "server";
    throw new ApiError(kind, message, response.status);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError("server", "The API returned a malformed response.");
  }
}

function createLiveClient(cfg: AppConfig): BankApi {
  const post = <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(cfg, "POST", path, body, options);
  const get = <T>(path: string, options?: RequestOptions) => request<T>(cfg, "GET", path, undefined, options);

  return {
    mode: "live",
    listAccounts: (signal) => get<WireAccount[]>("/accounts", { signal }).then((rows) => rows.map(toAccount)),
    getAccount: (id, signal) => get<WireAccount>(`/accounts/${id}`, { signal }).then(toAccount),
    createAccount: (owner) => post<WireAccount>("/accounts", { owner }).then(toAccount),
    deposit: (id, amount) => post<WireAccount>(`/accounts/${id}/deposit`, { amount }).then(toAccount),
    withdraw: (id, amount) => post<WireAccount>(`/accounts/${id}/withdraw`, { amount }).then(toAccount),
    transfer: (from, to, amount) => post<WireTransaction>("/transfers", { from, to, amount }).then(toTransaction),
    listTransactions: (id, signal) =>
      get<WireTransaction[]>(`/accounts/${id}/transactions`, { signal }).then((rows) => rows.map(toTransaction)),
  };
}

export function createApi(cfg: AppConfig, mock?: MockBackend): BankApi {
  if (cfg.mode === "mock") return mock ?? createMockBackend();
  return createLiveClient(cfg);
}