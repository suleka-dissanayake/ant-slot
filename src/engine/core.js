// AntSlot engine core: layout, S-shape routing, synthetic demand generator, pheromone memory.
// Pure JS (runs in Node worker threads and in the browser). All parameters are labelled assumptions.
export const N_AISLE = 20, SLOTS = 300, AISLE_LEN = 50, AISLE_GAP = 3, NLOC = N_AISLE * SLOTS, BLOCK_PEN = 40;
export const LA = new Int32Array(NLOC), LD = new Float64Array(NLOC), DD = new Float64Array(NLOC);
for (let l = 0; l < NLOC; l++) { LA[l] = Math.floor(l / SLOTS); LD[l] = Math.floor((l % SLOTS) / 6); DD[l] = AISLE_GAP * LA[l] + LD[l]; }

export function distArray(blocked = -1) { const d = Float64Array.from(DD); if (blocked >= 0) for (let l = 0; l < NLOC; l++) if (LA[l] === blocked) d[l] += BLOCK_PEN; return d; }
export function sortLocs(dd) { return Int32Array.from({ length: NLOC }, (_, i) => i).sort((a, b) => dd[a] - dd[b] || a - b); }
const _sl = sortLocs(DD); export const BEST20 = new Uint8Array(NLOC); for (let r = 0; r < NLOC * 0.2; r++) BEST20[_sl[r]] = 1;

export function locDist(a, b) {
  const aa = LA[a], ab = LA[b], da = LD[a], db = LD[b];
  if (aa === ab) return Math.abs(da - db);
  return Math.min(da + db, 2 * AISLE_LEN - da - db) + AISLE_GAP * Math.abs(aa - ab);
}

export function makeRng(seed) {
  let s = (seed * 2654435761 + 12345) >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (n) => Math.floor(f() * n);
  f.range = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.normal = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f());
  f.poisson = (l) => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= f(); } while (p > L); return k - 1; };
  f.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = f.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return f;
}

/** Total S-shape picking distance (m). Lines of one order are contiguous: ordStart[o]..ordStart[o+1]. Blocked aisle: +40 m per pick. */
export function routeDistance(ordStart, sku, loc, nOrders, blocked = -1) {
  let total = 0; const mx = new Float64Array(N_AISLE);
  for (let o = 0; o < nOrders; o++) {
    mx.fill(-1); let amax = -1, n = 0;
    for (let i = ordStart[o]; i < ordStart[o + 1]; i++) {
      const l = loc[sku[i]], a = LA[l], d = LD[l];
      if (mx[a] < 0) n++; if (d > mx[a]) mx[a] = d; if (a > amax) amax = a; if (a === blocked) total += BLOCK_PEN;
    }
    if (n === 0) continue;
    total += (n % 2 === 0 ? AISLE_LEN * n : AISLE_LEN * (n - 1) + 2 * mx[amax]) + 2 * AISLE_GAP * amax;
  }
  return total;
}

function pairsOf(list, I, J) { const m = Math.min(list.length, 15); for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) { I.push(list[a]); J.push(list[b]); } }

/** Synthetic scenario. cfg: {seed,days,warm,opd,q,nsku,drift,spike,bundle,noiseRate,surge:{from,mult},blocked:{aisle,from}} */
export function generate(cfg) {
  const c = { days: 40, warm: 5, opd: 1500, q: 0.6, nsku: 4000, drift: false, spike: false, bundle: false, noiseRate: 0, surge: null, blocked: null, seed: 0, ...cfg };
  const n = c.nsku, ng = Math.floor(n / 20), rng = makeRng(c.seed);
  const idx = () => Array.from({ length: n }, (_, i) => i);
  const perm = rng.shuffle(idx()); const base = new Float64Array(n);
  for (let r = 0; r < n; r++) base[perm[r]] = 1 / Math.pow(r + 1, 0.9);
  const gperm = rng.shuffle(idx()); const group = (g, k) => gperm[g * 20 + k];
  const spikeSet = rng.shuffle(idx()).slice(0, Math.floor(0.08 * n));
  const bundles = rng.shuffle(idx()).slice(0, 60);
  const z = new Float64Array(n), p = new Float64Array(n), cum = new Float64Array(n), cg = new Float64Array(ng * 20), gcum = new Float64Array(ng);
  const sc = { name: c.name, warm: c.warm, nsku: n, cfg: c, days: [], logs: [] }; const seen = new Int32Array(n).fill(-1); let stamp = 0;
  const drop = c.noiseRate / 2;
  const bs = (arr, len, u) => { let lo = 0, hi = len - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < u) lo = m + 1; else hi = m; } return lo; };
  for (let t = -c.warm; t < c.days; t++) {
    if (c.drift && ((t % 5) + 5) % 5 === 0) for (let i = 0; i < n; i++) z[i] = 0.8 * z[i] + 0.3 * rng.normal();
    for (let i = 0; i < n; i++) p[i] = base[i] * Math.exp(z[i]);
    if (c.spike && t >= 15 && t < 30) for (const i of spikeSet) p[i] *= 10;
    const brate = c.bundle && t >= 20 ? 0.12 : 0; if (brate) for (const i of bundles) p[i] *= 3;
    let s = 0; for (let i = 0; i < n; i++) { s += p[i]; cum[i] = s; } for (let i = 0; i < n; i++) cum[i] /= s;
    let gs = 0; for (let g = 0; g < ng; g++) { let a = 0; for (let k = 0; k < 20; k++) { a += p[group(g, k)]; cg[g * 20 + k] = a; } for (let k = 0; k < 20; k++) cg[g * 20 + k] /= a; gs += a; gcum[g] = gs; } for (let g = 0; g < ng; g++) gcum[g] /= gs;
    const opd = Math.round(c.opd * (c.surge && t >= c.surge.from ? c.surge.mult : 1));
    const ordStart = new Int32Array(opd + 1), skuArr = new Int32Array(opd * 40); let pos = 0;
    const cnt = new Float64Array(n), I = [], J = [];
    for (let o = 0; o < opd; o++) {
      ordStart[o] = pos; stamp++; const g = bs(gcum, ng, rng()), nl = 1 + rng.poisson(5), obs = [];
      const add = (sk) => {
        if (seen[sk] === stamp) return; seen[sk] = stamp; skuArr[pos++] = sk;
        if (c.noiseRate && rng() < drop) return; obs.push(sk); cnt[sk]++; if (c.noiseRate && rng() < drop) cnt[sk]++;
      };
      for (let l = 0; l < nl; l++) {
        if (rng() < c.q) { let k = 0; const u = rng(); while (k < 19 && cg[g * 20 + k] < u) k++; add(group(g, k)); } else add(bs(cum, n, rng()));
      }
      if (brate && rng() < brate) { const b = rng.int(15); for (let k = 0; k < 4; k++) add(bundles[b * 4 + k]); }
      pairsOf(obs, I, J);
    }
    ordStart[opd] = pos;
    sc.logs.push({ cnt, I: Int32Array.from(I), J: Int32Array.from(J) });
    if (t >= 0) sc.days.push({ ordStart, sku: skuArr.slice(0, pos), nOrders: opd, nLines: pos });
  }
  return sc;
}

