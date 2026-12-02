# AntSlot — Round 2 prototype (Team SoloPower, NEXUS 2026 Ideathon)

**Prototype link (dashboard, view only, no login):** PASTE_YOUR_DASHBOARD_LINK_HERE
Login details: none required.

## What it is
A runnable warehouse-slotting simulator plus the AntSlot engine (pheromone memory + ant-colony relocation planner),
five baselines/ablations, and a static HTML dashboard of the results. All demand data are **synthetic** (see report, Section 6).

## Run it
```
npm install
npm run dev

```
Fixed seeds: every table in the report is reproduced by these scripts. Needs about 4 GB RAM, one CPU core is enough.

## Files
core.py (layout, S-shape routing, generator, pheromone memory) · policies.py (B0–B3, AntSlot, ablations) ·
run_demo.py · experiments.py · tune.py · sens.py · forecast_exp.py · make_dashboard.py/dashboard_template.html ·
data_instacart.py (optional real-data loader, format-tested only) · results.json / forecast.json / sens.json / tuning.json

## Headline (honest) result
AntSlot cuts travel per order line by 2.7–6.1% vs static ABC (target was 15%) and 1.6–2.8% vs budgeted greedy; net labour positive
in all four scenarios at 3 min/move; most of the gain comes from the co-order (affinity) trail. See the technical report.
