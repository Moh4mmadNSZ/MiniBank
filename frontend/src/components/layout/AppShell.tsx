import { NavLink, useLocation } from "react-router";
import { useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  LayoutDashboard,
  ListOrdered,
  Moon,
  Plus,
  Sun,
  Wallet,
  Menu,
  X,
  FlaskConical,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { useTheme } from "../../state/theme";
import { config } from "../../api/config";

const navigation = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ListOrdered, end: false },
  { to: "/transfer", label: "Transfer", icon: ArrowLeftRight, end: false },
  { to: "/accounts", label: "Accounts", icon: Wallet, end: false },
] as const;

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
        end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500",
              isActive
                ? "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100",
            )
          }
        >
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 font-bold text-white shadow-md shadow-emerald-600/30"
      >
        M
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">MiniBank</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Ledger & transfers</p>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
    >
      {theme === "dark" ? (
        <Sun aria-hidden="true" className="size-4.5" />
      ) : (
        <Moon aria-hidden="true" className="size-4.5" />
      )}
    </button>
  );
}

function DemoBanner() {
  if (config.mode !== "mock") return null;
  return (
    <div
      role="note"
      className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
    >
      <FlaskConical aria-hidden="true" className="size-4 shrink-0" />
      Demo mode — seeded sample data, not a real account. No backend is connected.
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white/70 px-4 py-5 backdrop-blur lg:flex dark:border-white/10 dark:bg-slate-950/70">
        <Brand />
        <div className="mt-6 flex-1">
          <NavItems />
        </div>
        <div className="flex flex-col gap-3">
          <DemoBanner />
          <NavLink
            to="/accounts/new"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <Plus aria-hidden="true" className="size-4" />
            New account
          </NavLink>
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              {config.mode === "mock" ? "Demo data" : "Live API"}
            </p>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur lg:hidden dark:border-white/10 dark:bg-slate-950/80">
        <Brand />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col gap-4 border-l border-slate-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-slate-950"
          >
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-500"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <NavItems onNavigate={() => setMobileNavOpen(false)} />
            <DemoBanner />
            <NavLink
              to="/accounts/new"
              onClick={() => setMobileNavOpen(false)}
              className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <Plus aria-hidden="true" className="size-4" />
              New account
            </NavLink>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8" key={location.pathname}>
        <div className="mb-4 lg:hidden">{config.mode === "mock" && <DemoBanner />}</div>
        {children}
      </main>
    </div>
  );
}