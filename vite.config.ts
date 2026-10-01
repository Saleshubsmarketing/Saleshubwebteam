import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { fileURLToPath } from "node:url";

// Netlify sets NETLIFY=true during its build. The MCP server package
// dynamically imports "cloudflare:workers", which only exists in the
// Lovable server runtime. On Netlify only, point that import at an inert
// compatibility module. These settings must live under `vite:` — top-level
// keys are ignored by the Lovable config wrapper.
const isNetlify = Boolean(process.env.NETLIFY);
const netlifyWorkersShim = fileURLToPath(
  new URL("./src/shims/cloudflare-workers.ts", import.meta.url),
);

export default defineConfig({
  plugins: [mcpPlugin()],
  vite: isNetlify
    ? {
        resolve: {
          alias: {
            "cloudflare:workers": netlifyWorkersShim,
          },
        },
        build: {
          rollupOptions: {
            external: ["cloudflare:workers"],
          },
        },
      }
    : undefined,
  tanstackStart: {
    server: { entry: "server" },
    // Netlify serves static files only, so pre-build every page as HTML there.
    ...(isNetlify
      ? { prerender: { enabled: true, crawlLinks: true, failOnError: false } }
      : {}),
  },
});
