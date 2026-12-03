import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// Full-stack mode: the dev server proxies /api to the Express + MongoDB server.
export default defineConfig({ plugins: [react(), tailwindcss()], server: { proxy: { "/api": "http://localhost:3001" } }, build: { target: "esnext" }, define: { "import.meta.env.VITE_MODE": JSON.stringify("http") } });
