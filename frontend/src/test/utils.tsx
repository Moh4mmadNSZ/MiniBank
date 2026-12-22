import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ApiProvider } from "../api/ApiContext";
import { ToastProvider } from "../components/ui/toast";
import type { BankApi } from "../api/client";

/** Render a component with the providers pages depend on. */
export function renderWithProviders(
  ui: ReactElement,
  { api, route = "/" }: { api: BankApi; route?: string },
) {
  return render(
    <ApiProvider api={api}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </ToastProvider>
    </ApiProvider>,
  );
}