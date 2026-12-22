import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AmountActionModal } from "./amount-modal";
import { renderWithProviders } from "../../test/utils";
import { ApiError } from "../../api/errors";
import type { Account } from "../../api/types";
import type { BankApi } from "../../api/client";

const account: Account = { id: 1, owner: "Sara", balance: 50_000, createdAt: "2026-01-02T10:00:00Z" };

function stubApi(overrides: Partial<BankApi> = {}): BankApi {
  return {
    mode: "live",
    listAccounts: async () => [account],
    getAccount: async () => account,
    createAccount: async () => account,
    deposit: async () => account,
    withdraw: async () => account,
    transfer: async () => {
      throw new ApiError("server", "unexpected call", 500);
    },
    listTransactions: async () => [],
    ...overrides,
  };
}

function renderModal(api: BankApi, mode: "deposit" | "withdraw" = "deposit") {
  const onCompleted = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <AmountActionModal
      open
      mode={mode}
      accounts={[account]}
      fixedAccountId={account.id}
      onClose={onClose}
      onCompleted={onCompleted}
    />,
    { api },
  );
  return { onCompleted, onClose };
}

describe("AmountActionModal", () => {
  it("blocks submission and shows a validation message for an empty amount", async () => {
    const deposit = vi.fn(stubApi().deposit);
    const api = stubApi({ deposit });
    const { onCompleted, onClose } = renderModal(api);

    await userEvent.click(screen.getByRole("button", { name: /^deposit$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/enter a valid amount/i);
    expect(deposit).not.toHaveBeenCalled();
    expect(onCompleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("never reports success when the API rejects (insufficient funds)", async () => {
    const withdraw = vi.fn(async () => {
      throw new ApiError("conflict", "insufficient funds", 409);
    });
    renderModal(stubApi({ withdraw }), "withdraw");

    await userEvent.type(screen.getByLabelText(/^amount$/i), "999999");
    await userEvent.click(screen.getByRole("button", { name: /^withdraw$/i }));

    // Error toast appears; a success toast must never appear.
    expect(await screen.findByText("Withdrawal failed")).toBeInTheDocument();
    expect(screen.queryByText("Withdrawal confirmed")).not.toBeInTheDocument();
    expect(screen.queryByText("Deposit confirmed")).not.toBeInTheDocument();
    // The API error is also surfaced inline inside the dialog.
    expect(within(screen.getByRole("dialog")).getAllByText("insufficient funds").length).toBeGreaterThan(0);
  });

  it("reports success only after the API confirms and notifies the caller", async () => {
    const deposit = vi.fn(async () => ({ ...account, balance: 62_500 }));
    const { onCompleted, onClose } = renderModal(stubApi({ deposit }));

    await userEvent.type(screen.getByLabelText(/^amount$/i), "125");
    await userEvent.click(screen.getByRole("button", { name: /^deposit$/i }));

    await waitFor(() => expect(screen.getByText("Deposit confirmed")).toBeInTheDocument());
    expect(deposit).toHaveBeenCalledWith(1, 12_500);
    expect(onCompleted).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("prevents duplicate submissions while a request is in flight", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const deposit = vi.fn(async () => {
      await gate;
      return account;
    });
    renderModal(stubApi({ deposit }));

    await userEvent.type(screen.getByLabelText(/^amount$/i), "10");
    const submit = screen.getByRole("button", { name: /^deposit$/i });
    await userEvent.click(submit);
    await userEvent.click(submit); // second click while the first is pending
    release();

    await waitFor(() => expect(screen.getByText("Deposit confirmed")).toBeInTheDocument());
    expect(deposit).toHaveBeenCalledOnce();
  });
});