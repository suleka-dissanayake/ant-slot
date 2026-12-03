// Browser adapter for the hosted demo: the SAME engine runs in the page; collections live in localStorage (mirrors the MongoDB collections).
import { runExperiment, PRESETS, parseCsv } from "../engine/index.js";
import benchmark from "../data/benchmark.json";
const USERS = { "planner@antslot.demo": { name: "Nimali Perera", role: "planner" }, "supervisor@antslot.demo": { name: "Kasun Silva", role: "supervisor" } };
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } } };
let me = null; const uploads = new Map(); let runsMem = ls.get("antslot.runs", []); let movesMem = ls.get("antslot.moves", []);
const need = (role) => { if (!me) throw new Error("Login required"); if (role && me.role !== role) throw new Error(`Requires role: ${role}`); };
const save = () => { ls.set("antslot.runs", runsMem.slice(-8)); ls.set("antslot.moves", movesMem.slice(-400)); };
export const api = {
  mode: "In-browser demo (collections mirrored in localStorage)",
  async login(email, password) { const u = USERS[String(email).toLowerCase()]; if (!u || password !== "demo1234") throw new Error("Invalid email or password"); me = { email, ...u }; return me; },
  logout() { me = null; },
  presets: async () => PRESETS, benchmark: async () => benchmark,
  listRuns: async () => runsMem.map((x) => ({ id: x.id, config: x.config, status: x.status, progress: 100, createdBy: x.createdBy, createdAt: x.createdAt, ant: x.result?.stats?.ANT?.vsB1, ms: x.result?.ms })).reverse(),
  getRun: async (id) => runsMem.find((x) => x.id === id), deleteRun: async (id) => { need("planner"); runsMem = runsMem.filter((x) => x.id !== id); movesMem = movesMem.filter((m) => m.runId !== id); save(); },
  async createRun(cfg, onProgress = () => {}) {
    need("planner"); const up = cfg.uploadId ? uploads.get(cfg.uploadId) : null; if (cfg.uploadId && !up) throw new Error("Upload not found (uploads are kept for this session only in the hosted demo)");
    const result = await runExperiment(cfg, { upload: up && { orders: up.orders, nsku: up.nsku }, onProgress: (p) => onProgress(p.pct, p.stage), yieldFn: () => new Promise((r) => setTimeout(r, 0)) });
    const id = "r" + Date.now().toString(36); runsMem.push({ id, config: cfg, status: "done", createdBy: me.email, createdAt: new Date().toISOString(), result });
    for (const [day, items] of Object.entries(result.extra.ANT?.plans || {})) items.forEach((it, i) => movesMem.push({ id: `${id}-${day}-${i}`, runId: id, day: +day, ...it, status: "pending" }));
    save(); return id;
  },
  getMoves: async (id) => movesMem.filter((m) => m.runId === id),
  setMove: async (id, status) => { need("supervisor"); movesMem = movesMem.map((m) => (m.id === id ? { ...m, status, decidedBy: me.email } : m)); save(); },
  setDayMoves: async (runId, day, status) => { need("supervisor"); movesMem = movesMem.map((m) => (m.runId === runId && m.day === day ? { ...m, status, decidedBy: me.email } : m)); save(); },
  listUploads: async () => [...uploads.entries()].map(([id, u]) => ({ id, name: u.name, nsku: u.nsku, nOrders: u.nOrders, lines: u.lines })),
  async upload(name, csv) { need("planner"); const p = parseCsv(csv, 200000); if (p.nOrders < 200) throw new Error("Need at least 200 orders"); const id = "u" + Date.now().toString(36); uploads.set(id, { name, ...p }); return { id, name, nsku: p.nsku, nOrders: p.nOrders, lines: p.lines }; },
};
