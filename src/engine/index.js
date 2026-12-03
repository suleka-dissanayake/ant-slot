import { generate, fromBaskets, buildStates } from "./core.js";
import { simulate, makeCtx, DEFAULTS } from "./policies.js";
export { DEFAULTS };

export const PRESETS = {
  normal: { label: "Normal operations", desc: "Typical week-to-week demand drift plus a seasonal rise of 8% of SKUs (x10, days 15-30).", gen: { drift: true, spike: true } },
  stress: { label: "Stress / exception", desc: "Normal plus: +30% orders from day 15, 10% bad scans (5% dropped, 5% duplicated) in the log, and aisle 3 blocked from day 20 (+40 m per pick there).",
    gen: { drift: true, spike: true, noiseRate: 0.10, surge: { from: 15, mult: 1.3 }, blocked: { aisle: 2, from: 20 } } },
  bundle: { label: "New bundle (extra)", desc: "A new co-ordered bundle set appears on day 20; tests affinity learning.", gen: { drift: true, bundle: true } },
  steady: { label: "Steady state (control)", desc: "Stable demand; a good planner should not churn the layout.", gen: {} },
};
export const POLICIES = ["B0", "B1", "B2", "B2b", "B3", "ANT"];
export const ABLATIONS = ["ANT_nofc", "ANT_noaff", "ANT_ma"];
export const NAMES = { B0: "B0 random", B1: "B1 static ABC", B2: "B2 weekly full re-slot", B2b: "B2b weekly-budget greedy", B3: "B3 simulated annealing", ANT: "AntSlot", ANT_nofc: "AntSlot - no forecast", ANT_noaff: "AntSlot - no affinity", ANT_ma: "AntSlot - moving avg" };

const T975 = [0, 12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26];
export function ci(xs) {
  const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n; if (n < 2) return [m, 0];
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); return [m, (T975[n - 1] || 1.96) * sd / Math.sqrt(n)];
}

/** Run one experiment: preset (+ overrides) x seeds x policies. Returns plain JSON (stored in MongoDB). */
export async function runExperiment(cfg, { onProgress = () => {}, yieldFn, upload } = {}) {
  const t0 = Date.now(); const preset = PRESETS[cfg.preset] || PRESETS.normal;
  const p = { ...DEFAULTS, ...(cfg.params || {}) }; const seeds = Math.max(1, Math.min(cfg.seeds || 1, 10));
  const pols = cfg.policies || [...POLICIES, ...(cfg.ablations ? ABLATIONS : [])]; const raw = {}; pols.forEach((x) => (raw[x] = { mpl: [], moves: [], best20: [], dist: [] })); const extra = {};
  const total = seeds * pols.length; let done = 0;
  for (let seed = 0; seed < seeds; seed++) {
    const gen = { ...preset.gen, ...(cfg.gen || {}) }; const base = { seed: (cfg.seedBase || 0) + seed, days: cfg.days || 40, opd: cfg.opd || 1500, nsku: cfg.nsku || 4000, name: cfg.preset };
    const sc = upload ? fromBaskets(upload.orders, upload.nsku, { opd: cfg.opd, days: cfg.days, warm: 5 }) : generate({ ...base, ...gen });
    onProgress({ stage: "memory", seed, pct: Math.round((done / total) * 100) }); if (yieldFn) await yieldFn();
    const ps = buildStates(sc, "pher", p.rho), ms = buildStates(sc, "ma"); const ctx = makeCtx(sc.nsku, gen.blocked || null);
    for (const pol of pols) {
      const r = await simulate(sc, pol, ps, ms, ctx, base.seed, p, { record: seed === 0 && ["B1", "B2b", "ANT"].includes(pol), yieldFn });
      raw[pol].mpl.push(r.mPerLine); raw[pol].moves.push(r.moves); raw[pol].best20.push(r.best20); raw[pol].dist.push(r.dist);
      if (seed === 0 && ["B1", "B2b", "B3", "ANT"].includes(pol)) extra[pol] = { daily: r.daily, heat: r.heat, plans: r.plans };
      done++; onProgress({ stage: pol, seed, pct: Math.round((done / total) * 100) }); if (yieldFn) await yieldFn();
    }
  }
  const stats = {}, b1 = raw.B1.mpl, b2b = raw.B2b.mpl, d1 = raw.B1.dist;
  for (const pol of pols) {
    const r = raw[pol], net = {};
    for (const mins of [2, 3, 5]) {
      const saved = r.dist.map((d, i) => (d1[i] - d) / p.speed / 3600), lab = r.moves.map((m) => (m * mins) / 60);
      net[mins] = { savedH: ci(saved), labourH: ci(lab), netH: ci(saved.map((s, i) => s - lab[i])), sharePct: saved.every((s) => s > 0) ? ci(saved.map((s, i) => (lab[i] / s) * 100)) : null };
    }
    stats[pol] = { mpl: ci(r.mpl), moves: ci(r.moves), vsB1: ci(r.mpl.map((m, i) => (1 - m / b1[i]) * 100)), vsB2b: ci(r.mpl.map((m, i) => (1 - m / b2b[i]) * 100)),
      best20pp: ci(r.best20.map((b, i) => (b - raw.B1.best20[i]) * 100)), net };
  }
  return { config: { ...cfg, params: p, seeds }, stats, raw, extra, ms: Date.now() - t0 };
}

/** Parse an order-line CSV (order_id, sku[, qty]) -> baskets mapped to the 4,000 most frequent SKUs. */
export function parseCsv(text, maxLines = 400000) {
  const rows = text.split(/\r?\n/).filter(Boolean); if (rows.length < 2) throw new Error("CSV needs a header and rows");
  const head = rows[0].split(",").map((h) => h.trim().toLowerCase().replace(/[^a-z_]/g, ""));
  const oi = head.findIndex((h) => /^(order_?id|order|orderno)$/.test(h)), si = head.findIndex((h) => /^(sku|product_?id|product|item|item_?id)$/.test(h));
  if (oi < 0 || si < 0) throw new Error("Header must contain order_id and sku columns");
  const byOrder = new Map(), freq = new Map(); let lines = 0;
  for (let r = 1; r < rows.length && lines < maxLines; r++) {
    const c = rows[r].split(","); const o = c[oi]?.trim(), s = c[si]?.trim(); if (!o || !s) continue;
    if (!byOrder.has(o)) byOrder.set(o, new Set()); const set = byOrder.get(o); if (set.has(s)) continue; set.add(s); freq.set(s, (freq.get(s) || 0) + 1); lines++;
  }
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4000).map((e) => e[0]); const idx = new Map(top.map((s, i) => [s, i]));
  const orders = [...byOrder.values()].map((set) => [...set].filter((s) => idx.has(s)).map((s) => idx.get(s))).filter((b) => b.length);
  return { orders, nsku: top.length, skus: top, lines, nOrders: orders.length };
}

export function sampleCsv(nOrders = 6000, nsku = 800, seed = 1) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); const out = ["order_id,sku,qty"];
  for (let o = 0; o < nOrders; o++) {
    const cat = Math.floor(rnd() ** 2 * (nsku / 10)); const n = 2 + Math.floor(rnd() * 7);
    for (let k = 0; k < n; k++) { const sku = rnd() < 0.6 ? cat * 10 + Math.floor(rnd() * 10) : Math.floor(rnd() ** 2 * nsku); out.push(`O${o + 1},SKU${String(sku).padStart(4, "0")},${1 + Math.floor(rnd() * 3)}`); }
  }
  return out.join("\n");
}
