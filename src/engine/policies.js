// Slotting policies. loc[sku] -> location; occ[location] -> sku or -1.
// Greedy, SA and AntSlot share one candidate generator, objective and payback filter, so differences come from the search method only.
import { NLOC, SLOTS, LA, LD, BEST20, locDist, makeRng, routeDistance, distArray, sortLocs } from "./core.js";

export const DEFAULTS = { rho: 0.05, lam: 1.0, wfc: 0.5, budget: 40, H: 14, moveMin: 3, speed: 1.0 };

export function makeCtx(nsku, blocked) {
  const dd0 = distArray(-1), ddB = blocked ? distArray(blocked.aisle) : dd0;
  return { nsku, dd0, ddB, sl0: sortLocs(dd0), slB: blocked ? sortLocs(ddB) : null, blocked };
}
const view = (ctx, day) => (ctx.blocked && day >= ctx.blocked.from ? { dd: ctx.ddB, sl: ctx.slB } : { dd: ctx.dd0, sl: ctx.sl0 });
const sortedBy = (arr, key) => Array.from(arr.keys()).sort((a, b) => key(a) - key(b) || a - b);

export function initialLayout(f, n, sl, rng, random) {
  const order = sortedBy(f, (i) => -f[i]); const loc = new Int32Array(n), occ = new Int32Array(NLOC).fill(-1);
  let locs = Array.from(sl.slice(0, n)); if (random) locs = rng.shuffle(Array.from({ length: NLOC }, (_, i) => i)).slice(0, n);
  order.forEach((s, r) => { loc[s] = locs[r]; occ[locs[r]] = s; });
  return { loc, occ };
}

export function objective(loc, f, E, lam, dd) {
  let v = 0; for (let i = 0; i < f.length; i++) v += f[i] * dd[loc[i]];
  let a = 0; const { nb, w, K } = E; for (let i = 0; i < f.length; i++) for (let k = 0; k < K; k++) { const wk = w[i * K + k]; if (wk) a += wk * locDist(loc[i], loc[nb[i * K + k]]); }
  return v + lam * a;
}

export function applyPlan(loc, occ, plan) {
  loc = Int32Array.from(loc); occ = Int32Array.from(occ); let moves = 0;
  for (const [i, L] of plan) { const k = occ[L], li = loc[i]; if (k >= 0) { loc[k] = li; occ[li] = k; moves += 2; } else { occ[li] = -1; moves += 1; } loc[i] = L; occ[L] = i; }
  return { loc, occ, moves };
}

function candidates(S, loc, occ, f, E, lam, rng, M = 250, affT = true) {
  const n = S.nsku, { dd, sl } = S.view, { nb, w, K } = E, H = S.p.H, moveM = S.p.moveMin * 60 * S.p.speed;
  const order = sortedBy(f, (i) => -f[i]); const rank = new Int32Array(n); order.forEach((s, r) => { rank[s] = r; });
  const pot = new Float64Array(n), aff = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    pot[i] = f[i] * (dd[loc[i]] - dd[sl[Math.min(rank[i], NLOC - 1)]]);
    if (lam > 0) { let a = 0; for (let k = 0; k < K; k++) a += w[i * K + k] * locDist(loc[i], loc[nb[i * K + k]]); aff[i] = a; }
  }
  const pool = new Set(sortedBy(pot, (i) => -pot[i]).slice(0, M)); if (lam > 0 && affT) sortedBy(aff, (i) => -aff[i]).slice(0, M >> 1).forEach((i) => pool.add(i));
  const out = { ci: [], L: [], k: [], cost: [], eta: [] };
  for (const i of pool) {
    const tg = []; const r0 = rank[i];
    tg.push(sl[Math.min(r0, NLOC - 1)]); for (let t = 1; t < 4; t++) tg.push(sl[Math.max(0, Math.min(NLOC - 1, r0 + rng.range(-40, 40)))]);
    if (lam > 0 && affT) {
      const ks = Array.from({ length: K }, (_, q) => q).sort((a, b) => w[i * K + b] - w[i * K + a]).slice(0, 4);
      for (const q of ks) if (w[i * K + q] > 0) { const pl = loc[nb[i * K + q]]; tg.push(Math.floor(pl / SLOTS) * SLOTS + Math.max(0, Math.min(SLOTS - 1, (pl % SLOTS) + rng.range(-18, 18)))); }
    }
    const li = loc[i];
    for (const L of tg) {
      if (L === li) continue; const k = occ[L], has = k >= 0;
      let gain = f[i] * (dd[li] - dd[L]) + (has ? f[k] * (dd[L] - dd[li]) : 0);
      if (lam > 0) {
        let b = 0, a = 0, bk = 0, ak = 0;
        for (let q = 0; q < K; q++) { const wi = w[i * K + q]; if (wi) { const lj = loc[nb[i * K + q]]; b += wi * locDist(li, lj); a += wi * locDist(L, lj); } }
        if (has) for (let q = 0; q < K; q++) { const wk = w[k * K + q]; if (wk) { const lj = loc[nb[k * K + q]]; bk += wk * locDist(L, lj); ak += wk * locDist(li, lj); } }
        gain += lam * (b - a + bk - ak);
      }
      const cost = has ? 2 : 1, eta = (gain * H - moveM * cost) / cost;
      if (eta > 0) { out.ci.push(i); out.L.push(L); out.k.push(k); out.cost.push(cost); out.eta.push(eta); }
    }
  }
  return out;
}

