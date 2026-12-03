// Reproduces every number in the report: tuning -> scenarios -> ablations -> budget sensitivity -> forecast. Output: src/data/benchmark.json
import fs from "node:fs";
import { runExperiment, ci } from "../src/engine/index.js";
import { forecastExperiment } from "./forecast.js";
const SEEDS = +process.env.SEEDS || 5, log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const quick = ["B1", "B2b", "ANT"];
// 1) tune rho, lambda on separate seeds (100,101) in Normal + Bundle; test seeds 0..4 are never used for tuning
const tuning = {};
for (const rho of [0.05, 0.1, 0.2]) for (const lam of [0.25, 0.5, 1.0]) {
  const v = [];
  for (const preset of ["normal", "bundle"]) { const r = await runExperiment({ preset, seeds: 2, seedBase: 100, policies: quick, params: { rho, lam } }); v.push(r.stats.ANT.vsB1[0]); }
  tuning[`rho=${rho},lam=${lam}`] = +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2); log("tune", rho, lam, tuning[`rho=${rho},lam=${lam}`]);
}
const best = Object.entries(tuning).sort((a, b) => b[1] - a[1])[0][0]; const rho = +best.split(",")[0].split("=")[1], lam = +best.split(",")[1].split("=")[1]; log("best", best);
// 2) scenarios x seeds x policies (+ ablations)
const scenarios = {};
for (const preset of ["normal", "stress", "bundle", "steady"]) {
  const r = await runExperiment({ preset, seeds: SEEDS, ablations: true, params: { rho, lam } }, {}); const pair = (a, b) => ci(r.raw[a].mpl.map((x, i) => (1 - x / r.raw[b].mpl[i]) * 100));
  r.paired = { ANT_vs_B3: pair("ANT", "B3"), ANT_vs_ma: pair("ANT", "ANT_ma"), ANT_vs_noaff: pair("ANT", "ANT_noaff"), ANT_vs_nofc: pair("ANT", "ANT_nofc") };
  scenarios[preset] = r; log("scenario", preset, "ANT vs B1", r.stats.ANT.vsB1[0].toFixed(2), "ms", r.ms);
}
// 3) move-budget sensitivity (3 seeds)
const sens = {};
for (const preset of ["normal", "stress"]) for (const budget of [10, 20, 40, 80]) {
  const r = await runExperiment({ preset, seeds: 3, policies: quick, params: { rho, lam, budget } }); const n = r.stats.ANT.net[3];
  sens[`${preset}|${budget}`] = { cutPct: r.stats.ANT.vsB1[0], moves: r.stats.ANT.moves[0], savedH: n.savedH[0], labourH: n.labourH[0], netH: n.netH[0] }; log("sens", preset, budget);
}
const out = { generated: new Date().toISOString(), engine: "antslot-engine-js 1.0", seeds: SEEDS, rho, lam, tuning, scenarios, sens, forecast: forecastExperiment() };
fs.writeFileSync(new URL("../src/data/benchmark.json", import.meta.url), JSON.stringify(out)); log("done", Math.round(JSON.stringify(out).length / 1024), "KB");
