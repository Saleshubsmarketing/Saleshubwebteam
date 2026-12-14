# Project rules

- Netlify-only build settings (`cloudflare:workers` shim, prerender) live under `vite:`/`tanstackStart` in `vite.config.ts`, gated on `NETLIFY` — top-level Vite keys are ignored by the Lovable config wrapper, and Lovable hosting must keep the real Cloudflare runtime.
- Large hero media is stored through Lovable Assets, and viewport visibility controls playback so it loops while visible without consuming playback off-screen.
- On Netlify, resolve Lovable Asset URLs against the stable Lovable app origin because Netlify does not serve the `__l5e` asset path.
- AI features that use a saved OpenAI key call OpenAI only from server functions, keeping the key out of browser code.
