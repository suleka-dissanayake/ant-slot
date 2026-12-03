import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { Btn } from "../components/Ui.jsx";
const DEMO = [["Planner (runs simulations)", "planner@antslot.demo"], ["Supervisor (approves moves)", "supervisor@antslot.demo"]];
export default function Login() {
  const { login } = useAuth(); const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (e, p) => { setBusy(true); setErr(""); try { await login(e, p); } catch (x) { setErr(x.message); } setBusy(false); };
  return (<div className="min-h-screen grid place-items-center p-4"><div className="bg-white border border-line rounded-2xl p-6 w-full max-w-md">
    <div className="text-2xl font-bold text-brand-dark">🐜 AntSlot</div><p className="text-sm text-mute mb-4">Decision support for slotting in space-constrained urban warehouses. NEXUS 2026 Ideathon, Round 2 prototype (Team SoloPower).</p>
    <input className="w-full border border-line rounded-lg px-3 py-2 mb-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
    <input className="w-full border border-line rounded-lg px-3 py-2 mb-2" placeholder="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
    {err && <div className="text-bad text-sm mb-2">{err}</div>}<Btn disabled={busy} className="w-full" onClick={() => go(email, pw)}>Sign in</Btn>
    <div className="text-xs text-mute mt-4 mb-1">Demo accounts (password <b>demo1234</b>) - one click:</div>
    {DEMO.map(([l, e]) => <Btn key={e} kind="ghost" className="w-full mb-1" disabled={busy} onClick={() => go(e, "demo1234")}>{l}</Btn>)}
    <p className="text-[11px] text-mute mt-3">No worker identifiers are stored or used anywhere in this system: only SKU- and order-level data.</p></div></div>);
}
