import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { Card, Kpi, Btn, Badge, pm, f1, SimBanner } from "../components/Ui.jsx";
export default function Overview({ go, open }) {
  const [b, setB] = useState(null), [runs, setRuns] = useState([]), [err, setErr] = useState("");
  useEffect(() => { api.benchmark().then(setB).catch((e) => setErr(e.message)); api.listRuns().then(setRuns).catch(() => {}); }, []);
  return (<>
    <div><h1 className="text-xl font-semibold">Overview</h1><p className="text-sm text-mute">AntSlot proposes a small, human-approved list of daily SKU relocations using pheromone-style demand and co-order memory plus an ant-colony planner.</p></div><SimBanner />
    {err && <Card><span className="text-bad text-sm">{err}</span></Card>}
    {b && ["normal", "stress"].map((k) => { const s = b.scenarios[k].stats.ANT; return (<div key={k}><h2 className="text-sm font-semibold mb-1">{k === "normal" ? "Normal conditions" : "Stress: +30% orders, bad scans, blocked aisle"} <span className="text-mute font-normal">(benchmark, {b.seeds} seeds, 95% CI)</span></h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Kpi label="Travel/line vs static ABC" value={`-${pm(s.vsB1)}%`} note="target -15%" good={s.vsB1[0] >= 15} />
        <Kpi label="Travel/line vs greedy" value={`-${pm(s.vsB2b)}%`} note="target -5%" good={s.vsB2b[0] >= 5} />
        <Kpi label="Net picker-hours (40 d)" value={pm(s.net["3"].netH, 0)} note="after move labour @3 min" good={s.net["3"].netH[0] > 0} />
        <Kpi label="Moves" value={f1(s.moves[0], 0)} note={`labour ${f1(s.net["3"].sharePct?.[0], 0)}% of time saved`} good={false} /></div></div>); })}
    <Card title="Quick actions"><div className="flex gap-2 flex-wrap"><Btn onClick={() => go("newrun")}>Run a simulation</Btn><Btn kind="ghost" onClick={() => go("benchmark")}>See Normal vs Stress test results</Btn><Btn kind="ghost" onClick={() => go("data")}>Upload an order log (CSV)</Btn></div></Card>
    <Card title="Recent runs">{runs.length === 0 ? <p className="text-sm text-mute">No runs yet.</p> : runs.slice(0, 6).map((r) => (
      <button key={r.id} onClick={() => open(r.id)} className="w-full flex justify-between text-sm py-1.5 border-b border-line text-left"><span>{r.config.preset}{r.config.uploadId ? " (upload)" : ""} · {r.config.seeds} seed(s) · {r.createdBy}</span>
        <span>{r.status === "done" ? <Badge tone="green">AntSlot {f1(r.ant?.[0])}% vs ABC</Badge> : <Badge tone={r.status === "error" ? "red" : "amber"}>{r.status} {r.progress}%</Badge>}</span></button>))}</Card></>);
}
