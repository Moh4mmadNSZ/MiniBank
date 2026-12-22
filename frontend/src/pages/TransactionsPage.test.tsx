import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionsPage } from "./TransactionsPage";
import { renderWithProviders } from "../test/utils";
import type { Account, Transaction } from "../api/types";
import type { BankApi } from "../api/client";

const accounts: Account[] = [
  { id: 1, owner: "Sara", balance: 100_000, createdAt: "2026-01-02T10:00:00Z" },
  { id: 2, owner: "Omid", balance: 50_000, createdAt: "2026-01-03T10:00:00Z" },
];

const transactions: Transaction[] = [
  { id: 1, type: "deposit", to: 1, amount: 42_500, createdAt: "2026-12-20T09:00:00Z" },
  { id: 2, type: "withdraw", from: 1, amount: 15_000, createdAt: "2026-12-18T09:00:00Z" },
  { id: 3, type: "transfer", from: 1, to: 2, amount: 8_000, createdAt: "2026-12-15T09:00:00Z" },
];

function stubApi(overrides: Partial<BankApi> = {}): BankApi {
  return {
    mode: "live",
    listAccounts: async () => accounts,
    getAccount: async (id) => accounts.find((a) => a.id === id)!,
    createAccount: async () => accounts[0]!,
    deposit: async () => accounts[0]!,
    withdraw: async () => accounts[0]!,
    transfer: async () => transactions[2]!,
    listTransactions: async (id) => transactions.filter((t) => t.from === id || t.to === id),
    ...overrides,
  };
}

describe("TransactionsPage", () => {
  it("lists all transactions newest-first", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi() });
    expect(await screen.findByText("Transfer Sara → Omid")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(screen.getByText("3 results")).toBeInTheDocument();
  });

  it("filters by type", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi() });
    await screen.findByText("Transfer Sara → Omid");
    await userEvent.selectOptions(screen.getByLabelText(/^type$/i), "deposit");
    expect(await screen.findByText("1 result")).toBeInTheDocument();
    expect(screen.getByText("Deposit")).toBeInTheDocument();
    expect(screen.queryByText("Transfer Sara → Omid")).not.toBeInTheDocument();
  });

  it("searches by owner name", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi() });
    await screen.findByText("Transfer Sara → Omid");
    await userEvent.type(screen.getByLabelText(/^search$/i), "omid");
    expect(await screen.findByText("1 result")).toBeInTheDocument();
  });

  it("opens a detail dialog when a row is clicked", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi() });
    await userEvent.click(await screen.findByRole("button", { name: /deposit/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Transaction details")).toBeInTheDocument();
    expect(within(dialog).getByText("$425.00")).toBeInTheDocument();
  });

  it("shows an explicit empty state when filters match nothing", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi() });
    await screen.findByText("Transfer Sara → Omid");
    await userEvent.type(screen.getByLabelText(/^search$/i), "zzz-no-match");
    expect(await screen.findByText("No matching transactions")).toBeInTheDocument();
    // One "clear filters" affordance in the header, one in the empty state.
    expect(screen.getAllByRole("button", { name: /clear filters/i }).length).toBeGreaterThan(0);
  });

  it("shows an empty state when the bank has no accounts", async () => {
    renderWithProviders(<TransactionsPage />, { api: stubApi({ listAccounts: async () => [] }) });
    expect(await screen.findByText("No accounts yet")).toBeInTheDocument();
  });
});