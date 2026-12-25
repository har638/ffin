# FreelanceFin

**AI-Powered Financial Management Platform for Freelancers** — a full-stack web application for
freelancers working across Fiverr, Upwork and direct clients. Manage client requests, projects,
invoices, payments and finances in one place, with AI-assigned insights from your own data.

> Final Year Project · FCIT, University of the Punjab, Jhelum campus
> Built to the spec of `D1_FreelanceFin_FYDP_SRS.pdf` (17 functional requirements) and
> `D2_FreelanceFin_FYDP_SDS.pdf` (architecture, API and data design).

---

## Quick start

```bash
# 1. install dependencies (first time)
npm --prefix server install
npm --prefix client install

# 2. seed demo data (optional, also happens automatically on first run)
npm run seed

# 3. run the app — two terminals
npm run dev:api     # Express API on http://localhost:4010
npm run dev:web     # React app on http://localhost:5200 (proxies /api to 4010)
```

Open **http://localhost:5200**

| | |
|---|---|
| **Demo login** | `demo@freelancefin.app` / `demo12345` (or click *“Explore with the demo account”*) |
| **Demo request link** | http://localhost:5200/request/ayesha-khan-x7f2a9 |

## Frontend-only prototype (no backend required)

For a static demo, build with `VITE_PROTOTYPE_MODE=true`. The prototype uses the same 13 React
pages with browser-local demo data, hash-based routes, and generated invoice PDFs. It does not
call Express or MongoDB, and changes are stored only in the current browser.

```bash
npm --prefix client install
VITE_PROTOTYPE_MODE=true npm --prefix client run build
npm --prefix client run preview
```

The demo login is the same: `demo@freelancefin.app` / `demo12345`. Use **Settings → Reset demo
data** to restore the original records. The normal build and tests continue to use the real API.

GitHub Pages deployment is automated by `.github/workflows/pages.yml`; see `DEPLOYMENT.md` for
the one-time repository setting required before the workflow can publish.

---

## Features (SRS traceability)

| FR | Feature | Where |
|----|---------|-------|
| FR-1, FR-2 | Register / login (bcrypt, JWT, 24 h session, lock after 5 failed attempts) | `/signup`, `/login` |
| FR-3 | Profile, display currency, payment details, public request link | `/settings` |
| FR-4 | Public client request form — no login, 5 fields, rate-limited | `/request/:slug` |
| FR-5 | Pending requests list + badge on the sidebar | `/requests` |
| FR-6 | Accept → **one transaction** creates Client + Project automatically | `/requests` |
| FR-7 | Reject → status only, no records created | `/requests` |
| FR-8 | Clients with their projects, search, client detail with earnings | `/clients`, `/clients/:id` |
| FR-9 | Project status Pending / In Progress / Completed; invoice action only on Completed | `/projects` |
| FR-10 | PDF invoice (PDFKit) + email (Nodemailer, 3 retries, email status, resend) | `/projects` → `/invoices` |
| FR-11 | Mark invoice paid → automatically records the income transaction | `/invoices` |
| FR-12, FR-13 | Income/expense transactions; income requires client + project; month/type filters | `/transactions` |
| FR-14 | Dashboard: totals, 6-month trend, client-wise & platform-wise charts, pending payments | `/dashboard` |
| FR-15 | AI monthly report (regenerate, cached per month) | `/insights` |
| FR-16 | AI chatbot that answers only from your own records | `/insights` |
| FR-17 | Strict data isolation — userId taken **only from the JWT**, enforced inside every service | all endpoints |

Non-functional highlights: rate limiting on auth and the public form (NFR-S5/S6), central error
handler with plain-language messages (NFR-U6), status shown as text tags not colour alone and
layouts down to 360 px (NFR-U5), charts with labels/titles/legends.

---

## Architecture

```
client/                     server/
├─ Vite + React 18          ├─ Express (middleware: rateLimiter → auth → validate → errorHandler)
├─ Tailwind CSS v4          ├─ controllers  → thin HTTP layer
├─ Recharts                 ├─ services    → business rules + userId filter (FR-17)
├─ axios (JWT interceptor)  ├─ models      → dual backend (see below)
└─ 13 pages                 ├─ helpers     → pdfService, emailService, AI providers, format
                            └─ db          → MongoDB (Mongoose) or in-memory store
```

### Two-mode data layer

| Mode | When | Notes |
|------|------|-------|
| **MongoDB** | `MONGODB_URI` is set | The SDS design: Mongoose schemas, indexes, multi-document transaction on request accept (D5), aggregation pipelines for analytics (D10). Use a **replica set** (Atlas is one by default). |
| **In-memory** *(default)* | no `MONGODB_URI` | Built-in Mongo-compatible store (same query/aggregation semantics via `mingo`), persisted to `server/data/db.json` so data survives restarts. Perfect for demos and offline development. |

Services never know which backend is active — both expose the same model API.

### AI providers (SDS decision D6)

`AI_PROVIDER=auto|openai|gemini|local`

