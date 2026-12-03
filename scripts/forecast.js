// Forecast back-test on SYNTHETIC weekly SKU demand (drift + 30% seasonal SKUs + Poisson noise). Not M5.
import { makeRng } from "../src/engine/core.js";
export function forecastExperiment(seed = 7) {
  const rng = makeRng(seed), N = 2000, W = 70, H = 4, P = 26;
  const perm = rng.shuffle(Array.from({ length: N }, (_, i) => i)); const base = new Float64Array(N); perm.forEach((s, r) => (base[s] = 42 * N / 10 / Math.pow(r + 1, 0.9) / 6));
  const seas = Array.from({ length: N }, () => rng() < 0.3), amp = seas.map((s) => (s ? 0.3 + 0.5 * rng() : 0)), ph = Array.from({ length: N }, () => 2 * Math.PI * rng());
  const z = new Float64Array(N), Y = Array.from({ length: N }, () => new Float64Array(W));
  for (let t = 0; t < W; t++) for (let i = 0; i < N; i++) { z[i] = 0.9 * z[i] + 0.15 * rng.normal(); Y[i][t] = rng.poisson(base[i] * Math.exp(z[i] + amp[i] * Math.sin(2 * Math.PI * t / P + ph[i]))); }
  const tot = Y.map((r) => r.slice(0, 52).reduce((a, b) => a + b, 0)); const sorted = [...tot].sort((a, b) => a - b), q50 = sorted[N >> 1], q80 = sorted[Math.floor(N * 0.8)];
  const cls = tot.map((v) => (v >= q80 ? "fast" : v >= q50 ? "medium" : "slow"));
  const methods = {
    naive: (y, t) => y[t], seasonal_naive: (y, t) => y[t + H - P],
    ses: (y, t) => { let l = y[0]; for (let u = 1; u <= t; u++) l = 0.3 * y[u] + 0.7 * l; return l; },
    damped_trend: (y, t) => { let l = y[0], b = 0; for (let u = 1; u <= t; u++) { const pl = l; l = 0.3 * y[u] + 0.7 * (l + 0.5 * b); b = 0.1 * (l - pl) + 0.9 * 0.5 * b; } return l + (0.5 + 0.25 + 0.125 + 0.0625) * b; },
  };
  const acc = {}; for (const m in methods) acc[m] = { fast: [0, 0], medium: [0, 0], slow: [0, 0] };
  for (let t = 54; t < W - H; t++) for (let i = 0; i < N; i++) { const a = Y[i][t + H]; for (const m in methods) { const f = Math.max(0, methods[m](Y[i], t)); const c = acc[m][cls[i]]; c[0] += Math.abs(a - f); c[1] += a; } }
  const out = {}; for (const m in acc) { out[m] = {}; for (const c in acc[m]) out[m][c] = +(100 * acc[m][c][0] / acc[m][c][1]).toFixed(1); } return out;
}