/** Scenario from uploaded baskets: orders = array of arrays of SKU ids (0..nsku-1). */
export function fromBaskets(orders, nsku, { opd = 400, days = 20, warm = 5 } = {}) {
  const sc = { name: "upload", warm, nsku, cfg: { opd, days, warm, nsku, upload: true }, days: [], logs: [] };
  for (let d = 0; d < days + warm; d++) {
    const part = orders.slice(d * opd, (d + 1) * opd); const ordStart = new Int32Array(part.length + 1); const flat = [];
    const cnt = new Float64Array(nsku), I = [], J = [];
    part.forEach((b, o) => { ordStart[o] = flat.length; for (const s of b) { flat.push(s); cnt[s]++; } pairsOf(b, I, J); }); ordStart[part.length] = flat.length;
    sc.logs.push({ cnt, I: Int32Array.from(I), J: Int32Array.from(J) });
    if (d >= warm) sc.days.push({ ordStart, sku: Int32Array.from(flat), nOrders: part.length, nLines: flat.length });
  }
  return sc;
}

/** Per-day demand memory. kind 'pher': evaporating trails (1-rho); 'ma': plain 7-day window. */
export function buildStates(sc, kind, rho = 0.05, K = 6, refresh = 5) {
  const n = sc.nsku; let T = new Float32Array(n * n), g = 1; const tau = new Float64Array(n); const hist = [], pairHist = [], states = []; let cur = null;
  const mean = (arrs) => { const o = new Float64Array(n); for (const a of arrs) for (let i = 0; i < n; i++) o[i] += a[i]; for (let i = 0; i < n; i++) o[i] /= arrs.length; return o; };
  sc.logs.forEach((lg, t) => {
    hist.push(lg.cnt); let vel, sca;
    if (kind === "pher") {
      g *= (1 - rho); for (let i = 0; i < n; i++) tau[i] = (1 - rho) * tau[i] + lg.cnt[i];
      const corr = 1 - Math.pow(1 - rho, t + 1); vel = Float64Array.from(tau, (v) => rho * v / corr); sca = rho / corr;
      for (let k = 0; k < lg.I.length; k++) { T[lg.I[k] * n + lg.J[k]] += 1 / g; T[lg.J[k] * n + lg.I[k]] += 1 / g; }
    } else {
      pairHist.push(lg);
      for (let k = 0; k < lg.I.length; k++) { T[lg.I[k] * n + lg.J[k]] += 1; T[lg.J[k] * n + lg.I[k]] += 1; }
      if (pairHist.length > 7) { const o = pairHist[pairHist.length - 8]; for (let k = 0; k < o.I.length; k++) { T[o.I[k] * n + o.J[k]] -= 1; T[o.J[k] * n + o.I[k]] -= 1; } }
      vel = mean(hist.slice(-7)); sca = 1 / Math.min(hist.length, 7);
    }
    const l7 = mean(hist.slice(-7)), prev = hist.length > 7 ? mean(hist.slice(-14, -7)) : l7;
    const fc = Float64Array.from(l7, (v, i) => Math.max(0, v + 0.5 * (v - prev[i])));
    if (!cur || t % refresh === 0 || t === sc.logs.length - 1 || t === sc.warm - 1) {
      const nb = new Int32Array(n * K), w = new Float64Array(n * K), kv = new Float64Array(K), kj = new Int32Array(K); const gs = kind === "pher" ? g : 1;
      for (let i = 0; i < n; i++) {
        kv.fill(0); kj.fill(i); let thr = 0; const row = i * n;
        for (let j = 0; j < n; j++) {
          const v = T[row + j];
          if (v > thr) { let m = 0; for (let q = 1; q < K; q++) if (kv[q] < kv[m]) m = q; kv[m] = v; kj[m] = j; thr = kv[0]; for (let q = 1; q < K; q++) if (kv[q] < thr) thr = kv[q]; }
        }
        for (let q = 0; q < K; q++) { nb[i * K + q] = kj[q]; const val = kv[q] * gs * sca; w[i * K + q] = val < 1e-6 ? 0 : val; }
      }
      cur = { nb, w, K };
    }
    states.push({ vel, fc, nb: cur.nb, w: cur.w, K: cur.K });
  });
  T = null; return states;
}
