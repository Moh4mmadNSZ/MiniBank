/**
 * Frontend configuration, read exclusively from VITE_* build-time variables.
 *
 * SECURITY: VITE_* values are exposed to the browser. Never place secrets here.
 * The MiniBank API has no authentication, so no secrets are needed.
 *
 *   VITE_API_MODE       "live" (default) or "mock". Mock mode is explicit and
 *                       shows a persistent demo banner; it is never a silent
 *                       fallback for failed live requests.
 *   VITE_API_BASE_URL   Base URL of the MiniBank backend in live mode,
 *                       e.g. "https://api.example.com". No trailing slash.
 *   VITE_CURRENCY_CODE  ISO 4217 code used for display, default "USD".
 *   VITE_AMOUNT_SCALE   Smallest-unit scale of the backend integers.
 *                       Default 100 (balances are stored in cents). Display
 *                       only — the API contract is untouched.
 */

export type ApiMode = "live" | "mock";

export interface AppConfig {
  mode: ApiMode;
  baseUrl: string;
  currencyCode: string;
  amountScale: number;
}

export function loadConfig(env: Record<string, string | undefined> = import.meta.env): AppConfig {
  const mode = readEnvFrom(env, "VITE_API_MODE");
  const scaleRaw = readEnvFrom(env, "VITE_AMOUNT_SCALE");
  const scale = scaleRaw !== undefined ? Number(scaleRaw) : 100;

  // An explicitly empty VITE_API_BASE_URL means same-origin (used with the
  // dev/preview server proxy); unset falls back to a local backend.
  const baseRaw = typeof env["VITE_API_BASE_URL"] === "string" ? env["VITE_API_BASE_URL"].trim() : undefined;
  const baseUrl = baseRaw !== undefined ? baseRaw.replace(/\/+$/, "") : "http://localhost:8080";

  return {
    mode: mode === "mock" ? "mock" : "live",
    baseUrl,
    currencyCode: readEnvFrom(env, "VITE_CURRENCY_CODE") ?? "USD",
    amountScale: Number.isFinite(scale) && scale > 0 ? scale : 100,
  };
}

function readEnvFrom(env: Record<string, string | undefined>, key: string): string | undefined {
  const value = env[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export const config = loadConfig();

/** Request timeout for every API call (ms). */
export const REQUEST_TIMEOUT_MS = 10_000;