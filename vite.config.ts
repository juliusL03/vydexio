/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Tauri expects a fixed port and fails if it is not available.
const host = process.env["TAURI_DEV_HOST"];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  // Keep Rust errors visible instead of letting Vite wipe the terminal.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    ...(host ? { host, hmr: { protocol: "ws" as const, host, port: 1421 } } : {}),
    watch: {
      // Rust is rebuilt by the Tauri CLI; do not watch it here.
      ignored: ["**/src-tauri/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: {
    // macOS 11+ / Windows 10+ WebViews are modern enough for ES2022.
    target: "es2022",
    sourcemap: Boolean(process.env["TAURI_ENV_DEBUG"]),
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
  },
});
