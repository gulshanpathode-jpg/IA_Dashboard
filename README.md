# IA Dashboard

Analytics dashboard for an AI **property-inspection survey-processing** system,
built on a Neon Postgres database (`survey_results` table).

Next.js + React + Recharts. Light/dark themes, date-range filtering, and live
KPIs — all data access is server-side (the DB connection string is never exposed
to the browser).

![stack](https://img.shields.io/badge/Next.js-15-black) ![react](https://img.shields.io/badge/React-19-149eca) ![db](https://img.shields.io/badge/Neon-Postgres-00e599)

## Features

- **KPIs** — total runs, unique jobs, avg processing time, AI accuracy, total
  tokens, runs reviewed, rejected answers.
- **Charts** — runs/day, avg processing time/day, review decisions (donut),
  review activity by form section, token usage/day (input vs output).
- **Recent runs table** — searchable by job ID.
- **Date-range filter** — Today · Last 7 days · Last 30 days · All time · custom
  from/to range. Every KPI, chart, and the table update to the selected range.
- **Light / dark mode** — light is the default; a toggle in the top bar switches
  themes and the choice is remembered (no flash on reload).
- **Sidebar admin layout** — sticky top bar, scrollspy nav, responsive drawer on
  mobile.

## Tech

- **Next.js 15** (App Router) + **React 19**
- **Recharts** for charts
- **pg** for Postgres — all DB access is server-side (`app/api/metrics`), so the
  connection string never reaches the client.

## Setup

```bash
npm install
```

Create a `.env` file (copy from `.env.example`) with your Neon connection string:

```
DATABASE_URL=postgresql://user:password@host/neondb?sslmode=require
```

> A **read-only** database role is recommended — the dashboard only runs
> `SELECT` queries.

## Run

```bash
npm run dev      # http://localhost:3000
```

Production build:

```bash
npm run build && npm run start
```

> ⚠️ Don't run `npm run build` while `npm run dev` is running — they share the
> `.next` directory and the dev server will start returning 500s. Stop dev first,
> or build in a separate checkout.

## Data flow

```
Browser ──▶ /api/metrics?from&to (server) ──▶ Neon Postgres
                 │
                 └── runs all aggregation SQL, returns JSON
```

`app/page.js` fetches `/api/metrics` (with the selected date range) and renders
the charts. All SQL lives in `app/api/metrics/route.js`.

## Project structure

```
IA/
├── app/
│   ├── api/metrics/route.js       # all SQL aggregation → JSON (date-filtered)
│   ├── components/
│   │   ├── ui.js                  # KPI cards, tooltip, legend, table
│   │   ├── icons.js               # inline SVG icon set
│   │   ├── Sidebar.js             # sidebar nav + scrollspy
│   │   └── DateRangePicker.js     # date-range control
│   ├── page.js                    # dashboard UI, charts, theme + range state
│   ├── layout.js                  # root layout + no-flash theme script
│   └── globals.css                # design system (light default + dark)
├── lib/db.mjs                     # Postgres connection pool
├── .env                           # DATABASE_URL (git-ignored)
└── .env.example
```

## Database

One table, `survey_results` — each row is one AI processing run on a property
inspection job. Key columns: `job_id`, `input_headers`/`output_headers` (jsonb
form data), `processing_time`, `total_input_tokens`/`total_output_tokens`,
`feedback` (jsonb array of human review decisions), `created_at`/`tested_at`
(IST). See the `feedback` array's `decision` values — `matched` / `accept` /
`reject` — which drive the AI-accuracy metric.