- **auto** (default): OpenAI if `OPENAI_API_KEY` is set, else Gemini if `GEMINI_API_KEY` is set,
  else the **built-in offline analyzer** (rule-based, honest — it answers strictly from your data
  and says so when the data does not contain the answer).
- Prompts contain only the logged-in user's aggregates (NFR-S7).

### Email

`SMTP_HOST/USER/PASS` set → real delivery via Nodemailer (3 retries, `emailStatus` tracked).
Not set → **dev mode**: each invoice email (with PDF) is written to `server/data/outbox/` so the
full flow is demo-able offline. Invoice PDFs are always downloadable from the Invoices page.

---

## Configuration

Copy `server/.env.example` to `server/.env` and adjust. Everything has a safe dev default.

| Variable | Purpose |
|----------|---------|
| `PORT` | API port (default 4010) |
| `MONGODB_URI` | MongoDB connection string (empty = in-memory store) |
| `DATA_FILE` | JSON persistence path for the in-memory store |
| `JWT_SECRET` | **Change in production** |
| `CLIENT_URL` | Frontend origin for CORS (default http://localhost:5200) |
| `SERVE_CLIENT` | Set to `true` in production to serve `client/dist` from Express (see `DEPLOYMENT.md`) |
| `SMTP_*` | Outgoing invoice email (Gmail app password works) |
| `AI_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY` | AI insights & chatbot |
| `SEED_IF_EMPTY` | Auto-seed demo data when the DB is empty (default on) |

---

## Tests

```bash
npm test                     # both suites
npm --prefix server test     # 42-check end-to-end API suite (spawns its own server + temp DB):
                             #   auth, lockout, request accept/reject, invoices+PDF,
                             #   transactions, dashboard, AI, cross-user isolation (FR-17)
npm --prefix client test     # renders all 13 pages against the live API, exercises the
                             #   browser-only prototype API, and renders all prototype pages
npm --prefix client run test:prototype  # prototype pages only; no API required
```

The same command runs in GitHub Actions through `.github/workflows/ci.yml` on pushes to `main`
and this project branch, on pull requests, and through manual workflow dispatch.

## Advisor briefing

The advisor-focused PDF is **[docs/FreelanceFin_Advisor_Brief.pdf](docs/FreelanceFin_Advisor_Brief.pdf)**.
It separates implemented features from unproven business claims and includes a meeting script,
validation plan, revenue hypotheses, and a 14-day action plan.

```bash
npm --prefix server run advisor-pdf   # regenerate the PDF from server/scripts/advisor-pdf.mjs
```

---

## Free hosting & production deployment

The simplest complete setup is **Render + MongoDB Atlas**. The included `render.yaml` builds the
client, starts the API, and serves the React app and API from one public URL. Atlas provides
persistent data; the local JSON store is only for development and demos.

```bash
npm run build                # produces client/dist
# For a local production-mode check:
SERVE_CLIENT=true NODE_ENV=production npm --prefix server start
```

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the exact Render Blueprint steps, environment
variables, verification checklist, and free-tier limitations. GitHub Pages alone is not enough:
it can host static files, but it cannot keep this Express API running.

---

## Repository layout

```
├─ server/                 Express API
│  ├─ src/
│  │  ├─ app.js            routes + middleware pipeline
│  │  ├─ index.js          bootstrap
│  │  ├─ config.js         env config
│  │  ├─ db/               dual-mode store, transactions
│  │  ├─ models/           mongoose + in-memory models, backend switch
│  │  ├─ middleware/       auth (JWT), rate limits, validation, error handler
│  │  ├─ controllers/      HTTP layer
│  │  ├─ services/         business logic (FR coverage lives here)
│  │  ├─ helpers/          PDF, email, AI providers, formatting, slug
│  │  └─ seed.js           demo data
│  ├─ scripts/seed.mjs     npm run seed
│  └─ scripts/smoke.mjs    npm test (API suite)
├─ client/                 React app
│  ├─ src/pages/           13 screens (landing → settings)
│  ├─ src/components/      app shell (sidebar/topbar/badge)
│  ├─ src/ui.jsx           buttons, modals, tags, fields, icons
│  └─ scripts/ui-smoke.mjs npm test (page render suite)
├─ docs/                   advisor briefing PDF
├─ .github/workflows/      GitHub Actions CI
├─ render.yaml             free single-service deployment blueprint
├─ DEPLOYMENT.md           hosting steps and limitations
└─ package.json            root convenience scripts
```

---

## Design decisions & refinements over the SDS

- **Money** is stored as integer cents in a single record (D9); a *display currency*
  (USD/PKR/EUR/GBP/AED) was added per the FYP summary — formatting only, one helper (A7).
- **`category`** was added to transactions (FYP summary) to power expense insights.
- Extra endpoints beyond Table 7 are supersets of the SRS: client/project CRUD,
  transaction delete, invoice PDF download, profile update, `/api/health`.
- Accept-request compensation: MongoDB transactions when available (D5), explicit
  compensation otherwise, so accept is all-or-nothing (NFR-R3) on both backends.