const valid = (it, us, ul, loc, occ) => { const k = occ[it[1]]; return !(us.has(it[0]) || ul.has(it[1]) || ul.has(loc[it[0]]) || (k >= 0 && us.has(k))); };
const mark = (it, us, ul, loc, occ) => { const k = occ[it[1]]; us.add(it[0]); ul.add(it[1]); ul.add(loc[it[0]]); if (k >= 0) us.add(k); };
function planScore(S, loc, occ, plan, f, E, lam, J0) { const r = applyPlan(loc, occ, plan); return S.p.H * (J0 - objective(r.loc, f, E, lam, S.view.dd)) - S.p.moveMin * 60 * S.p.speed * r.moves; }

function planAnt(S, loc, occ, f, E, lam, budget, rng, trail, ants = 10, iters = 4, alpha = 1, beta = 2, rhoS = 0.3) {
  const c = candidates(S, loc, occ, f, E, lam, rng); const m = c.ci.length; if (!m) return { plan: [], score: 0 };
  const J0 = objective(loc, f, E, lam, S.view.dd); const emax = Math.max(...c.eta);
  let best = [], bestSc = 0;
  for (let it = 0; it < iters; it++) {
    const wts = c.ci.map((s, x) => Math.pow(trail[s], alpha) * Math.pow(c.eta[x] / emax, beta) + 1e-12);
    let itBest = [], itSc = -1e18;
    for (let a = 0; a < ants; a++) {
      const keys = wts.map((w) => -Math.log(1 - rng()) / w); const order = sortedBy(keys, (x) => keys[x]);
      const plan = [], us = new Set(), ul = new Set(); let mv = 0;
      for (const x of order) {
        if (mv + c.cost[x] > budget) continue; const item = [c.ci[x], c.L[x]];
        if (valid(item, us, ul, loc, occ)) { mark(item, us, ul, loc, occ); plan.push(item); mv += c.cost[x]; if (mv >= budget) break; }
      }
      const sc = planScore(S, loc, occ, plan, f, E, lam, J0); if (sc > itSc) { itSc = sc; itBest = plan; }
    }
    for (let i = 0; i < trail.length; i++) trail[i] *= 1 - rhoS;                       // evaporation of the search trail
    if (itSc > bestSc) { bestSc = itSc; best = itBest; }
    for (const [i] of itBest) trail[i] += 0.5 * Math.max(itSc, 0) / Math.max(bestSc, 1e-9);   // best-plan reinforcement
    for (let i = 0; i < trail.length; i++) trail[i] = Math.min(1, Math.max(0.05, trail[i]));  // MAX-MIN bounds
  }
  return { plan: best, score: bestSc };
}

function planSA(S, loc, occ, f, E, lam, budget, rng, iters = 300) {
  const c = candidates(S, loc, occ, f, E, lam, rng); const m = c.ci.length; if (!m) return { plan: [], score: 0 };
  const J0 = objective(loc, f, E, lam, S.view.dd); const items = (sel) => sel.map((x) => [c.ci[x], c.L[x]]);
  const feasible = (sel) => { const us = new Set(), ul = new Set(); let mv = 0; for (const x of sel) { const it = [c.ci[x], c.L[x]]; if (!valid(it, us, ul, loc, occ)) return false; mark(it, us, ul, loc, occ); mv += c.cost[x]; } return mv <= budget; };
  let sel = [], cur = 0, best = [], bestSc = 0; const T0 = Math.max(Math.max(...c.eta) * 3, 1);
  for (let n = 0; n < iters; n++) {
    const T = T0 * (1 - n / iters) + 1e-9; const cand = [...sel]; const r = rng();
    if (r < 0.25 && cand.length) cand.splice(rng.int(cand.length), 1); else if (r < 0.5 && cand.length) cand[rng.int(cand.length)] = rng.int(m); else cand.push(rng.int(m));
    if (new Set(cand).size !== cand.length || !feasible(cand)) continue;
    const sc = planScore(S, loc, occ, items(cand), f, E, lam, J0);
    if (sc > cur || rng() < Math.exp((sc - cur) / T)) { sel = cand; cur = sc; } if (cur > bestSc) { bestSc = cur; best = [...sel]; }
  }
  return { plan: items(best), score: bestSc };
}

