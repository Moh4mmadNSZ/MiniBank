# MiniBank

[![Backend CI](https://github.com/Moh4mmadNSZ/MiniBank/actions/workflows/ci.yml/badge.svg)](https://github.com/Moh4mmadNSZ/MiniBank/actions/workflows/ci.yml)
[![Frontend deploy](https://github.com/Moh4mmadNSZ/MiniBank/actions/workflows/frontend.yml/badge.svg?branch=master)](https://github.com/Moh4mmadNSZ/MiniBank/actions/workflows/frontend.yml)

**MiniBank is a full-stack banking demo:** a Go ledger API that keeps money
consistent under concurrent requests — accounts, deposits, withdrawals, atomic
transfers and per-account history, persisted in PostgreSQL — paired with a
polished, dark-first React dashboard that consumes that API.

**Live demo (GitHub Pages, explicit demo mode — no backend attached):**
<https://moh4mmadNSZ.github.io/MiniBank/>

![MiniBank dashboard](docs/screenshot.png)

*The deployed dashboard running in demo mode: synthetic seeded accounts,
balances, cash-flow and balance-trend charts, recent ledger activity, and the
persistent demo-mode banner.*

**Intended use:** learning, portfolio and code review. MiniBank has **no
authentication** and moves no real money — see
[Security and limitations](#security-and-limitations) before exposing it
anywhere.

**Project status:** backend complete (Go 1.22 module, PostgreSQL + in-memory
stores, Docker, Compose, Kubernetes, Helm, CI), frontend complete and deployed
to GitHub Pages in demo mode. Related documents:
[DECISIONS.md](DECISIONS.md) (backend design log) and
[frontend/README.md](frontend/README.md) (frontend notes).

## Table of contents

- [Features](#features)
  - [Backend](#backend)
  - [Frontend](#frontend)
  - [Not implemented (out of scope)](#not-implemented-out-of-scope)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Clone the repository](#1-clone-the-repository)
  - [2. Start the backend](#2-start-the-backend)
  - [3. Start the frontend](#3-start-the-frontend)
  - [4. Verify the full stack](#4-verify-the-full-stack)
- [Environment configuration](#environment-configuration)
  - [Backend variables](#backend-variables)
  - [Docker Compose variables](#docker-compose-variables)
  - [Frontend variables](#frontend-variables)
  - [GitHub Actions repository variables](#github-actions-repository-variables)
- [API reference](#api-reference)
  - [Data shapes](#data-shapes)
  - [Errors and validation](#errors-and-validation)
  - [Quick walkthrough with curl](#quick-walkthrough-with-curl)
- [Database and data flow](#database-and-data-flow)
  - [Schema](#schema)
  - [Consistency guarantees](#consistency-guarantees)
  - [End-to-end flow: a transfer](#end-to-end-flow-a-transfer)
- [Testing and quality](#testing-and-quality)
  - [Backend tests](#backend-tests)
  - [Frontend checks](#frontend-checks)
  - [Continuous integration](#continuous-integration)
- [Deployment](#deployment)
  - [GitHub Pages (frontend)](#github-pages-frontend)
  - [Docker and Docker Compose (backend)](#docker-and-docker-compose-backend)
  - [Kubernetes and Helm (backend)](#kubernetes-and-helm-backend)
  - [Prometheus metrics](#prometheus-metrics)
- [Security and limitations](#security-and-limitations)
- [Contributing](#contributing)
- [AI usage](#ai-usage)
- [Project information](#project-information)

## Features

### Backend

- **REST ledger API** built on Go's standard library (`net/http` with Go 1.22
  method+path `ServeMux` patterns) — no web framework.
- **Account management:** create (owner name validated in Unicode runes,
  2–40 after trimming), list (sorted by id), get by id.
- **Money movements:** deposit, withdraw and **atomic transfers**, all recorded
  as ledger entries. Money is always `int64` minor units (`1 ≤ amount ≤ 10^9`),
  never floating point.
- **Per-account history:** oldest-first list of every deposit, withdrawal and
  transfer touching the account.
- **Correct under concurrency:**
  - deposits use a relative `UPDATE balance = balance + $1` inside a
    transaction;
  - withdrawals use one conditional `UPDATE … WHERE balance >= $1`, so two
    concurrent withdrawals cannot both spend the same money;
  - transfers run in **one SQL transaction**, lock both account rows with
    `SELECT … FOR UPDATE` in **ascending id order** (deadlock-free), debit,
    credit and append the ledger row together, and retry on `40P01`/`40001` as
    a safety net;
  - `CHECK (balance >= 0)` is the last line of defence in the schema.
- **Two interchangeable stores** behind one `Store` interface: **PostgreSQL**
  (pgx v5 connection pool; schema bootstrapped at startup) and an in-memory
  `RWMutex` store for tests and quick local runs. The same contract and
  concurrency-storm tests run against both.
- **Strict validation and error handling:** one error→status mapping
  (`400 → 404 → 409` precedence), strict JSON decoding (single object, ≤ 1 MB,
  integer fields), internal errors logged but returned as a generic
  `{"error":"internal error"}`. No SQL is ever built by string concatenation.
- **Operations-ready:** `/healthz` (liveness, never touches the DB), `/readyz`
  (readiness, pings the store), Prometheus `/metrics`, structured JSON request
  logs (`log/slog`), panic recovery, graceful shutdown with request draining,
  fail-fast configuration validation, and a self `-healthcheck` flag for the
  shell-less container image.
- **Packaging:** multi-stage Dockerfile (static binary on `scratch`, non-root
  uid/gid `65532`), Docker Compose (`app` + PostgreSQL, DB port not published),
  Kubernetes manifests (namespace, probes, PVC, Secret, optional Ingress), a
  Helm chart, helper scripts, and GitHub Actions CI.

### Frontend

A single-page **React 19 + TypeScript** application (strict mode, no `any`,
`noUncheckedIndexedAccess`) living entirely in [`frontend/`](frontend/README.md).

- **Dashboard** (`#/`): total balance, income and expenses for the current
  calendar month, 6-month cash-flow and balance-trend charts (recharts),
  account cards and recent activity.
- **Accounts** (`#/accounts`): every account sorted by id; **account detail**
  (`#/accounts/:id`) with live balance, deposit/withdraw actions and the
  account's ledger history; **new account** form (`#/accounts/new`).
- **Transfer** (`#/transfer`): source and destination pickers (the source is
  disabled as a destination), amount entry, a review/confirm dialog, and a
  confirmation summary showing the created ledger entry. The transfer itself is
  the backend's atomic `POST /transfers`.
- **Transactions** (`#/transactions`): full ledger with **client-side**
  filtering and search (account, type, date range, text) — the API returns full
  histories and has no filter parameters.
- **Honest by design:** every number, balance and chart derives from an API
  response. An unreachable API renders an error state with retry — never
  fabricated data. Deposit/withdraw/transfer report success only after the API
  confirms; backend errors (`400/404/409`, `{"error": "…"}`) are shown verbatim.
  Duplicate submissions are blocked while a request is in flight.
- **Explicit demo mode:** `VITE_API_MODE=mock` swaps in an isolated in-memory
  backend with deterministic seeded data (two demo accounts and history) that
  mirrors the backend's validation rules. A persistent banner makes it obvious
  the data is synthetic. Demo mode is always explicit — it is never a silent
  fallback for a failed live request.
- **Polished UX:** dark-first theme with a persisted light/dark toggle, Inter
  variable font, responsive mobile navigation, skeleton loading states, empty
  states, toast notifications, focus-trapped dialogs, keyboard shortcuts and a
  ⌘K / Ctrl+K command palette, reduced-motion support, visible focus rings and
  `role="alert"` errors.
- **Typed API client:** one `BankApi` interface over `fetch` with a 10-second
  timeout, typed error classification (validation / not-found / conflict /
  server / network / timeout / aborted), and `AbortSignal` support on reads so
  stale requests are cancelled and late responses ignored.

### Not implemented (out of scope)

Authentication and user accounts, authorization/roles, multi-currency support
(the currency and minor-unit scale are **display-only** frontend settings), API
pagination, deleting or closing accounts, idempotency keys, overdrafts,
interest/statements, versioned database migrations, CORS headers, TLS
termination, rate limiting, and high-availability PostgreSQL. There is no
OpenAPI/Swagger specification — the [API reference](#api-reference) below is
derived from [`internal/api/server.go`](internal/api/server.go).

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        SPA["React 19 SPA<br/>HashRouter · Tailwind CSS 4<br/>assets under /MiniBank/"]
        DEMO["Explicit demo mode<br/>VITE_API_MODE=mock<br/>in-browser fixture backend"]
    end

    subgraph Backend["Go backend — cmd/minibank"]
        API["internal/api<br/>net/http ServeMux · middleware<br/>JSON handlers · /metrics"]
        STORE["internal/store<br/>Store interface<br/>Memory · Postgres"]
        DOMAIN["internal/bank<br/>domain types · validation<br/>sentinel errors"]
        API --> STORE
        STORE --> DOMAIN
    end

    PG[("PostgreSQL 16<br/>accounts · transactions")]
    MEM[("Memory store<br/>STORE=memory")]
    PROM["Prometheus scraper"]

    SPA -->|"HTTP JSON · VITE_API_MODE=live"| API
    SPA -.->|"demo only — no backend"| DEMO
    STORE -->|"pgx pool · STORE=postgres"| PG
    STORE -.->|"tests and quick local runs"| MEM
    PROM -.->|"GET /metrics"| API
```

**Responsibilities and boundaries**

| Layer | Where | Responsibility |
|---|---|---|
| Presentation | `frontend/` (React SPA) | Rendering, client-side filtering/charting, form UX, explicit demo mode. Never trusted for correctness: it validates early only by mirroring backend rules; the API is the source of truth. |
| HTTP / transport | `internal/api` | Routing, middleware chain (request logging → metrics → panic recovery → handlers), strict JSON decoding, the single error→status mapping (`statusFor`), plain JSON responses. |
| Domain | `internal/bank` | `Account`, `Transaction`, validation rules (`NormalizeOwner`, `ValidateAmount`, `ValidateTransfer`) and sentinel errors. No HTTP, no SQL. |
| Persistence | `internal/store` | `Store` interface with `Memory` and `Postgres` implementations. Each store validates via `bank` before touching data, which enforces the 400 → 404 → 409 error precedence by construction. |
| Entry point | `cmd/minibank` | Environment configuration, store selection (Postgres retries for ~60 s at startup), `http.Server` timeouts, signal-driven graceful shutdown, `-healthcheck` mode. |

Dependencies point inward: `api → store → bank`. The backend has no
authentication layer and sends **no CORS headers**; the frontend handles that
with a same-origin dev/preview proxy locally and an explicit demo mode on
GitHub Pages (see [Deployment](#deployment)).

## Technology stack

**Backend**

| Area | Technology |
|---|---|
| Language | Go (`go.mod` targets **Go 1.22**; the container builds with `golang:1.25-alpine` and CI uses `go-version-file: go.mod`) |
| HTTP | Standard library `net/http` with Go 1.22 `ServeMux` patterns — no framework |
| Database | PostgreSQL 16 (`postgres:16-alpine`) |
| Data access | `github.com/jackc/pgx/v5` v5.7.4 (`pgxpool`), hand-written parameterized SQL |
| Schema management | Idempotent DDL run at startup (no migration files or migration tool) |
| Metrics | `github.com/prometheus/client_golang` v1.22.0 |
| Logging | `log/slog` JSON handler |
| Configuration | Environment variables only (12-factor) |
| Testing | Standard `testing` package, `net/http/httptest`, `-race`; integration tests against Postgres 16 |
| Containers / orchestration | Multi-stage Dockerfile (`scratch`, non-root), Docker Compose, Kubernetes manifests, Helm chart |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |
| Authentication | **None** (not implemented) |

**Frontend**

| Area | Technology |
|---|---|
| Language | TypeScript 6 (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`) |
| Framework | React 19.3 (`react`, `react-dom`) |
| Routing | `react-router` 8.5 using `HashRouter` |
| Build tool | Vite 8.4 (`@vitejs/plugin-react`) |
| Styling / UI | Tailwind CSS 4.3 (`@tailwindcss/vite`), hand-rolled accessible primitives, `lucide-react` icons, `@fontsource-variable/inter` |
| Charts | `recharts` 3.11 |
| State | React context for API client, theme and toasts; local component state; no external state library |
| API client | Hand-written typed `fetch` wrapper (`src/api/client.ts`) |
| Testing | Vitest 5.1, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom` |
| Lint / type-check | ESLint 10 + `typescript-eslint` 8.77; `tsc --noEmit` |
| Package manager | npm (lockfile: `frontend/package-lock.json`) |
| Hosting | GitHub Pages via the official Pages actions (`configure-pages`, `upload-pages-artifact`, `deploy-pages`), Node 22 in CI |
| Authentication | **None** (the backend has no auth) |

## Repository structure

```text
MiniBank/
├── cmd/minibank/             # entry point: env config, store selection, HTTP server, graceful shutdown, -healthcheck
├── internal/
│   ├── bank/                 # domain types, validation rules, sentinel errors (+ unit tests)
│   ├── store/                # Store interface, Memory (RWMutex) and Postgres (pgx) stores (+ contract/storm tests)
│   └── api/                  # routes, handlers, JSON helpers, error→status mapping, middleware, Prometheus metrics (+ httptest tests)
├── frontend/                 # React 19 + TypeScript dashboard (see frontend/README.md)
│   ├── src/
│   │   ├── api/              # typed client, config, errors, explicit mock backend, React context (+ tests)
│   │   ├── components/       # ui primitives, layout, command palette, accounts, charts, transactions
│   │   ├── hooks/            # useAsyncData (cancellation + stale-response guard)
│   │   ├── lib/              # formatting/money parsing, validation, analytics (+ tests)
│   │   ├── pages/            # Dashboard, Transactions, Transfer, Accounts, NewAccount, AccountDetail, NotFound (+ tests)
│   │   ├── state/            # theme provider (dark default, persisted)
│   │   └── test/             # Vitest setup and render helpers
│   ├── public/               # favicon
│   ├── index.html
│   ├── vite.config.ts        # base "/MiniBank/", dev/preview API proxy to localhost:8080
│   ├── vitest.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── .env.example          # documented frontend variables
│   └── README.md             # frontend-specific notes
├── k8s/                      # namespace, ConfigMap, Secret (demo values), PostgreSQL PVC + Deployment, app, optional Ingress
├── charts/minibank/          # Helm chart (app + optional PostgreSQL, Service, optional Ingress)
├── scripts/
│   ├── check-env.sh          # checks that go, git, docker, kubectl, kind/minikube are installed
│   └── smoke.sh              # black-box smoke test against a running API
├── docs/
│   └── screenshot.png        # screenshot of the deployed dashboard (demo mode)
├── .github/workflows/
│   ├── ci.yml                # backend: gofmt, vet, race tests, Postgres integration tests, Docker build + health check
│   └── frontend.yml          # frontend: typecheck, lint, test, build, deploy to GitHub Pages
├── compose.yaml              # API + PostgreSQL for local runs
├── Dockerfile                # multi-stage build → static binary on scratch, non-root
├── .env.example              # variables for docker compose
├── .dockerignore
├── .gitignore
├── go.mod / go.sum
├── DECISIONS.md              # backend design notes
└── README.md
```

Generated directories (`frontend/node_modules/`, `frontend/dist/`) and local
env files (`frontend/.env.local`, `.env`) are git-ignored.

## Getting started

### Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| [Go](https://go.dev/dl/) | 1.22 or newer | Running and testing the backend |
| [Node.js](https://nodejs.org/) + npm | Node 22 (the version used by the frontend workflow) | Running and building the frontend |
| [Docker](https://docs.docker.com/get-docker/) + Docker Compose | current stable | Running PostgreSQL locally via Compose (or the whole backend in a container) |
| Git | any recent | Cloning the repository |
| Optional: PostgreSQL 16 | 16.x | Running the backend against a local database without Docker |
| Optional: kubectl, kind or minikube, Helm | current stable | Kubernetes / Helm deployment paths |

`bash scripts/check-env.sh` checks whether `go`, `git`, `docker`, `kubectl`
and `kind`/`minikube` are available (and whether the Docker daemon is
reachable). The shell scripts in `scripts/` are tracked without an executable
bit — invoke them with `bash`.

### 1. Clone the repository

```bash
git clone https://github.com/Moh4mmadNSZ/MiniBank.git
cd MiniBank
```

### 2. Start the backend

The backend listens on `http://localhost:8080` by default. Pick **one** option
and keep it running in **terminal 1** while you work on the frontend.

**Option A — in-memory store (no database required):**

```bash
STORE=memory go run ./cmd/minibank
```

The in-memory store is per process and loses data on restart; it is meant for
quick runs and tests.

**Option B — PostgreSQL via Docker Compose:**

```bash
cp .env.example .env          # then edit POSTGRES_PASSWORD
docker compose up -d --build
docker compose ps             # wait until both services are "healthy"
```

Compose starts `app` (built from the `Dockerfile`) and `db`
(`postgres:16-alpine`). The database port is not published; only the app can
reach it on the private Compose network, and data persists in the named volume
`pgdata` (kept across `docker compose down`, removed by `docker compose down -v`).
The app applies its schema on startup. Stop everything with
`docker compose down`.

Wait for the API to be ready:

```bash
curl -s localhost:8080/healthz     # {"status":"ok"}
curl -s localhost:8080/readyz      # {"status":"ready"}
```

### 3. Start the frontend

In **terminal 2**:

```bash
cd frontend
npm ci
cp .env.example .env.local    # VITE_API_MODE=live, VITE_API_BASE_URL= (empty → same-origin proxy)
npm run dev
```

Open **<http://localhost:5173/MiniBank/>**.

- The app is always served under the `/MiniBank/` base path (matching GitHub
  Pages), so the dev URL includes `/MiniBank/`.
- With `VITE_API_BASE_URL` **empty**, the Vite dev server proxies `/accounts`,
  `/transfers`, `/healthz`, `/readyz` and `/metrics` to
  `http://localhost:8080` — requests are same-origin, so the browser never
  needs CORS (the Go backend sends no CORS headers).
- Set `VITE_API_BASE_URL` to an absolute URL **only** when that API origin
  allows your origin via CORS (or serves the frontend itself).
- If you set `VITE_API_BASE_URL` and the API rejects the browser request, the
  app shows an error state with retry — it never silently falls back to demo
  data.

**Frontend only, no backend — demo mode:**

```bash
cd frontend
npm ci
VITE_API_MODE=mock npm run dev
```

This shows the persistent "Demo mode" banner and uses synthetic seeded data
inside the browser.

**Production build of the frontend:**

```bash
cd frontend
npm run build       # runs tsc --noEmit, then vite build → frontend/dist/
npm run preview     # serves the build at http://localhost:4173/MiniBank/ (same proxy to :8080)
```

### 4. Verify the full stack

With the backend running on port 8080:

```bash
bash scripts/smoke.sh http://localhost:8080
```

The smoke script creates two uniquely named accounts, deposits, checks
validation errors, transfers, verifies the destination balance, and confirms a
404 for an unknown account. It only creates new accounts, so it is safe to run
repeatedly against the same database.

Then in the browser (`http://localhost:5173/MiniBank/`): create an account,
open it, deposit, withdraw, and transfer between two accounts. The
[quick walkthrough with curl](#quick-walkthrough-with-curl) shows the same
operations against the API directly.

## Environment configuration

### Backend variables

Read by `cmd/minibank` (see [`cmd/minibank/config.go`](cmd/minibank/config.go)):

| Variable | Required | Default | Purpose | Example |
|---|---|---|---|---|
| `PORT` | No | `8080` | HTTP listen port (must be a number 1–65535) | `8080` |
| `STORE` | No | `postgres` | Store implementation: `postgres` or `memory` | `memory` |
| `DATABASE_URL` | **Yes when `STORE=postgres`** | – | PostgreSQL connection string (never logged) | `postgres://minibank:CHANGE_ME@localhost:5432/minibank?sslmode=disable` |
| `MINIBANK_TEST_DATABASE_URL` | No | – | **Tests only.** When set, the Postgres integration tests run against this database instead of being skipped | `postgres://minibank:CHANGE_ME@localhost:5432/minibank?sslmode=disable` |

Invalid configuration exits immediately with one clear log line. The binary
also supports `minibank -healthcheck` (probes `http://127.0.0.1:$PORT/healthz`
and exits 0/1; used by the container `HEALTHCHECK`).

### Docker Compose variables

Read by Compose from a root `.env` file (copy from `.env.example`); these are
interpolation variables for `compose.yaml`, **not** read directly by the Go
app (Compose composes `DATABASE_URL` from them).

| Variable | Required | Default (compose) | Purpose | Example |
|---|---|---|---|---|
| `POSTGRES_USER` | No | `minibank` | Database user | `minibank` |
| `POSTGRES_PASSWORD` | Recommended to change | `change-me` | Database password | a long random value |
| `POSTGRES_DB` | No | `minibank` | Database name | `minibank` |
| `APP_PORT` | No | `8080` | Host port mapped to the API container | `8080` |

`.env` is git-ignored; `.env.example` is committed and contains only
placeholders. For Kubernetes, `k8s/11-secret.yaml` and the Helm chart's default
`postgres.password` contain **demo values for local clusters only** — replace
them (see [Kubernetes and Helm](#kubernetes-and-helm-backend)).

### Frontend variables

All frontend configuration is **build-time** and read from `VITE_*` variables
(see [`frontend/src/api/config.ts`](frontend/src/api/config.ts) and
[`frontend/.env.example`](frontend/.env.example)). Put local overrides in
`frontend/.env.local` (git-ignored).

| Variable | Required | Default | Purpose | Example |
|---|---|---|---|---|
| `VITE_API_MODE` | No | `live` | `live` calls the real API; `mock` uses the isolated in-browser demo backend and shows a persistent demo banner | `live` |
| `VITE_API_BASE_URL` | No | `http://localhost:8080` when unset | Base URL of the backend, no trailing slash. An **empty** value means same-origin (use with the Vite dev/preview proxy) | empty, or `https://api.example.com` |
| `VITE_CURRENCY_CODE` | No | `USD` | ISO 4217 code used for **display only** | `USD` |
| `VITE_AMOUNT_SCALE` | No | `100` | Smallest-unit scale used to format backend integers (**display only**; the API always stores integer minor units) | `100` |

> **Never put secrets in `VITE_*` variables.** Vite inlines them into the
> public JavaScript bundle served to every browser. MiniBank's API has no
> authentication, so no secrets are needed.

### GitHub Actions repository variables

Used by `.github/workflows/frontend.yml` for the Pages build (Settings →
Secrets and variables → Actions → **Variables**):

| Variable | Required | Default in workflow | Purpose | Example |
|---|---|---|---|---|
| `VITE_API_MODE` | No | `mock` | Mode of the deployed GitHub Pages build. Unset → explicit demo mode | `live` |
| `VITE_API_BASE_URL` | Only with `VITE_API_MODE=live` | empty | HTTPS base URL of a live MiniBank API that allows the Pages origin (CORS) | `https://api.example.com` |

## API reference

Base URL locally: `http://localhost:8080`. All application endpoints are
**unauthenticated** — there is no authentication or authorization mechanism in
this project. Request and response bodies are JSON
(`Content-Type: application/json`), amounts are integer minor units, and
timestamps are RFC 3339 in UTC.

There is no OpenAPI/Swagger document in the repository; the routes below are
the exact registrations in
[`internal/api/server.go`](internal/api/server.go) and the behaviour is defined
by [`internal/api/handlers.go`](internal/api/handlers.go),
[`internal/api/json.go`](internal/api/json.go) and
[`internal/bank/bank.go`](internal/bank/bank.go).

| Method | Path | Purpose | Request body | Success | Errors |
|---|---|---|---|---|---|
| `GET` | `/healthz` | Liveness: is the process alive? Never touches the database | – | `200 {"status":"ok"}` | – |
| `GET` | `/readyz` | Readiness: pings the store (2 s timeout) | – | `200 {"status":"ready"}` | `503 {"status":"not ready"}` when the store is unreachable |
| `GET` | `/metrics` | Prometheus metrics (text exposition format) | – | `200` Prometheus text | – |
| `POST` | `/accounts` | Create an account | `{"owner":"Sara"}` | `201` Account + `Location: /accounts/{id}` | `400` invalid owner / malformed JSON |
| `GET` | `/accounts` | List all accounts, sorted by id | – | `200` `[Account…]` (`[]` when empty) | – |
| `GET` | `/accounts/{id}` | Get one account | – | `200` Account | `400` invalid id · `404` account not found |
| `POST` | `/accounts/{id}/deposit` | Deposit into an account | `{"amount":500}` | `200` updated Account | `400` invalid id/amount/JSON · `404` account not found |
| `POST` | `/accounts/{id}/withdraw` | Withdraw from an account | `{"amount":200}` | `200` updated Account | `400` invalid id/amount/JSON · `404` account not found · `409` insufficient funds |
| `POST` | `/transfers` | Atomically transfer between two accounts | `{"from":1,"to":2,"amount":300}` | `201` Transaction | `400` invalid id, same account or invalid amount · `404` either account missing · `409` insufficient funds |
| `GET` | `/accounts/{id}/transactions` | Ledger entries involving the account, **oldest first** | – | `200` `[Transaction…]` | `400` invalid id · `404` account not found |

Requests to unregistered paths or with unsupported methods receive the
standard `net/http` `ServeMux` responses (plain-text `404`/`405`), not the JSON
error envelope.

### Data shapes

**Account**

```json
{
  "id": 1,
  "owner": "Sara",
  "balance": 1000,
  "created_at": "2026-12-22T14:03:59Z"
}
```

**Transaction** — `from` / `to` are omitted when absent: a deposit has only
`to`, a withdrawal only `from`, a transfer has both.

```json
{
  "id": 7,
  "type": "transfer",
  "from": 1,
  "to": 2,
  "amount": 300,
  "created_at": "2026-12-22T14:05:57Z"
}
```

`type` is one of `deposit`, `withdraw`, `transfer`.

### Errors and validation

Errors are `{"error":"<message>"}`. Validation happens before any lookup, so
the precedence is **400 → 404 → 409** (invalid input wins over a missing
account, which wins over insufficient funds).

| Status | When | Example message |
|---|---|---|
| `400` | Malformed JSON, empty body, trailing JSON, wrong field type, field over 1 MB overall, or a domain validation failure | `invalid JSON body`, `owner must be 2 to 40 characters long`, `amount must be an integer between 1 and 1000000000`, `id must be a positive integer`, `from and to must be different accounts` |
| `404` | Account id does not exist | `account not found` |
| `409` | Withdrawal or transfer exceeds the balance | `insufficient funds` |
| `413` | Request body larger than 1 MB (`http.MaxBytesReader`) | `request body larger than 1 MB` |
| `500` | Any unexpected error; details are logged, never returned | `internal error` |

Validation rules:

- `owner`: surrounding whitespace is trimmed, then the length must be
  **2–40 Unicode runes** (so non-Latin names such as `سارا` are accepted).
- `amount`: JSON integer, `1 ≤ amount ≤ 1_000_000_000`. Fractional or string
  values such as `10.5` or `"100"` are rejected with `400`.
- `id` path values: positive integers (`abc`, `0`, `-3` → `400`).
- Transfer: both ids positive, `from != to`, amount in range; body must be a
  single JSON object of at most 1 MB.

### Quick walkthrough with curl

```bash
# create two accounts
curl -s -X POST localhost:8080/accounts -H 'Content-Type: application/json' -d '{"owner":"Sara"}'
curl -s -X POST localhost:8080/accounts -H 'Content-Type: application/json' -d '{"owner":"Omid"}'

# deposit 1000 minor units into account 1, then transfer 300 to account 2
curl -s -X POST localhost:8080/accounts/1/deposit  -H 'Content-Type: application/json' -d '{"amount":1000}'
curl -s -X POST localhost:8080/transfers          -H 'Content-Type: application/json' -d '{"from":1,"to":2,"amount":300}'

# inspect balances and history
curl -s localhost:8080/accounts/1
curl -s localhost:8080/accounts/1/transactions

# errors
curl -s -X POST localhost:8080/accounts/2/withdraw -H 'Content-Type: application/json' -d '{"amount":999999}'
# → 409 {"error":"insufficient funds"}
```

## Database and data flow

### Schema

PostgreSQL 16 stores two tables. The schema is embedded in
[`internal/store/postgres.go`](internal/store/postgres.go) and applied at
startup — there are no separate migration files or migration tool. The DDL is
idempotent (`CREATE TABLE/INDEX IF NOT EXISTS`) and runs inside one transaction
under `pg_advisory_xact_lock`, so two replicas starting at once cannot collide.

```sql
CREATE TABLE IF NOT EXISTS accounts (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner      TEXT        NOT NULL,
    balance    BIGINT      NOT NULL DEFAULT 0 CHECK (balance >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type       TEXT        NOT NULL CHECK (type IN ('deposit', 'withdraw', 'transfer')),
    from_id    BIGINT      REFERENCES accounts (id),
    to_id      BIGINT      REFERENCES accounts (id),
    amount     BIGINT      NOT NULL CHECK (amount > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transactions_from_id_idx ON transactions (from_id);
CREATE INDEX IF NOT EXISTS transactions_to_id_idx   ON transactions (to_id);
```

**Entities and relationships**

- `accounts` — one customer account with its current balance (integer minor
  units) and creation time.
- `transactions` — an append-only ledger. `from_id` and `to_id` reference
  `accounts(id)`: a deposit records `to_id` only, a withdrawal `from_id` only,
  a transfer records both. `GET /accounts/{id}/transactions` selects rows where
  `from_id = $1 OR to_id = $1`, ordered by `id` (oldest first). Ledger rows are
  never updated or deleted; there is no delete/close endpoint.
- Empty lists are serialized as `[]`, never `null`.

The **in-memory store** (`STORE=memory`) implements the same contract with a
single `sync.RWMutex` guarding a map of accounts and an append-only slice of
transactions. It is per process: data is lost on restart and not shared
between replicas, which is why the Kubernetes manifests use `STORE=postgres`.

### Consistency guarantees

- **Deposits:** one transaction containing a relative
  `UPDATE accounts SET balance = balance + $1 … RETURNING …` plus the ledger
  `INSERT` — concurrent deposits cannot overwrite each other (no lost updates),
  and the balance update and history row commit or roll back together.
- **Withdrawals:** the funds check and debit are one conditional statement
  (`UPDATE … WHERE id = $2 AND balance >= $1 RETURNING …`). If no row is
  updated, an `EXISTS` query distinguishes `404` from `409`. No read-check-write
  race is possible. The same transaction inserts the ledger row.
- **Transfers:** one SQL transaction locks both account rows with
  `SELECT balance FROM accounts WHERE id = $1 FOR UPDATE` in **ascending id
  order** (so opposite-direction transfers cannot deadlock), checks the source
  balance, performs the two relative updates, and inserts the transfer ledger
  row — then commits. Deadlock (`40P01`) and serialization-failure (`40001`)
  errors are retried up to 3 times as a safety net.
- **Database-level backstops:** `CHECK (balance >= 0)`, `CHECK (amount > 0)`,
  the transaction-type check constraint, and foreign keys.
- **Memory store:** check-and-update happen under the same mutex; it cannot
  deadlock and preserves money conservation in-process.
- All SQL is parameterized (`$1`, `$2`, …); SQL text is never built from user
  input.

### End-to-end flow: a transfer

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as React SPA
    participant A as Go API
    participant S as Store
    participant D as PostgreSQL 16

    U->>F: Confirm transfer on /transfer
    F->>A: POST /transfers with from, to, amount
    A->>A: Decode JSON (single object, max 1 MB)
    A->>S: Transfer(from, to, amount)
    S->>S: ValidateTransfer (400 on bad input)
    S->>D: BEGIN
    S->>D: SELECT balance FROM accounts WHERE id IN (min, max) FOR UPDATE
    D-->>S: Rows locked (or ErrAccountNotFound to 404)
    S->>S: Check source balance (409 if insufficient)
    S->>D: UPDATE accounts (debit source, credit destination)
    S->>D: INSERT INTO transactions (type=transfer)
    S->>D: COMMIT
    D-->>S: Committed
    S-->>A: Transaction
    A-->>F: 201 Created with the ledger entry
    F->>F: Refresh accounts and history, show success toast
```

1. The transfer page collects source, destination and a decimal amount and
   converts it to integer minor units (`VITE_AMOUNT_SCALE`, default 100 — so
   `12.34` is sent as `1234`). A review dialog shows the details before
   submitting.
2. The frontend calls `api.transfer(from, to, amount)`, which sends
   `POST /transfers` with a 10-second timeout. Success is reported only if the
   API returns `201`.
3. `internal/api` decodes the JSON strictly and calls `store.Transfer`.
4. `internal/store` validates via `bank.ValidateTransfer`, then runs the single
   PostgreSQL transaction described above.
5. On success the API returns the created `Transaction`; the frontend refetches
   accounts and history and shows a confirmation. On failure, the mapped
   `{"error":"…"}` message (for example `insufficient funds` from a `409`) is
   shown to the user verbatim, and nothing in the UI claims success.

## Testing and quality

All commands below were run against the current `master` while preparing this
documentation; results are reported as observed.

### Backend tests

| Command | What it checks | Observed result |
|---|---|---|
| `gofmt -l cmd internal` (CI runs `gofmt -l .` on a clean checkout) | Formatting | no files listed |
| `go vet ./...` | Static analysis | passed |
| `go test -race -count=1 ./...` | Unit + HTTP tests for `cmd/minibank`, `internal/bank`, `internal/store` (Memory), `internal/api`; Postgres integration tests are skipped unless `MINIBANK_TEST_DATABASE_URL` is set | passed (`ok` for all four packages) |
| `MINIBANK_TEST_DATABASE_URL='postgres://minibank:minibank@localhost:5432/minibank?sslmode=disable' go test -race -count=1 -run Postgres -v ./internal/store/` | Postgres integration tests against a real PostgreSQL 16 database (e.g. `docker run -d -p 5432:5432 -e POSTGRES_USER=minibank -e POSTGRES_PASSWORD=minibank -e POSTGRES_DB=minibank postgres:16-alpine`) | passed against `postgres:16-alpine` |
| `bash scripts/smoke.sh http://localhost:8080` | Black-box end-to-end API smoke test against a running server | `13 passed, 0 failed` against `STORE=memory` |

What the test suites cover:

- **Validation and domain rules** (`internal/bank`, table-driven): owner
  trimming and rune length, amount bounds, transfer validation, JSON omission
  of absent transaction sides.
- **Store contract tests** (`internal/store/contract_test.go`): the *same*
  suite runs against Memory and Postgres — create/get/list, deposit, withdraw,
  transfer, history, and every error case including the 400 → 404 → 409
  precedence.
- **Concurrency storms** (`internal/store`): 100 parallel deposits, 50
  competing transfers (exactly 33 succeed), 200 bidirectional transfers (no
  deadlock, money conserved).
- **Postgres specifics:** idempotent migration, UTC timestamps.
- **HTTP layer** (`internal/api`, `httptest`): every endpoint, request/response
  JSON shapes, panic recovery (returns a JSON 500 and keeps serving), readiness
  with the database down, and metrics using route patterns (not raw URLs) as
  labels.
- **Configuration** (`cmd/minibank`): defaults and validation errors.

> **Note:** a clean checkout contains no Go files outside `cmd/` and
> `internal/`. If you have already run `npm install` in `frontend/`, running
> `go test ./...` from the repository root also walks a third-party Go package
> inside `frontend/node_modules/` and lists it as `[no test files]`; it is
> harmless (CI runs on a clean checkout and only sees the four MiniBank
> packages).

### Frontend checks

Run from `frontend/` after `npm ci`:

| Command | What it checks | Observed result |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | Strict TypeScript, including the test files | passed |
| `npm run lint` (`eslint .`) | ESLint 10 with `typescript-eslint` and React Hooks rules | passed |
| `npm run test` (`vitest run`) | 52 tests in 8 files (jsdom + Testing Library) | **52 passed** |
| `npm run build` (`tsc --noEmit && vite build`) | Production bundle in `frontend/dist/` | passed |

What the frontend tests cover:

- **API client** (`src/api/client.test.ts`): successful requests, mapping of
  `400/404/409/500`, network and timeout failures, abort behaviour, and
  live-vs-mock mode selection (mock is never a silent fallback).
- **Mock backend contract** (`src/api/mock.test.ts`): the demo backend mirrors
  the real backend rules — owner/amount validation, insufficient funds,
  transfers, history shape (deposits carry only `to`, withdrawals only
  `from`).
- **Validation** (`src/lib/validation.test.ts`): frontend rules match the
  backend's owner/amount constraints.
- **Money and formatting** (`src/lib/format.test.ts`): decimal input parsing to
  integer minor units and display formatting.
- **Analytics** (`src/lib/analytics.test.ts`): monthly cash-flow aggregation
  and balance progression (internal transfers net to zero).
- **UI flows:** the amount modal never reports success when the API rejects
  (`amount-modal.test.tsx`); dashboard renders real balances and recent
  activity (`DashboardPage.test.tsx`); transactions filtering/search
  (`TransactionsPage.test.tsx`).

There is no frontend end-to-end browser test suite in the repository; the
deployed app was verified manually in a browser, and the backend smoke script
covers the API end to end.

### Continuous integration

- **`.github/workflows/ci.yml` — backend.** Runs on `pull_request` (and on
  pushes to a `main` branch; the repository's default branch is `master`, so in
  practice it runs on pull requests). Jobs: `test` (gofmt check, `go vet`,
  `go test -race -count=1 ./...`), `integration` (Postgres 16 service, runs
  `go test -race -count=1 -run Postgres -v ./internal/store/`), and `build`
  (Docker build, image size must stay below 30 MB, container must answer
  `/healthz`).
- **`.github/workflows/frontend.yml` — frontend + Pages.** Runs on pushes to
  `master` touching `frontend/**` or the workflow file, and on manual
  `workflow_dispatch`. Jobs: `build` (`npm ci`, typecheck, lint, test, build,
  configure-pages, upload-pages-artifact) and `deploy` (`deploy-pages`).

## Deployment

### GitHub Pages (frontend)

- **Live URL:** <https://moh4mmadNSZ.github.io/MiniBank/> — verified returning
  HTTP 200 with its assets and pages resolving and no console errors.
- **What is hosted:** only the **static frontend build** (`frontend/dist`).
  GitHub Pages does not run the Go backend or PostgreSQL.
- **Current mode:** **explicit demo mode**. The workflow builds with
  `VITE_API_MODE: ${{ vars.VITE_API_MODE || 'mock' }}`, and no repository
  variables are configured, so the deployed site shows the persistent
  demo-mode banner and uses the in-browser seeded fixture data (visible in
  [`docs/screenshot.png`](docs/screenshot.png)).
- **Production API base URL:** none configured — there is no live API
  deployment attached to the Pages site. The backend must be hosted separately
  (Docker, Compose, Kubernetes, or any Go host) if you want a live demo.
- **Assets and routing:** `vite.config.ts` sets `base: "/MiniBank/"`, so every
  asset resolves under `https://moh4mmadNSZ.github.io/MiniBank/assets/…`. The
  app uses `HashRouter`, so deep links look like
  `…/MiniBank/#/transactions` or `…/MiniBank/#/accounts/1` and never need
  server-side rewrites on Pages.
- **Switching to a live API on Pages:** set repository variables
  `VITE_API_MODE=live` and `VITE_API_BASE_URL=https://your-minibank-host`, then
  re-run the workflow. Requirements:
  - **HTTPS:** the API URL must be HTTPS (Pages is served over HTTPS).
  - **CORS or same origin:** the Go backend currently sends **no CORS headers**.
    A page on `https://moh4mmadnsz.github.io` cannot call a different-origin API
    unless that host adds CORS headers at the proxy/gateway level. The other
    option is serving the frontend and API from the **same origin** behind one
    reverse proxy.
- **Workflow:** `.github/workflows/frontend.yml` triggers on pushes to `master`
  that change `frontend/**` (or the workflow file) and on manual
  `workflow_dispatch`. Permissions are least-privilege (`contents: read`,
  `pages: write`, `id-token: write`), with a `pages` concurrency group. It uses
  the official actions `actions/configure-pages@v5`,
  `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4` on Node 22.
  Inspect status in **Actions → frontend**
  (<https://github.com/Moh4mmadNSZ/MiniBank/actions/workflows/frontend.yml>) or
  via the badge at the top of this README. In repository settings, **Pages →
  Source** is set to **GitHub Actions**.

### Docker and Docker Compose (backend)

- `docker compose up -d --build` starts the API and PostgreSQL together (see
  [Start the backend](#2-start-the-backend)).
- **The image** is a multi-stage build: `golang:1.25-alpine` compiles a static
  binary (`CGO_ENABLED=0`, `-ldflags "-s -w"`), and the runtime stage is
  `FROM scratch` containing only that binary, running as uid/gid `65532`. The
  scratch image is used instead of `gcr.io/distroless` because gcr.io is often
  unreachable from Iran. `scratch` has no shell or `curl`, so the Docker
  `HEALTHCHECK` and the Compose healthcheck call the binary itself:
  `/minibank -healthcheck`.
- CI enforces that the image stays under 30 MB and that a container started
  with `STORE=memory` answers `/healthz`.

### Kubernetes and Helm (backend)

`k8s/` contains plain manifests (namespace `minibank`): ConfigMap
(`STORE=postgres`), Secret (demo values — replace), PostgreSQL PVC + Deployment
(1 replica) + Service, API Deployment (2 replicas) + Service (port 80 → 8080),
and an optional Ingress. `charts/minibank/` is a Helm chart with the same
pieces (app + optional bundled PostgreSQL, Service, optional Ingress).

**Kubernetes on kind:**

```bash
kind create cluster --name minibank
docker build -t minibank:v1 .
kind load docker-image minibank:v1 --name minibank
kubectl apply -f k8s/
kubectl -n minibank rollout status deploy/postgres
kubectl -n minibank rollout status deploy/minibank
kubectl -n minibank port-forward svc/minibank 8080:80
bash scripts/smoke.sh http://localhost:8080        # in a second terminal
```

minikube: `minikube image load minibank:v1` instead of `kind load`.

**Secrets in Kubernetes.** `k8s/11-secret.yaml` holds *demo values for a local
kind/minikube cluster only*. In a real cluster create the Secret out of band
instead, for example:

```bash
kubectl -n minibank create secret generic minibank-secret \
  --from-literal=POSTGRES_PASSWORD='…' --from-literal=DATABASE_URL='…'
```

or use sealed-secrets / external-secrets.

**Probes.** Three different questions:

| Probe | Path | Question | On failure |
|---|---|---|---|
| `startupProbe` | `/healthz` every 2 s, 30 tries | has the process finished starting? | restart after ~60 s |
| `livenessProbe` | `/healthz` | is the process still alive? (never touches the DB) | restart the container |
| `readinessProbe` | `/readyz` (pings Postgres, 2 s timeout; probe timeout 3 s) | can it serve traffic now? | removed from the Service, not restarted |

The app connects to Postgres (retrying for about a minute) *before* it starts
listening. On a fresh `kubectl apply -f k8s/` Postgres often needs 30–60 s, and
without a startup probe the liveness probe killed the app pods while they were
still waiting for the database (CrashLoopBackOff). The startup probe gives them
up to 60 s; liveness only starts once it has succeeded. A later database outage
only makes `/readyz` fail: the pods stop receiving traffic but keep running.

**PVC vs emptyDir.** Postgres uses a 1 Gi PersistentVolumeClaim, so accounts
survive a Pod restart. An `emptyDir` would be simpler but is deleted with the
pod: every restart would wipe the bank. The PVC is ReadWriteOnce, therefore
Postgres runs as 1 replica with the `Recreate` strategy.

**Why not `STORE=memory` in Kubernetes?** With 2 replicas each pod would have
its own private bank and requests would see different balances.

<details>
<summary><strong>Ingress example (kind + ingress-nginx)</strong></summary>

```bash
cat <<'EOF' | kind create cluster --name minibank --config=-
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    kubeadmConfigPatches:
      - |
        kind: InitConfiguration
        nodeRegistration:
          kubeletExtraArgs:
            node-labels: "ingress-ready=true"
    extraPortMappings:
      - containerPort: 80
        hostPort: 80
EOF
kubectl apply -f https://kind.sigs.k8s.io/examples/ingress/deploy-ingress-nginx.yaml
kubectl -n ingress-nginx wait --for=condition=ready pod -l app.kubernetes.io/component=controller --timeout=120s
echo "127.0.0.1 minibank.local" | sudo tee -a /etc/hosts
kubectl apply -f k8s/
bash scripts/smoke.sh http://minibank.local
```

</details>

<details>
<summary><strong>Helm install / upgrade example</strong></summary>

```bash
kubectl delete namespace minibank --ignore-not-found   # do not mix with k8s/
helm install minibank charts/minibank -n minibank --create-namespace \
  --set postgres.password="$(openssl rand -hex 16)"
kubectl -n minibank port-forward svc/minibank 8080:80
helm upgrade minibank charts/minibank -n minibank --reuse-values --set replicaCount=3
```

</details>

### Prometheus metrics

`GET /metrics` exposes a per-server Prometheus registry containing:

- `http_requests_total{method,path,status}` — request counter; `path` is the
  route pattern such as `/accounts/{id}` (never the raw URL), so labels stay
  bounded;
- `http_request_duration_seconds{method,path}` — latency histogram (default
  buckets);
- `minibank_transfers_total{result="ok|insufficient_funds|error"}` — transfer
  outcomes, pre-initialized to 0;
- Go runtime and process collectors.

## Security and limitations

MiniBank is a **portfolio/demo project, not a production financial service**.
Do not mistake it for one or expose it to untrusted networks without
independent security review and additional controls.

- **No authentication or authorization.** Every API endpoint is public and
  unauthenticated; there are no users, sessions, roles or account ownership.
  Anyone who can reach the API can create accounts, deposit and withdraw. Put
  an authenticating gateway in front of it (or keep it strictly local) before
  any shared deployment.
- **No CORS headers and no TLS in the app.** The Go server speaks plain HTTP
  and sends no `Access-Control-Allow-Origin`; terminate HTTPS at a reverse
  proxy/Ingress and either serve the frontend same-origin or add CORS at the
  infrastructure layer.
- **Secrets.** Database credentials come from `DATABASE_URL` via environment
  variables and are never logged. Root `.env` (Compose) and
  `frontend/.env.local` are git-ignored; `.env.example` files contain only
  placeholders. The Kubernetes Secret manifest and Helm chart ship with
  **demo passwords** — change or replace them for any real cluster. Never put
  secrets in `VITE_*` variables: they are compiled into public browser assets.
- **Frontend is public by nature.** Everything in the deployed bundle,
  including `VITE_*` values, is visible to anyone. The deployed GitHub Pages
  site runs in **demo mode** with synthetic data; the demo banner makes that
  explicit, and demo mode is never activated silently when a live request
  fails.
- **Not production-ready functionality:** no idempotency keys (a retried
  request can repeat an operation), no pagination on lists, no rate limiting,
  no account closing/deletion, no multi-currency accounting (the frontend's
  currency and minor-unit scale are display-only), no versioned migrations, no
  high-availability PostgreSQL, and no audit trail beyond the ledger table.
  Amounts are bounded to `1..1_000_000_000` minor units per operation.
- **Data is not money.** Integer minor units keep arithmetic exact, but the
  service holds no real funds and connects to no payment network.

## Contributing

- **Workflow:** the default branch is `master`. Create a topic branch, make
  focused commits, and open a pull request. Do not push directly to `master`.
- **Before opening a PR:**
  - backend changes: `gofmt -l .`, `go vet ./...`,
    `go test -race -count=1 ./...`, and if you touched SQL or stores, run the
    Postgres integration tests (see [Backend tests](#backend-tests)). Backend CI
    runs on pull requests.
  - frontend changes: in `frontend/` run `npm run typecheck`, `npm run lint`,
    `npm run test` and `npm run build`. The Pages workflow only triggers on
    pushes to `master`, so run these checks locally before opening a PR.
- **Reporting bugs:** open an issue at
  <https://github.com/Moh4mmadNSZ/MiniBank/issues> with steps to reproduce,
  expected vs. actual behaviour, and your environment (Go/Node versions,
  `STORE` mode, browser if frontend-related). The repository has no issue or
  PR templates.
- **Code conventions:** dependencies point inward (`api → store → bank`);
  money stays `int64` minor units; validation rules live in `internal/bank`;
  backend changes should keep the HTTP contract and the 400 → 404 → 409
  precedence intact. Frontend code is strict TypeScript with no `any`.
- **License:** no `LICENSE` file is present in this repository (see
  [Project information](#project-information)).

## AI usage

Preserved from the original backend documentation:

- **Tool:** Claude (chat + coding agent). This reference solution was written
  with Claude and reviewed by the instructor.
- **Used for:** boilerplate (JSON helpers, handler skeletons), first drafts of
  the Dockerfile, compose file, Kubernetes manifests and Helm templates, and
  as a reviewer that tried to break the concurrency code.
- **What the AI got wrong and I fixed:**
  1. The first transfer draft was read-check-write: `SELECT balance`, check in
     Go, then `UPDATE accounts SET balance = $1` with the computed value, without
     a transaction. Under 50 parallel transfers that lets several requests see
     the same old balance (lost updates). Fixed with ONE SQL transaction,
     `SELECT … FOR UPDATE` and relative updates (`balance = balance - $1`).
  2. It then locked the rows in from→to order, which deadlocks when A→B and
     B→A run at the same time (Postgres 40P01 → HTTP 500). Fixed by locking in
     ascending id order (plus a retry on 40P01/40001 as a safety net).
  3. It suggested `r.Pattern` for the metrics label, which only exists from
     Go 1.23; the module targets Go 1.22, so the label comes from
     `ServeMux.Handler` instead.
- **What I did not delegate:** the lock-order reasoning, the error precedence,
  and the readiness vs liveness split — I can explain each line of those.

**Frontend (added later):** the `frontend/` React dashboard — including its
typed API client, explicit demo mode, design system and tests — was implemented
with AI assistance (OpenCode coding agent) and verified end-to-end against the
real Go backend and the test suites described above.

## Project information

- **Maintainer:** the repository owner,
  [Moh4mmadNSZ](https://github.com/Moh4mmadNSZ) (Moh4mmad Mahdi Nasirzadeh per
  git history).
- **Contributors:** <https://github.com/Moh4mmadNSZ/MiniBank/graphs/contributors>.
- **License:** none — there is no `LICENSE` file in the repository. No license
  is granted by default; contact the maintainer before reusing the code.
- **Repository:** <https://github.com/Moh4mmadNSZ/MiniBank>
- **Live demo (demo mode):** <https://moh4mmadNSZ.github.io/MiniBank/>
- **Design notes:** [DECISIONS.md](DECISIONS.md) ·
  **Frontend notes:** [frontend/README.md](frontend/README.md)
