# AntSlot — Round 2 prototype (Team SoloPower, NEXUS 2026 Ideathon)

**Hosted prototype link (opens in a browser, nothing to install):** https://claude.ai/artifact/LwRaHhg9889snmYEpuYjyr
*(the owner must set sharing to "anyone with the link" before submission)*

**Login details (demo accounts, password `demo1234`)**
| Role | Email | Can do |
|---|---|---|
| Planner | planner@antslot.demo | upload order logs, run simulations |
| Supervisor | supervisor@antslot.demo | approve / reject proposed moves |
The login page also has one-click buttons.

## What it is
A JS/JSX web app around a working simulation engine. Workflow: **input** (scenario preset or uploaded order CSV + parameters) →
**processing** (replay every order with S-shape routing under 6 slotting policies; pheromone memory + ant-colony planner proposes daily moves) →
**output** (KPIs vs baselines, daily curves, pick heat map, move list the supervisor approves). All demand data are **synthetic** and labelled; results are simulator outputs, not real-warehouse savings.

Two builds of the same code:
1. **Hosted demo** (link above): the engine runs in your browser; data is kept in browser storage (mirrors the MongoDB collections).
2. **Full stack**: React front end + Express API + **MongoDB** (collections `users, runs, moves, uploads, benchmarks`); simulations run in worker threads.

## Run the full stack
Requires Node 20+ and MongoDB (local or Atlas).
```
npm install
cp .env.example .env            # set MONGODB_URI (default mongodb://127.0.0.1:27017/antslot)
npm run seed                    # demo users + the benchmark results
npm run server                  # API on :3001  (loads .env values from your shell, e.g. export $(cat .env | xargs))
npm run dev                     # front end on :5173, proxies /api to :3001
npm run build && npm run server # or serve the built app from Express on :3001
npm run build:static            # rebuilds the single-file hosted demo in dist-static/
```
## Reproduce the report's numbers / tests
```
npm run benchmark   # tuning, Normal + Stress (+ bundle, steady), ablations, budget sensitivity, forecast -> src/data/benchmark.json (~5 min)
npm test            # engine + API workflow tests (uses an in-memory MongoDB stand-in, mongo-mock)
```
Note: the build sandbox had no real MongoDB, so the API was tested with mongo-mock; please run `npm run seed` against a real MongoDB before demoing the full-stack mode.

## Layout
`src/engine/` core.js (layout, routing, generator, pheromone memory), policies.js (baselines, annealing, AntSlot ACO), index.js (runner, presets, CSV parser) ·
`src/screens/`, `src/components/`, `src/services/` (http and local adapters) · `server/` (Express, MongoDB, worker, seed, auth) · `scripts/` (benchmark, forecast, test).

## Headline result (honest)
Normal: AntSlot -3.6% travel per order line vs static ABC; Stress (+30% orders, bad scans, blocked aisle): -5.3%. Round 1 targets (15%, 5% vs greedy) were not met; net labour is positive at 3 min/move in both. See the technical report.
