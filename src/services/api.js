// Full-stack build talks to Express + MongoDB; the hosted build runs the engine in the browser. Chosen at build time.
const mod = import.meta.env.VITE_MODE === "local" ? await import("./localApi.js") : await import("./httpApi.js");
export const api = mod.api;
