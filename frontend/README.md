# MiniBank frontend

A premium dark-first React dashboard for the MiniBank ledger API: balances,
cash-flow charts, the full transaction ledger, and atomic transfers between
accounts. It talks to the real Go backend — nothing is faked, and failures
are shown as failures.

- **Stack:** React 19 + TypeScript (strict, no `any`) + Vite 8, Tailwind CSS 4,
  react-router (hash routing), recharts, Vitest + Testing Library.
- **Location:** everything lives in `frontend/`. The backend (`cmd/`,
  `internal/`, CI, Docker, k8s, charts, scripts) is untouched.

## Scripts

Run from `frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at `http://localhost:5173/MiniBank/` (the app is served under the `/MiniBank/` base in every mode) |
| `npm run build` | `tsc --noEmit` + production build into `dist/` |
| `npm run preview` | Serves the production build at `http://localhost:4173/MiniBank/` |
| `npm run test` | Vitest run (52 tests: API contract, error mapping, validation, analytics, UI flows) |
| `npm run typecheck` / `npm run lint` | Strict TS check / ESLint |

## API configuration

All configuration is build-time `VITE_*` variables (see `.env.example`-style
docs in `src/api/config.ts`). Never put secrets in `VITE_*` — they ship to the
browser. The MiniBank API has no authentication, so none are needed.

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_MODE` | `live` | `live` hits the real API; `mock` uses an isolated in-memory demo backend. Mock is always explicit and shows a persistent demo banner — it is **never** a silent fallback for failed live requests. |
| `VITE_API_BASE_URL` | `http://localhost:8080` | Base URL of the backend, no trailing slash. |
| `VITE_CURRENCY_CODE` | `USD` | ISO 4217 code used for display only. |
| `VITE_AMOUNT_SCALE` | `100` | The backend stores integer minor units (cents). This is a display-only scale; the API contract is untouched. |

Example for local development against a locally running backend:

```bash
STORE=memory go run ./cmd/minibank        # repo root, listens on :8080
cd frontend
cp .env.example .env.local                # empty VITE_API_BASE_URL → same-origin via the dev proxy
npm run dev                               # open http://localhost:5173/MiniBank/
```

The dev and preview servers proxy `/accounts`, `/transfers`, `/healthz`,
`/readyz` and `/metrics` to `http://localhost:8080`, so no CORS is involved.

### CORS caveat (important for deployed live mode)

The MiniBank backend does **not** send CORS headers. A page served from
GitHub Pages (`https://<user>.github.io`) calling a different origin will be
blocked by the browser. Live mode therefore works when:

1. the frontend is served **same-origin** as the API (e.g. behind the same
   reverse proxy as the Go binary), or
2. the API host adds CORS headers at the infrastructure level (proxy/gateway),
   or
3. you stay in demo mode (the default for the Pages deployment).

Demo mode (`VITE_API_MODE=mock`) seeds a clearly-labelled synthetic ledger and
mirrors every backend rule (owner length, amount range, insufficient-funds
409s, atomic transfers), so the UI behaves exactly like production.

## Deployment (GitHub Pages)

`.github/workflows/frontend.yml` is a dedicated pipeline (the backend `ci.yml`
is untouched):

1. `npm ci` → typecheck → lint → test → build.
2. Uploads `frontend/dist` and deploys with the official Pages actions
   (`configure-pages`, `upload-pages-artifact`, `deploy-pages`), least-privilege
   permissions (`contents: read`, `pages: write`, `id-token: write`).
3. Triggers on pushes to `master` that touch `frontend/**`, plus manual
   `workflow_dispatch`.

The site is served at `https://<user>.github.io/MiniBank/` with hash routing
(`#/transactions` etc.), so deep links never 404 on Pages.

**By default the deployed site runs in demo mode.** To point it at a live API,
set repository variables `VITE_API_MODE=live` and
`VITE_API_BASE_URL=https://your-minibank-host`, then re-run the workflow.
GitHub Pages cannot host the Go backend itself.

## Behaviour notes

- **No invented data.** Totals, charts and balances derive exclusively from
  API responses; an unreachable API renders an error state with retry, never
  fabricated numbers.
- **Honest mutations.** Deposit/withdraw/transfer only report success when the
  API confirms (2xx); backend errors (`400/404/409`, `{"error": "…"}`) are
  surfaced verbatim. Duplicate submissions are guarded.
- **Filtering is client-side.** The ledger endpoints return full histories, so
  the transactions page filters/searches in the browser.
- **Accessibility.** Keyboard-navigable (including a ⌘K/Ctrl+K command
  palette), focus-trapped dialogs, `role="alert"` errors, visible focus rings,
  and `prefers-reduced-motion` respected via CSS.
- **Money.** Inputs are decimal (e.g. `12.34`) and converted to integer minor
  units (`1234`) with `VITE_AMOUNT_SCALE=100` before hitting the API.