import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createApi, type BankApi } from "./client";
import { config, type AppConfig } from "./config";

const ApiContext = createContext<BankApi | null>(null);

export function ApiProvider({
  children,
  api,
  cfg = config,
}: {
  children: ReactNode;
  /** Injection point for tests and explicit demo mode. */
  api?: BankApi;
  cfg?: AppConfig;
}) {
  const value = useMemo(() => api ?? createApi(cfg), [api, cfg]);
  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}

export function useApi(): BankApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi must be used inside <ApiProvider>");
  return api;
}