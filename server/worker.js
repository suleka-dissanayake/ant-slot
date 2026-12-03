// Runs one experiment off the main thread so the API stays responsive.
import { parentPort, workerData } from "node:worker_threads";
import { runExperiment } from "../src/engine/index.js";
try {
  const result = await runExperiment(workerData.cfg, { upload: workerData.upload, onProgress: (p) => parentPort.postMessage({ type: "progress", ...p }) });
  parentPort.postMessage({ type: "done", result });
} catch (e) { parentPort.postMessage({ type: "error", message: e.message }); }
