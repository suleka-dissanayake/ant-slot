export function LineChart({ series, height = 200 }) {
  const all = series.flatMap((s) => s.data), lo = Math.min(...all) - 1, hi = Math.max(...all) + 1, n = series[0].data.length, W = 640;
  return (<div><svg viewBox={`0 0 ${W} ${height + 24}`} className="w-full">
    {series.map((s) => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2" points={s.data.map((v, i) => `${40 + (i / (n - 1)) * 580},${height - ((v - lo) / (hi - lo)) * (height - 20)}`).join(" ")} />)}
    <text x="2" y="14" fontSize="11" fill="#66727f">{hi.toFixed(0)} m</text><text x="2" y={height} fontSize="11" fill="#66727f">{lo.toFixed(0)} m</text>
    <text x="40" y={height + 18} fontSize="11" fill="#66727f">day 1</text><text x="580" y={height + 18} fontSize="11" fill="#66727f">day {n}</text></svg>
    <div className="flex gap-4 text-xs">{series.map((s) => <span key={s.name}><i className="inline-block w-3 h-1 mr-1 align-middle" style={{ background: s.color }} />{s.name}</span>)}</div></div>);
}
export function Bars({ rows, max, unit = "%" }) {
  const m = max || Math.max(5, ...rows.map((r) => Math.abs(r.v)));
  return (<div className="space-y-1.5">{rows.map((r) => (<div key={r.label} className="flex items-center gap-2 text-xs"><div className="w-44 shrink-0">{r.label}</div>
    <div className="flex-1 bg-gray-100 rounded h-4"><div className="h-4 rounded" style={{ width: `${Math.max(0, r.v) / m * 100}%`, background: r.color || "#3b82a0" }} /></div><div className="w-24 text-right">{r.v.toFixed(1)}{unit}{r.e != null ? ` ± ${r.e.toFixed(1)}` : ""}</div></div>))}</div>);
}
export function Heat({ m, label }) {
  const mx = Math.max(...m.flat(), 1);
  return (<div><div className="text-xs font-medium mb-1">{label}</div><div className="grid gap-px" style={{ gridTemplateColumns: "repeat(10,1fr)" }}>
    {m.flat().map((v, i) => <i key={i} title={`aisle ${Math.floor(i / 10) + 1}, ${(i % 10) * 5}-${(i % 10) * 5 + 5} m: ${v} picks`} className="block rounded-[1px]" style={{ aspectRatio: "1.5", background: `color-mix(in srgb, #b4531a ${Math.round(Math.sqrt(v / mx) * 100)}%, #f3f1ec)` }} />)}</div></div>);
}
