// HTTP adapter: talks to the Express + MongoDB server. Same surface as localApi.js.
let token = null;
const call = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j;
};
export const api = {
  mode: "MongoDB server",
  async login(email, password) { const j = await call("POST", "/api/auth/login", { email, password }); token = j.token; return j.user; },
  logout() { token = null; },
  presets: () => call("GET", "/api/presets"), benchmark: () => call("GET", "/api/benchmark"),
  listRuns: () => call("GET", "/api/runs"), getRun: (id) => call("GET", `/api/runs/${id}`), deleteRun: (id) => call("DELETE", `/api/runs/${id}`),
  async createRun(cfg, onProgress = () => {}) {
    const { id } = await call("POST", "/api/runs", cfg);
    for (;;) { await new Promise((r) => setTimeout(r, 1000)); const r = await call("GET", `/api/runs/${id}`); onProgress(r.progress, r.stage); if (r.status === "done") return id; if (r.status === "error") throw new Error(r.error); }
  },
  getMoves: (id) => call("GET", `/api/runs/${id}/moves`), setMove: (id, status) => call("PATCH", `/api/moves/${id}`, { status }), setDayMoves: (runId, day, status) => call("PATCH", `/api/runs/${runId}/moves`, { day, status }),
  listUploads: () => call("GET", "/api/uploads"), upload: (name, csv) => call("POST", "/api/uploads", { name, csv }),
};
