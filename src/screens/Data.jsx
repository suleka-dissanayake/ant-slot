import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { sampleCsv } from "../engine/index.js";
import { Card, Btn, Table } from "../components/Ui.jsx";
export default function Data() {
  const [ups, setUps] = useState([]), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const load = () => api.listUploads().then(setUps).catch(() => {}); useEffect(() => { load(); }, []);
  const send = async (name, text) => { setBusy(true); setMsg(""); try { const r = await api.upload(name, text); setMsg(`Loaded ${r.nOrders} orders, ${r.lines} lines, ${r.nsku} SKUs. Now choose it in "New simulation run".`); load(); } catch (e) { setMsg(e.message); } setBusy(false); };
  const file = (e) => { const f = e.target.files[0]; if (f) f.text().then((t) => send(f.name, t)); };
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([sampleCsv()], { type: "text/csv" })); a.download = "sample_orders.csv"; a.click(); };
  return (<><h1 className="text-xl font-semibold">Data upload</h1><p className="text-sm text-mute">Upload a WMS export with columns <code>order_id, sku[, qty]</code>. The 4,000 most frequent SKUs are kept; orders are replayed in daily batches. No picker identifiers are read or stored.</p>
    <Card title="Order-line CSV"><div className="flex flex-wrap gap-2 items-center"><input type="file" accept=".csv,text/csv" onChange={file} disabled={busy} className="text-sm" /><Btn kind="ghost" onClick={download}>Download a sample CSV</Btn><Btn kind="ghost" disabled={busy} onClick={() => send("sample_orders.csv", sampleCsv())}>Load the sample directly</Btn></div>
      {msg && <p className="text-sm mt-2">{msg}</p>}<p className="text-xs text-mute mt-2">Sample data is synthetic and for format testing only. Real public datasets (e.g. Instacart) must be used under their own terms.</p></Card>
    <Card title="Uploaded logs">{ups.length ? <Table head={["File", "Orders", "Lines", "SKUs"]} rows={ups.map((u) => [u.name, u.nOrders, u.lines, u.nsku])} /> : <p className="text-sm text-mute">None yet.</p>}</Card></>);
}
