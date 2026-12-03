// Smoke tests: engine invariants + API workflow against an in-memory MongoDB stand-in (mongo-mock). Real MongoDB: set MONGODB_URI and run npm run server.
process.env.USE_MOCK_DB = "1";
import assert from "node:assert";
import { connect } from "../server/db.js";
import { createApp } from "../server/index.js";
import { runExperiment, parseCsv, sampleCsv } from "../src/engine/index.js";
const ok = (m) => console.log("  ok -", m);
// engine
const r = await runExperiment({ preset: "stress", seeds: 1, days: 20, opd: 400, nsku: 2000, policies: ["B1", "B2b", "ANT"] });
assert(r.stats.ANT.mpl[0] > 0 && r.stats.B1.moves[0] === 0 && r.stats.ANT.moves[0] <= 20 * 40); ok(`engine runs (ANT ${r.stats.ANT.vsB1[0].toFixed(1)}% vs B1, ${r.stats.ANT.moves[0]} moves <= budget)`);
const p = parseCsv(sampleCsv(1500, 300)); assert(p.nOrders > 1000 && p.nsku <= 300); ok(`csv parsed (${p.nOrders} orders, ${p.nsku} SKUs)`);
// API
const { db } = await connect(); const app = await createApp(db); const srv = app.listen(0); const base = `http://localhost:${srv.address().port}`;
const j = async (m, u, b, t) => { const x = await fetch(base + u, { method: m, headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: x.status, j: await x.json() }; };
assert((await j("POST", "/api/auth/login", { email: "planner@antslot.demo", password: "bad" })).s === 401); ok("bad login rejected");
const pl = (await j("POST", "/api/auth/login", { email: "planner@antslot.demo", password: "demo1234" })).j.token, sv = (await j("POST", "/api/auth/login", { email: "supervisor@antslot.demo", password: "demo1234" })).j.token;
assert((await j("GET", "/api/runs")).s === 401); ok("auth required");
const up = await j("POST", "/api/uploads", { name: "s.csv", csv: sampleCsv(1500, 300) }, pl); assert(up.s === 200, JSON.stringify(up.j)); ok("upload stored");
const run = await j("POST", "/api/runs", { preset: "normal", seeds: 1, days: 15, opd: 150, uploadId: up.j.id, policies: ["B1", "B2b", "ANT"] }, pl); assert(run.s === 200);
let rr; for (let i = 0; i < 120; i++) { await new Promise((x) => setTimeout(x, 500)); rr = (await j("GET", `/api/runs/${run.j.id}`, null, pl)).j; if (rr.status !== "running") break; }
assert(rr.status === "done", JSON.stringify(rr).slice(0, 300)); ok("worker run finished and stored");
const mv = (await j("GET", `/api/runs/${run.j.id}/moves`, null, sv)).j; assert(mv.length > 0); ok(`${mv.length} moves stored`);
assert((await j("PATCH", `/api/moves/${mv[0].id}`, { status: "approved" }, pl)).s === 403); ok("planner cannot approve");
assert((await j("PATCH", `/api/moves/${mv[0].id}`, { status: "approved" }, sv)).s === 200); const mv2 = (await j("GET", `/api/runs/${run.j.id}/moves`, null, sv)).j; assert(mv2.find((m) => m.id === mv[0].id).status === "approved"); ok("supervisor approval persisted");
srv.close(); console.log("ALL TESTS PASSED"); process.exit(0);
