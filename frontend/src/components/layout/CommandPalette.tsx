import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeftRight,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { cn } from "../../lib/cn";

interface Command {
  id: string;
  label: string;
  hint: string;
  icon: typeof Search;
  to: string;
  keywords: string;
}

const commands: Command[] = [
  { id: "dashboard", label: "Dashboard", hint: "Balances, charts, recent activity", icon: LayoutDashboard, to: "/", keywords: "home overview balance" },
  { id: "transactions", label: "Transactions", hint: "Search and filter the ledger", icon: ListOrdered, to: "/transactions", keywords: "history ledger search" },
  { id: "transfer", label: "Transfer money", hint: "Move funds between accounts", icon: ArrowLeftRight, to: "/transfer", keywords: "send pay move" },
  { id: "accounts", label: "Accounts", hint: "All accounts", icon: Wallet, to: "/accounts", keywords: "list wallet" },
  { id: "new-account", label: "Create account", hint: "Open a new ledger account", icon: Plus, to: "/accounts/new", keywords: "open new add" },
];

/**
 * Minimal command palette: opens with Ctrl/Cmd+K, filters commands, and
 * navigates with the keyboard (arrows + Enter) or mouse.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.hint} ${c.keywords}`.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) {
          setOpen(false);
        } else {
          setQuery("");
          setActiveIndex(0);
          setOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Focus after the dialog mounts (DOM synchronization, not state).
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  if (!open) return null;

  const run = (command: Command) => {
    setOpen(false);
    navigate(command.to);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % Math.max(filtered.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + filtered.length) % Math.max(filtered.length, 1));
    } else if (event.key === "Enter" && filtered[activeIndex]) {
      event.preventDefault();
      run(filtered[activeIndex]!);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[12vh]">
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900 animate-modal-in"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 dark:border-white/10">
          <Search aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Type a command…"
            aria-label="Search commands"
            className="h-12 w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <kbd className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:border-white/10">
            ESC
          </kbd>
        </div>
        <ul role="listbox" aria-label="Commands" className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">No matching commands</li>
          )}
          {filtered.map((command, index) => {
            const Icon = command.icon;
            const active = index === activeIndex;
            return (
              <li key={command.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => run(command)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left",
                    active ? "bg-emerald-500/10 text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4.5 shrink-0 text-emerald-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{command.label}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{command.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}