import { HashRouter, Route, Routes } from "react-router";
import { ApiProvider } from "./api/ApiContext";
import { ThemeProvider } from "./state/theme";
import { ToastProvider } from "./components/ui/toast";
import { AppShell } from "./components/layout/AppShell";
import { CommandPalette } from "./components/layout/CommandPalette";
import { DashboardPage } from "./pages/DashboardPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { TransferPage } from "./pages/TransferPage";
import { AccountsPage } from "./pages/AccountsPage";
import { NewAccountPage } from "./pages/NewAccountPage";
import { AccountDetailPage } from "./pages/AccountDetailPage";
import { NotFoundPage } from "./pages/NotFoundPage";

/**
 * HashRouter on purpose: GitHub Pages serves static files only, so deep
 * links like /MiniBank/transactions would 404 without a server rewrite.
 * Hash URLs (/MiniBank/#/transactions) always resolve to index.html.
 */
export function App() {
  return (
    <ThemeProvider>
      <ApiProvider>
        <ToastProvider>
          <HashRouter>
            <AppShell>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/transactions" element={<TransactionsPage />} />
                <Route path="/transfer" element={<TransferPage />} />
                <Route path="/accounts" element={<AccountsPage />} />
                <Route path="/accounts/new" element={<NewAccountPage />} />
                <Route path="/accounts/:id" element={<AccountDetailPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </AppShell>
            <CommandPalette />
          </HashRouter>
        </ToastProvider>
      </ApiProvider>
    </ThemeProvider>
  );
}