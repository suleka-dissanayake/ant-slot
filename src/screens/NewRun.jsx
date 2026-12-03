import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { Card, Btn, SimBanner } from "../components/Ui.jsx";
const Slider = ({ label, v, set, min, max, step, unit = "" }) => (<label className="block text-sm"><div className="flex justify-between"><span>{label}</span><b>{v}{unit}</b></div><input type="range" className="w-full" min={min} max={max} step={step} value={v} onChange={(e) => set(+e.target.value)} /></label>);
export default function NewRun({ open }) {
  const [presets, setPresets] = useState({}), [preset, setPreset] = useState("normal"), [uploads, setUploads] = useState([]), [uploadId, setUploadId] = useState("");
  const [seeds, setSeeds] = useState(1), [abl, setAbl] = useState(false), [opd, setOpd] = useState(1500), [days, setDays] = useState(40), [rho, setRho] = useState(0.05), [lam, setLam] = useState(1.0), [budget, setBudget] = useState(40), [mm, setMm] = useState(3);
  const [busy, setBusy] = useState(false), [pct, setPct] = useState(0), [stage, setStage] = useState(""), [err, setErr] = useState("");
  useEffect(() => { api.presets().then(setPresets); api.listUploads().then(setUploads).catch(() => {}); }, []);
  const run = async () => {
    setBusy(true); setErr(""); setPct(0);
    try { const id = await api.createRun({ preset, seeds, ablations: abl, opd, days, uploadId: uploadId || undefined, params: { rho, lam, budget, moveMin: mm } }, (p, s) => { setPct(p); setStage(s); }); open(id); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (<>
    <div><h1 className="text-xl font-semibold">New simulation run</h1><p className="text-sm text-mute">Input → processing → output: choose demand conditions, the engine replays every order with S-shape routing under each slotting policy, and you review the proposed moves.</p></div><SimBanner />
    <Card title="1. Input: demand conditions"><div className="grid md:grid-cols-2 gap-2">{Object.entries(presets).map(([k, p]) => (
      <label key={k} className={`border rounded-lg p-3 cursor-pointer text-sm ${preset === k && !uploadId ? "border-brand bg-brand-soft" : "border-line"}`}><input type="radio" className="mr-2" checked={preset === k} onChange={() => setPreset(k)} /><b>{p.label}</b><div className="text-xs text-mute">{p.desc}</div></label>))}</div>
      <div className="mt-3 text-sm">Or replay an uploaded order log: <select className="border border-line rounded px-2 py-1" value={uploadId} onChange={(e) => setUploadId(e.target.value)}><option value="">(synthetic demand)</option>{uploads.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.nOrders} orders · {u.nsku} SKUs</option>)}</select></div></Card>
    <Card title="2. Parameters (labelled assumptions)"><div className="grid md:grid-cols-2 gap-4">
      <Slider label="Orders per day (base)" v={opd} set={setOpd} min={200} max={3000} step={100} /><Slider label="Simulated days" v={days} set={setDays} min={15} max={60} step={5} />
      <Slider label="Evaporation rate ρ" v={rho} set={setRho} min={0.02} max={0.3} step={0.01} /><Slider label="Affinity weight λ" v={lam} set={setLam} min={0} max={2} step={0.25} />
      <Slider label="Move budget per day" v={budget} set={setBudget} min={5} max={120} step={5} unit=" moves" /><Slider label="Labour per move (A5)" v={mm} set={setMm} min={1} max={8} step={0.5} unit=" min" />
      <Slider label="Seeds (replicates)" v={seeds} set={setSeeds} min={1} max={5} step={1} /><label className="text-sm flex items-center gap-2"><input type="checkbox" checked={abl} onChange={(e) => setAbl(e.target.checked)} />Include ablations (no forecast / no affinity / moving average)</label></div></Card>
    <Card title="3. Run">{err && <div className="text-bad text-sm mb-2">{err}</div>}<Btn disabled={busy} onClick={run}>{busy ? `Running… ${pct}% ${stage}` : "Run simulation"}</Btn>
      {busy && <div className="h-2 bg-gray-100 rounded mt-3"><div className="h-2 bg-brand rounded" style={{ width: `${pct}%` }} /></div>}<p className="text-xs text-mute mt-2">One seed takes about 10 to 20 seconds; each extra seed adds a similar amount.</p></Card></>);
}
