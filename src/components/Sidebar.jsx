import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../services/api.js";
const NAV = [["overview", "Overview"], ["newrun", "New simulation run"], ["runs", "Runs and move approvals"], ["benchmark", "Test results (Normal / Stress)"], ["data", "Data upload"], ["about", "Design, nature lens, disclosures"]];
export default function Sidebar({ page, setPage }) {
  const { user, logout } = useAuth();
  return (<aside className="md:w-64 bg-white border-b md:border-b-0 md:border-r border-line p-4 md:min-h-screen shrink-0">
    <div className="font-bold text-lg text-brand-dark">🐜 AntSlot</div><div className="text-xs text-mute mb-4">Pheromone-guided dynamic slotting</div>
    <nav className="flex md:block gap-1 flex-wrap">{NAV.map(([k, l]) => <button key={k} onClick={() => setPage(k)} className={`block w-full text-left px-3 py-2 rounded-lg text-sm ${page === k ? "bg-brand-soft text-brand-dark font-medium" : "hover:bg-gray-50"}`}>{l}</button>)}</nav>
    <div className="mt-6 text-xs text-mute border-t border-line pt-3">Signed in as <b>{user.name}</b><br />Role: {user.role}<br />Data layer: {api.mode}<br /><button onClick={logout} className="mt-2 underline">Sign out</button></div></aside>);
}
