import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
// Hosted demo: one self-contained HTML file. The real engine runs in the browser; data is kept in browser storage (no server needed).
export default defineConfig({ plugins: [react(), tailwindcss(), viteSingleFile()], build: { target: "esnext", outDir: "dist-static", chunkSizeWarningLimit: 4000 }, define: { "import.meta.env.VITE_MODE": JSON.stringify("local") } });
