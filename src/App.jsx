import { useState } from "react";
import { useAuth } from "./context/AuthContext.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Login from "./screens/Login.jsx";
import Overview from "./screens/Overview.jsx";
import NewRun from "./screens/NewRun.jsx";
import Runs from "./screens/Runs.jsx";
import Benchmark from "./screens/Benchmark.jsx";
import Data from "./screens/Data.jsx";
import About from "./screens/About.jsx";
export default function App() {
  const { user } = useAuth(); const [page, setPage] = useState("overview"); const [runId, setRunId] = useState(null);
  if (!user) return <Login />;
  const open = (id) => { setRunId(id); setPage("runs"); };
  const body = { overview: <Overview go={setPage} open={open} />, newrun: <NewRun open={open} />, runs: <Runs runId={runId} setRunId={setRunId} />, benchmark: <Benchmark />, data: <Data />, about: <About /> }[page];
  return (<div className="md:flex"><Sidebar page={page} setPage={setPage} /><main className="flex-1 p-4 md:p-6 max-w-5xl space-y-4">{body}</main></div>);
}
