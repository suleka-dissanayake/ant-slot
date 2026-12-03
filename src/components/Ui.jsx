export const f1 = (x, d = 1) => (x == null || Number.isNaN(x) ? "-" : Number(x).toFixed(d));
export const pm = (a, d = 1) => (a ? `${f1(a[0], d)} ± ${f1(a[1], d)}` : "-");
export const Card = ({ title, sub, children, className = "" }) => (
  <section className={`bg-white border border-line rounded-xl p-4 ${className}`}>
    {title && <h2 className="font-semibold text-[15px]">{title}</h2>}{sub && <p className="text-xs text-mute mb-2">{sub}</p>}<div className={title ? "mt-2" : ""}>{children}</div>
  </section>
);
export const Kpi = ({ label, value, note, good }) => (
  <div className="bg-white border border-line rounded-xl p-3"><div className="text-xs text-mute">{label}</div>
    <div className={`text-2xl font-semibold ${good === undefined ? "" : good ? "text-ok" : "text-bad"}`}>{value}</div>{note && <div className="text-xs text-mute">{note}</div>}</div>
);
export const Btn = ({ children, kind = "primary", className = "", ...p }) => (
  <button {...p} className={`px-3 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 ${kind === "primary" ? "bg-brand text-white hover:bg-brand-dark" : kind === "ok" ? "bg-ok text-white" : kind === "bad" ? "bg-bad text-white" : "bg-white border border-line hover:bg-brand-soft"} ${className}`}>{children}</button>
);
export const Badge = ({ tone = "gray", children }) => (
  <span className={`text-xs px-2 py-0.5 rounded-full ${{ gray: "bg-gray-100 text-gray-700", green: "bg-green-100 text-green-800", red: "bg-red-100 text-red-800", amber: "bg-amber-100 text-amber-800" }[tone]}`}>{children}</span>
);
export const Table = ({ head, rows, hl }) => (
  <div className="overflow-x-auto"><table className="w-full text-[13px]"><thead><tr className="text-left text-mute">{head.map((h, i) => <th key={i} className={i ? "text-right" : ""}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} className={hl === i ? "bg-brand-soft/60 font-medium" : ""}>{r.map((c, j) => <td key={j} className={j ? "text-right" : ""}>{c}</td>)}</tr>)}</tbody></table></div>
);
export const SimBanner = () => <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3 py-1.5">SIMULATED data and assumptions (A1-A8). Results are simulator outputs, not real-warehouse savings.</div>;
