# Project rules

- Netlify-only build settings (`cloudflare:workers` shim, prerender) live under `vite:`/`tanstackStart` in `vite.config.ts`, gated on `NETLIFY` — top-level Vite keys are ignored by the Lovable config wrapper, and Lovable hosting must keep the real Cloudflare runtime.
