import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { DashboardPage } from "./DashboardPage";
import { renderWithProviders } from "../test/utils";
import { ApiError } from "../api/errors";
import type { Account, Transaction } from "../api/types";
import type { BankApi } from "../api/client";

const account: Account = { id: 1, owner: "Sara", balance: 123_456, createdAt: "2026-01-02T10:00:00Z" };

const transaction: Transaction = {
  id: 10,
  type: "deposit",
  to: 1,
  amount: 42_500,
  createdAt: new Date().toISOString(),
};

function stubApi(overrides: Partial<BankApi> = {}): BankApi {
  return {
    mode: "live",
    listAccounts: async () => [account],
    getAccount: async () => account,
    createAccount: async () => account,
    deposit: async () => account,
    withdraw: async () => account,
    transfer: async () => transaction,
    listTransactions: async () => [transaction],
    ...overrides,
  };
}

describe("DashboardPage", () => {
  it("shows loading skeletons while accounts are pending", () => {
    const api = stubApi({
      listAccounts: () => new Promise(() => {}), // never resolves
    });
    renderWithProviders(<DashboardPage />, { api });
    expect(document.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
  });

  it("shows an empty state and a create-account action when there are no accounts", async () => {
    renderWithProviders(<DashboardPage />, { api: stubApi({ listAccounts: async () => [] }) });
    expect(await screen.findByText("No accounts yet")).toBeInTheDocument();
    // MemoryRouter renders plain paths (the app uses HashRouter in production).
    expect(screen.getByRole("link", { name: /create account/i })).toHaveAttribute("href", "/accounts/new");
  });

  it("shows an error state with retry when the API fails — and no fabricated totals", async () => {
    const listAccounts = vi.fn(async () => {
      throw new ApiError("network", "Could not reach the MiniBank API.");
    });
    renderWithProviders(<DashboardPage />, { api: stubApi({ listAccounts }) });

    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/could not reach/i);
    // No balance is invented while the API is down.
    expect(screen.queryByText("Total balance")).not.toBeInTheDocument();

    const retry = screen.getByRole("button", { name: /try again/i });
    retry.click();
    await waitFor(() => expect(listAccounts).toHaveBeenCalledTimes(2));
  });

  it("renders real balances and recent activity when data exists", async () => {
    renderWithProviders(<DashboardPage />, { api: stubApi() });
    // 123456 minor units → $1,234.56 (scale 100); shown on the total card and the account card.
    expect((await screen.findAllByText("$1,234.56")).length).toBeGreaterThan(0);
    expect(await screen.findByText("Recent activity")).toBeInTheDocument();
    // The seeded transaction (42500 minor units) shows in the ledger and income card.
    expect((await screen.findAllByText("$425.00")).length).toBeGreaterThan(0);
  });
});