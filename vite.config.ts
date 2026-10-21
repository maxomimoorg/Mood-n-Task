import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackStart({
      server: { entry: "server" },
      prerender: { enabled: true },
    }),
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      registerType: "autoUpdate",
      injectRegister: null,
      srcDir: "src",
      filename: "sw.ts",
      devOptions: { enabled: false },
      manifest: false,
      outDir: "dist/client",
      injectManifest: {
        globPatterns: ["**/*.{js,css,ico,png,svg,webmanifest,woff,woff2}"],
        globIgnores: ["**/sw.js", "**/workbox-*.js"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
});
