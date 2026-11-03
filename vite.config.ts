// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [
      VitePWA({
        strategies: "injectManifest",
        registerType: "autoUpdate",
        injectRegister: null,
        srcDir: "src",
        filename: "sw.ts",
        devOptions: { enabled: false },
        manifest: false,
        // Su Cloudflare Pages (CF_PAGES=1) Nitro pubblica i file statici direttamente in dist/.
        outDir: process.env["CF_PAGES"] ? "dist" : "dist/client",
        injectManifest: {
          globPatterns: ["**/*.{js,css,ico,png,svg,webmanifest,woff,woff2}"],
          globIgnores: ["**/sw.js", "**/workbox-*.js"],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        },
      }),
    ],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

