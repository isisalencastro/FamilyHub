/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // No desenvolvimento, a API é o servidor da casa rodando à parte (npm run servidor).
  server: { port: 1420, proxy: { "/api": `http://127.0.0.1:${process.env.FH_PORTA || 7480}` } },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
  },
}));
