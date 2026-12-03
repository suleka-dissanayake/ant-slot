import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { NAMES } from "../engine/index.js";
import { Card, Kpi, Btn, Badge, Table, pm, f1, SimBanner } from "../components/Ui.jsx";
import { LineChart, Heat } from "../components/Charts.jsx";
const reason = (m) => `Move SKU ${m.sku} from aisle ${m.from[0] + 1}, ${m.from[1]} m to aisle ${m.to[0] + 1}, ${m.to[1]} m${m.swapWith != null ? ` (swap with SKU ${m.swapWith})` : ""}: saves ≈ ${f1(m.savesMDay)} m/day (proxy)`;
export default function Runs({ runId, setRunId }) {
  const [runs, setRuns] = useState([]);
  useEffect(() => { api.listRuns().then(setRuns); }, [runId]);
  if (runId) return <Detail id={runId} back={() => setRunId(null)} />;
  return (<><h1 className="text-xl font-semibold">Runs and move approvals</h1>
    <Card>{runs.length === 0 ? <p className="text-sm text-mute">No runs yet. Start one from "New simulation run".</p> : runs.map((r) => (
      <div key={r.id} className="flex justify-between items-center py-2 border-b border-line text-sm"><button className="text-left underline" onClick={() => setRunId(r.id)}>{r.config.preset}{r.config.uploadId ? " (upload)" : ""} · {r.config.seeds} seed(s) · {new Date(r.createdAt).toLocaleString()}</button>
        <span>{r.status === "done" ? <Badge tone="green">AntSlot -{f1(r.ant?.[0])}% vs ABC</Badge> : <Badge tone="amber">{r.status}</Badge>}</span></div>))}</Card></>);
}
function Detail({ id, back }) {
  const { user } = useAuth(); const [run, setRun] = useState(null), [moves, setMoves] = useState([]), [day, setDay] = useState(null);
  const load = () => api.getMoves(id).then(setMoves);
  useEffect(() => { api.getRun(id).then(setRun); load(); }, [id]);
  if (!run) return <p className="text-sm text-mute">Loading…</p>; if (run.status !== "done") return <Card>Run status: {run.status} {run.error}</Card>;
  const R = run.result, st = R.stats, A = st.ANT, c = run.config.params, days = [...new Set(moves.map((m) => m.day))].sort((a, b) => a - b), d = day ?? days[0], list = moves.filter((m) => m.day === d);
  const decide = async (mid, s) => { await api.setMove(mid, s); load(); }; const decideAll = async (s) => { await api.setDayMoves(id, d, s); load(); };
  const rows = Object.keys(st).map((p) => [NAMES[p], f1(st[p].mpl[0], 2), `${f1(st[p].vsB1[0])}`, pm(st[p].vsB2b), f1(st[p].moves[0], 0), f1(st[p].best20pp[0]), pm(st[p].net["3"].netH, 0)]);
  return (<>
    <div className="flex justify-between"><h1 className="text-xl font-semibold">Run: {run.config.preset}{run.config.uploadId ? " (uploaded orders)" : ""}</h1><Btn kind="ghost" onClick={back}>All runs</Btn></div><SimBanner />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Kpi label="Travel/line vs static ABC" value={`-${pm(A.vsB1)}%`} note="target -15%" good={A.vsB1[0] >= 15} /><Kpi label="vs weekly-budget greedy" value={`-${pm(A.vsB2b)}%`} note="target -5%" good={A.vsB2b[0] >= 5} />
      <Kpi label="Net picker-hours" value={pm(A.net["3"].netH, 0)} note={`@${c.moveMin} min/move (3-min column)`} good={A.net["3"].netH[0] > 0} /><Kpi label="Best-20% picks (pp)" value={`+${f1(A.best20pp[0])}`} note="target +10 pp" good={A.best20pp[0] >= 10} /></div>
    <Card title="Policy comparison" sub={`${run.config.seeds} seed(s), mean ± 95% CI where >1 seed. Net h = travel hours saved vs B1 minus move labour at 3 min/move, 1 m/s.`}>
      <Table head={["Policy", "m / line", "cut vs B1 %", "cut vs B2b %", "moves", "best-20% pp", "net h"]} rows={rows} hl={Object.keys(st).indexOf("ANT")} /></Card>
    <Card title="Daily travel per order line (seed 0)"><LineChart series={[{ name: "B1 static ABC", color: "#6b7785", data: R.extra.B1.daily }, { name: "B2b greedy", color: "#3b82a0", data: R.extra.B2b.daily }, { name: "AntSlot", color: "#b4531a", data: R.extra.ANT.daily }]} /></Card>
    {R.extra.B1.heat && <Card title="Where picks happen (late in the run, seed 0)" sub="Rows = 20 aisles (depot side first), columns = 5 m depth bands from the front. Darker = more picks (square-root colour scale)."><div className="grid md:grid-cols-2 gap-4"><Heat m={R.extra.B1.heat} label="Static ABC" /><Heat m={R.extra.ANT.heat} label="AntSlot" /></div></Card>}
    <Card title="AntSlot move list (human in the loop)" sub={user.role === "supervisor" ? "You can approve or reject each move." : "Only a supervisor can approve moves. Sign in as supervisor to decide."}>
      {days.length === 0 ? <p className="text-sm text-mute">No moves proposed.</p> : <>
        <div className="flex gap-2 items-center mb-2 text-sm">Plan after simulated day <select className="border border-line rounded px-2 py-1" value={d} onChange={(e) => setDay(+e.target.value)}>{days.map((x) => <option key={x} value={x}>{x + 1}</option>)}</select>
          {user.role === "supervisor" && <><Btn kind="ok" onClick={() => decideAll("approved")}>Approve all</Btn><Btn kind="bad" onClick={() => decideAll("rejected")}>Reject all</Btn></>}</div>
        {list.map((m) => (<div key={m.id} className="flex justify-between gap-2 items-center py-1.5 border-b border-line text-sm"><span>{reason(m)}</span>
          <span className="flex gap-1 items-center"><Badge tone={m.status === "approved" ? "green" : m.status === "rejected" ? "red" : "gray"}>{m.status}</Badge>
            {user.role === "supervisor" && <><Btn kind="ok" className="!py-0.5" onClick={() => decide(m.id, "approved")}>✓</Btn><Btn kind="bad" className="!py-0.5" onClick={() => decide(m.id, "rejected")}>✗</Btn></>}</span></div>))}
        <p className="text-xs text-mute mt-2">Showing the 12 largest of the day's moves. "Saves" is the change in the planner's proxy objective for that single move; the simulator measures real S-shape routes separately.</p></>}</Card></>);
}
