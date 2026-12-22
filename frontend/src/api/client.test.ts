import { afterEach, describe, expect, it, vi } from "vitest";
import { createApi, type BankApi } from "./client";
import { ApiError, isApiError } from "./errors";
import type { AppConfig } from "./config";

const liveConfig: AppConfig = {
  mode: "live",
  baseUrl: "http://bank.test",
  currencyCode: "USD",
  amountScale: 100,
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("live client — success paths", () => {
  it("maps snake_case wire fields to the typed models", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, [
          { id: 1, owner: "Sara", balance: 123456, created_at: "2026-01-02T10:00:00Z" },
        ]),
      ),
    );
    const api = createApi(liveConfig);
    const accounts = await api.listAccounts();
    expect(accounts).toEqual([{ id: 1, owner: "Sara", balance: 123456, createdAt: "2026-01-02T10:00:00Z" }]);
  });

  it("omits empty transfer legs and sends JSON bodies on POST", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(201, { id: 7, type: "transfer", from: 1, to: 2, amount: 300, created_at: "2026-01-02T10:00:00Z" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const api = createApi(liveConfig);
    const tx = await api.transfer(1, 2, 300);
    expect(tx).toEqual({ id: 7, type: "transfer", from: 1, to: 2, amount: 300, createdAt: "2026-01-02T10:00:00Z" });

    const [, init] = fetchMock.mock.calls[0]! as unknown as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ from: 1, to: 2, amount: 300 }));
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });
});

describe("live client — error normalization", () => {
  it.each([
    [400, "validation"],
    [404, "not-found"],
    [409, "conflict"],
    [500, "server"],
  ] as const)("maps HTTP %i to kind %s and keeps the backend message", async (status, kind) => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(status, { error: "insufficient funds" })));
    const api = createApi(liveConfig);
    await expect(api.withdraw(1, 999)).rejects.toSatisfy(
      (error: unknown) =>
        isApiError(error) && error.kind === kind && error.status === status && error.message === "insufficient funds",
    );
  });

  it("tolerates malformed error bodies", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
    const api = createApi(liveConfig);
    await expect(api.listAccounts()).rejects.toMatchObject({ kind: "server", status: 502 });
  });

  it("turns connection failures into network errors — never into fake data", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));
    const api = createApi(liveConfig);
    await expect(api.listAccounts()).rejects.toSatisfy(
      (error: unknown) => isApiError(error) && error.kind === "network",
    );
  });

  it("times out slow requests", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(init.signal?.reason ?? new DOMException("aborted", "AbortError"));
            });
          }),
      ),
    );
    const api = createApi(liveConfig);
    const pending = api.listAccounts();
    vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).rejects.toSatisfy(
      (error: unknown) => isApiError(error) && error.kind === "timeout",
    );
  });

  it("reports caller cancellation as aborted, not as a failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(init.signal?.reason ?? new DOMException("aborted", "AbortError"));
            });
          }),
      ),
    );
    const api = createApi(liveConfig);
    const controller = new AbortController();
    const pending = api.listAccounts(controller.signal);
    controller.abort();
    await expect(pending).rejects.toSatisfy(
      (error: unknown) => isApiError(error) && error.kind === "aborted",
    );
  });
});

describe("createApi mode selection", () => {
  it("uses the isolated mock adapter only when mode is explicitly mock", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const mockApi: BankApi = createApi({ ...liveConfig, mode: "mock" });
    expect(mockApi.mode).toBe("mock");
    const accounts = await mockApi.listAccounts();
    expect(accounts.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();

    const liveApi = createApi(liveConfig);
    expect(liveApi.mode).toBe("live");
  });
});

describe("ApiError", () => {
  it("is an Error subclass carrying kind and status", () => {
    const error = new ApiError("conflict", "insufficient funds", 409);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.kind).toBe("conflict");
    expect(error.status).toBe(409);
  });
});