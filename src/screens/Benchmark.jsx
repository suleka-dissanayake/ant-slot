import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { NAMES } from "../engine/index.js";
import { Card, Table, pm, f1, SimBanner } from "../components/Ui.jsx";
import { Bars, LineChart } from "../components/Charts.jsx";
const POL = ["B0", "B1", "B2", "B2b", "B3", "ANT", "ANT_nofc", "ANT_noaff", "ANT_ma"];
export default function Benchmark() {
  const [b, setB] = useState(null); const [err, setErr] = useState("");
  useEffect(() => { api.benchmark().then(setB).catch((e) => setErr(e.message)); }, []);
  if (err) return <Card><span className="text-bad text-sm">{err}</span></Card>; if (!b) return <p className="text-sm text-mute">Loading…</p>;
  const N = b.scenarios.normal, S = b.scenarios.stress, A = (s) => s.stats.ANT;
  const rec = (s, title, input) => (<Card key={title} title={title} sub={`Seeds ${b.seeds}, paired against B1 on identical order streams. ρ=${b.rho}, λ=${b.lam} tuned on separate seeds 100-101.`}>
    <Table head={["Item", "Detail"]} rows={[["Input", input], ["Baseline", "B1 static ABC (set from week 0) and B2b weekly-budget greedy re-slotting, same orders, same 40-move budget"],
      ["Result", `AntSlot: ${pm(A(s).vsB1)}% less travel per order line vs B1; ${pm(A(s).vsB2b)}% vs B2b; ${f1(A(s).moves[0], 0)} moves; net ${pm(A(s).net["3"].netH, 0)} picker-hours`], ["Metric", "Mean metres per order line (S-shape routing, 1 m/s); net hours = travel hours saved minus 3 min/move labour. 95% t-intervals, 5 seeds. Simulator outputs only."]]} />
    <div className="mt-3"><Bars rows={["B2b", "B3", "ANT"].map((p) => ({ label: NAMES[p], v: s.stats[p].vsB1[0], e: s.stats[p].vsB1[1], color: p === "ANT" ? "#b4531a" : "#3b82a0" }))} max={16} /><p className="text-xs text-mute mt-1">Travel cut vs static ABC. The Round 1 target was 15%.</p></div></Card>);
  const row = (p) => [NAMES[p], ...["normal", "stress"].flatMap((k) => [f1(b.scenarios[k].stats[p].vsB1[0]), f1(b.scenarios[k].stats[p].moves[0], 0), f1(b.scenarios[k].stats[p].net["3"].netH[0], 0)])];
  return (<><h1 className="text-xl font-semibold">Test results: Normal vs Stress</h1><SimBanner />
    {rec(N, "Scenario 1: Normal conditions", "Synthetic orders, 4,000 SKUs, 6,000 locations, 1,500 orders/day x 40 days, weekly demand drift, 8% of SKUs rise x10 on days 15-30 then revert; clean scans")}
    {rec(S, "Scenario 2: Stress / exception", "Normal plus +30% orders from day 15, 10% bad scans in the log (5% dropped, 5% duplicated) and aisle 3 blocked from day 20 (+40 m per pick there; planners know and evacuate it)")}
    <Card title="All policies, both scenarios (cut vs B1 %, moves per run, net picker-hours @3 min)"><Table head={["Policy", "Normal %", "moves", "net h", "Stress %", "moves", "net h"]} rows={POL.map(row)} hl={5} />
      <p className="text-xs text-mute mt-2">B2 re-slots every SKU weekly (about 32,000 moves) and therefore loses far more labour than it saves.</p></Card>
    <Card title="Does the nature-inspired part matter? (paired differences, percentage points, 95% CI)"><Table head={["Comparison", "Normal", "Stress", "Bundle (extra)", "Steady (extra)"]} rows={[["AntSlot minus annealing (B3)", "ANT_vs_B3"], ["AntSlot minus moving average", "ANT_vs_ma"], ["AntSlot minus no affinity", "ANT_vs_noaff"], ["AntSlot minus no forecast", "ANT_vs_nofc"]].map(([l, k]) => [l, ...["normal", "stress", "bundle", "steady"].map((s) => pm(b.scenarios[s].paired[k]))])} />
      <p className="text-xs text-mute mt-2">Positive = AntSlot better. An exponential moving average is mathematically the same as the pheromone update up to a constant, so the meaningful ablation is evaporation versus a hard 7-day window.</p></Card>
    <Card title="Move-budget sensitivity (3 seeds)"><Table head={["Scenario | moves/day", "Travel cut %", "Moves", "Saved h", "Labour h", "Net h"]} rows={Object.entries(b.sens).map(([k, v]) => [k.replace("|", " | "), f1(v.cutPct), f1(v.moves, 0), f1(v.savedH, 0), f1(v.labourH, 0), f1(v.netH, 0)])} /></Card>
    <Card title="Forecast back-test (synthetic weekly data, 4-week horizon, WAPE %)"><Table head={["Method", "fast", "medium", "slow"]} rows={Object.entries(b.forecast).map(([m, v]) => [m, v.fast, v.medium, v.slow])} />
      <p className="text-xs text-mute mt-2">Synthetic data with built-in drift and seasonality; not the M5 dataset. Inside the planner the forecast made no measurable difference.</p></Card>
    <Card title="Daily travel per line, Stress scenario (seed 0)"><LineChart series={[{ name: "B1 static ABC", color: "#6b7785", data: S.extra.B1.daily }, { name: "B2b greedy", color: "#3b82a0", data: S.extra.B2b.daily }, { name: "AntSlot", color: "#b4531a", data: S.extra.ANT.daily }]} /><p className="text-xs text-mute">Surge from day 15, blocked aisle from day 20.</p></Card>
    <p className="text-xs text-mute">Generated {b.generated?.slice(0, 19)} by <code>npm run benchmark</code> with {b.engine}. Reproduce with the same command.</p></>);
}
