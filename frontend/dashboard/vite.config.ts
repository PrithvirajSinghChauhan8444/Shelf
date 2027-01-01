import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const dashboardHost = process.env.DASHBOARD_HOST ?? process.env.HOST ?? "0.0.0.0";
const dashboardPort = Number(process.env.VITE_DASHBOARD_PORT ?? process.env.PORT ?? 7300);
const orchPort = process.env.ORCH_PORT ?? "7100";
const apiTarget = process.env.ORCH_URL ?? `http://127.0.0.1:${orchPort}`;

export default defineConfig({
  plugins: [react()],
  server: {
    host: dashboardHost,
    port: Number.isFinite(dashboardPort) && dashboardPort > 0 ? dashboardPort : 7300,
    // Allow Vite to step to the next free port when multiple servers are running.
    strictPort: false,
    proxy: {
      "/api": apiTarget,
      "/healthz": apiTarget,
    },
  },
});