function planGreedy(S, loc, occ, f, budget, rng) {
  const n = S.nsku; const c = candidates(S, loc, occ, f, { nb: new Int32Array(n), w: new Float64Array(n), K: 1 }, 0, rng, n, false);
  const bestBy = new Map(); c.ci.forEach((i, x) => { if (!bestBy.has(i) || c.eta[x] > c.eta[bestBy.get(i)]) bestBy.set(i, x); });
  const plan = [], us = new Set(), ul = new Set(); let mv = 0;
  for (const x of [...bestBy.values()].sort((a, b) => c.eta[b] - c.eta[a])) {
    if (mv + c.cost[x] > budget) continue; const it = [c.ci[x], c.L[x]];
    if (valid(it, us, ul, loc, occ)) { mark(it, us, ul, loc, occ); plan.push(it); mv += c.cost[x]; }
  }
  return { plan, score: 0 };
}

/** Policies: B0 random, B1 static ABC, B2 weekly full re-slot, B2b weekly-budget greedy, B3 annealing, ANT (+ _nofc, _noaff, _ma ablations). */
export async function simulate(sc, policy, states, maStates, ctx, seed, params = {}, opts = {}) {
  const p = { ...DEFAULTS, ...params }, n = sc.nsku, rng = makeRng(10000 + seed), warm = sc.warm;
  const S = { nsku: n, p, view: view(ctx, -1) };
  let { loc, occ } = initialLayout(maStates[warm - 1].vel, n, ctx.sl0, rng, policy === "B0");
  const trail = new Float64Array(n).fill(1); let totD = 0, totL = 0, totB = 0, moves = 0; const daily = [], rec = { heat: null, plans: {} };
  const heatDay = Math.min(28, sc.days.length - 1), planDays = [...new Set([1, Math.floor(sc.days.length * 0.4), Math.floor(sc.days.length * 0.55)])].filter((d) => d < sc.days.length - 1);
  for (let d = 0; d < sc.days.length; d++) {
    const day = sc.days[d], blk = ctx.blocked && d >= ctx.blocked.from ? ctx.blocked.aisle : -1;
    const dist = routeDistance(day.ordStart, day.sku, loc, day.nOrders, blk); totD += dist; totL += day.nLines; daily.push(dist / day.nLines);
    let b = 0; for (let i = 0; i < day.nLines; i++) b += BEST20[loc[day.sku[i]]]; totB += b;
    if (opts.record && d === heatDay) { const h = new Array(200).fill(0); for (let i = 0; i < day.nLines; i++) { const l = loc[day.sku[i]]; h[LA[l] * 10 + Math.floor(LD[l] / 5)]++; } rec.heat = Array.from({ length: 20 }, (_, a) => h.slice(a * 10, a * 10 + 10)); }
    if (opts.yieldFn) await opts.yieldFn();
    if (policy === "B0" || policy === "B1") continue;
    const t = warm + d; S.view = view(ctx, d + 1);
    if (policy === "B2") { if (d % 5 === 4) { const nl = initialLayout(maStates[t].vel, n, S.view.sl, rng, false); for (let i = 0; i < n; i++) if (nl.loc[i] !== loc[i]) moves++; loc = nl.loc; occ = nl.occ; } continue; }
    const s = policy === "ANT_ma" ? maStates[t] : states[t]; const wf = policy === "ANT_nofc" ? 0 : p.wfc;
    const f = policy === "B2b" ? maStates[t].vel : Float64Array.from(s.vel, (v, i) => wf * s.fc[i] + (1 - wf) * v);
    const lam = policy === "ANT_noaff" ? 0 : p.lam; const E = { nb: s.nb, w: s.w, K: s.K };
    const r = policy === "B2b" ? planGreedy(S, loc, occ, f, p.budget, rng) : policy === "B3" ? planSA(S, loc, occ, f, E, p.lam, p.budget, rng) : planAnt(S, loc, occ, f, E, lam, p.budget, rng, trail);
    if (opts.record && policy === "ANT" && planDays.includes(d) && r.plan.length) {
      const J0 = objective(loc, f, E, lam, S.view.dd);
      rec.plans[d] = r.plan.map(([i, L]) => ({ sku: i, from: [LA[loc[i]], LD[loc[i]]], to: [LA[L], LD[L]], swapWith: occ[L] >= 0 ? occ[L] : null,
        savesMDay: +(J0 - objective(applyPlan(loc, occ, [[i, L]]).loc, f, E, lam, S.view.dd)).toFixed(1) })).sort((a, b) => b.savesMDay - a.savesMDay).slice(0, 12);
    }
    const ap = applyPlan(loc, occ, r.plan); loc = ap.loc; occ = ap.occ; moves += ap.moves;
    for (let i = 0; i < n; i++) trail[i] = 0.5 * trail[i] + 0.5;
  }
  return { dist: totD, lines: totL, mPerLine: totD / totL, moves, best20: totB / totL, daily, heat: rec.heat, plans: rec.plans };
}
