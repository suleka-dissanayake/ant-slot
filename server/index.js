import express from "express";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ObjectId } from "mongodb";
import { connect } from "./db.js";
import { sign, check, verify } from "./auth.js";
import { seed } from "./seed.js";
import { parseCsv, PRESETS } from "../src/engine/index.js";

const oid = (id) => { try { return new ObjectId(id); } catch { return id; } };
const clean = (d) => d && { ...d, id: String(d._id), _id: undefined };

export async function createApp(db) {
  const app = express(); app.use(express.json({ limit: "25mb" }));
  if (!(await db.collection("users").findOne({}))) await seed(db);
  const auth = (roles) => (req, res, next) => {
    const u = check((req.headers.authorization || "").replace("Bearer ", "")); if (!u) return res.status(401).json({ error: "Login required" });
    if (roles && !roles.includes(u.role)) return res.status(403).json({ error: `Requires role: ${roles.join(" / ")}` }); req.user = u; next();
  };
  app.get("/api/health", (_q, r) => r.json({ ok: true, db: "mongodb" }));
  app.post("/api/auth/login", async (req, res) => {
    const u = await db.collection("users").findOne({ email: String(req.body.email || "").toLowerCase() });
    if (!u || !verify(String(req.body.password || ""), u.passwordHash)) return res.status(401).json({ error: "Invalid email or password" });
    res.json({ token: sign({ id: String(u._id), email: u.email, name: u.name, role: u.role }), user: { email: u.email, name: u.name, role: u.role } });
  });
  app.get("/api/presets", auth(), (_q, r) => r.json(PRESETS));
  app.get("/api/benchmark", auth(), async (_q, r) => { const b = await db.collection("benchmarks").findOne({}); b ? r.json(clean(b)) : r.status(404).json({ error: "Run npm run benchmark && npm run seed" }); });

  app.post("/api/uploads", auth(["planner"]), async (req, res) => {
    try { const p = parseCsv(String(req.body.csv || ""), 200000); if (p.nOrders < 200) throw new Error("Need at least 200 orders");
      const r = await db.collection("uploads").insertOne({ name: req.body.name || "upload.csv", nsku: p.nsku, nOrders: p.nOrders, lines: p.lines, orders: p.orders, createdBy: req.user.email, createdAt: new Date() });
      res.json({ id: String(r.insertedId), name: req.body.name, nsku: p.nsku, nOrders: p.nOrders, lines: p.lines }); } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.get("/api/uploads", auth(), async (_q, r) => r.json((await db.collection("uploads").find({}).toArray()).map((u) => ({ id: String(u._id), name: u.name, nsku: u.nsku, nOrders: u.nOrders, lines: u.lines, createdAt: u.createdAt }))));

  app.post("/api/runs", auth(["planner"]), async (req, res) => {
    const cfg = req.body; let upload = null;
    if (cfg.uploadId) { const u = await db.collection("uploads").findOne({ _id: oid(cfg.uploadId) }); if (!u) return res.status(404).json({ error: "Upload not found" }); upload = { orders: u.orders, nsku: u.nsku }; }
    const run = { config: cfg, status: "running", progress: 0, createdBy: req.user.email, createdAt: new Date() }; const ins = await db.collection("runs").insertOne(run); const id = ins.insertedId;
    const w = new Worker(new URL("./worker.js", import.meta.url), { workerData: { cfg, upload } });
    w.on("message", async (m) => {
      if (m.type === "progress") await db.collection("runs").updateOne({ _id: id }, { $set: { progress: m.pct, stage: m.stage } });
      if (m.type === "done") {
        const plans = m.result.extra.ANT?.plans || {}; const docs = [];
        for (const [day, items] of Object.entries(plans)) for (const it of items) docs.push({ runId: String(id), day: +day, ...it, from: [...it.from], to: [...it.to], status: "pending", createdAt: new Date() });
        if (docs.length) await db.collection("moves").insertMany(docs);
        await db.collection("runs").updateOne({ _id: id }, { $set: { status: "done", progress: 100, result: m.result, finishedAt: new Date() } });
      }
      if (m.type === "error") await db.collection("runs").updateOne({ _id: id }, { $set: { status: "error", error: m.message } });
    });
    w.on("error", async (e) => db.collection("runs").updateOne({ _id: id }, { $set: { status: "error", error: e.message } }));
    res.json({ id: String(id), status: "running" });
  });
  app.get("/api/runs", auth(), async (_q, r) => r.json((await db.collection("runs").find({}).toArray()).map((x) => ({ id: String(x._id), config: x.config, status: x.status, progress: x.progress, createdBy: x.createdBy, createdAt: x.createdAt, ant: x.result?.stats?.ANT?.vsB1, ms: x.result?.ms })).reverse()));
  app.get("/api/runs/:id", auth(), async (req, res) => { const x = await db.collection("runs").findOne({ _id: oid(req.params.id) }); x ? res.json(clean(x)) : res.status(404).json({ error: "Not found" }); });
  app.delete("/api/runs/:id", auth(["planner"]), async (req, res) => { await db.collection("runs").deleteOne({ _id: oid(req.params.id) }); await db.collection("moves").deleteMany({ runId: req.params.id }); res.json({ ok: true }); });
  app.get("/api/runs/:id/moves", auth(), async (req, res) => res.json((await db.collection("moves").find({ runId: req.params.id }).toArray()).map(clean)));
  app.patch("/api/moves/:id", auth(["supervisor"]), async (req, res) => {
    if (!["approved", "rejected", "pending"].includes(req.body.status)) return res.status(400).json({ error: "Bad status" });
    await db.collection("moves").updateOne({ _id: oid(req.params.id) }, { $set: { status: req.body.status, decidedBy: req.user.email, decidedAt: new Date() } }); res.json({ ok: true });
  });
  app.patch("/api/runs/:id/moves", auth(["supervisor"]), async (req, res) => {
    await db.collection("moves").updateMany({ runId: req.params.id, day: req.body.day }, { $set: { status: req.body.status, decidedBy: req.user.email, decidedAt: new Date() } }); res.json({ ok: true });
  });
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "../dist");
  app.use(express.static(dist)); app.get(/^\/(?!api).*/, (_q, r) => r.sendFile(path.join(dist, "index.html"), (e) => e && r.status(404).send("Run `npm run build` or use `npm run dev`")));
  return app;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { db } = await connect(); const app = await createApp(db); const port = process.env.PORT || 3001;
  app.listen(port, () => console.log(`AntSlot API + app on http://localhost:${port}`));
}
