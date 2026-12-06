# MooseTools.app

Static marketing site + first working tool for **moosetools.app**. Built with Next.js 15 (App Router), exported as pure static files — no server on the read path, no runtime dependencies in production.

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export → ./out
npm run preview    # serve ./out on a local port (npx serve)
```

`next.config.mjs` sets `output: 'export'`, so `npm run build` writes a deployable `out/` folder. There is no Node server at runtime.

## Deploy

Any static host works. Because `.app` is on the **HSTS preload list**, the host must serve HTTPS only — every option below does this automatically with a free certificate.

| Host | Setting |
|---|---|
| Cloudflare Pages | Build `npm run build`, output dir `out` |
| Vercel | Auto-detected; export mode is respected |
| Netlify | Build `npm run build`, publish dir `out` |
| GitHub Pages | Push `out/` to `gh-pages`; add `.nojekyll` |

After the first deploy: add the domain, verify HTTPS, then add the HSTS header at the edge
(`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`) — Cloudflare and
Vercel do this with one toggle. Redirect `www` → apex with a 301.

## Structure

```
app/
  layout.tsx                  metadata, JSON-LD (WebSite + SoftwareApplication), nav/footer
  page.tsx                    landing page
  globals.css                 design tokens + all component styles (no Tailwind, no CSS-in-JS)
  tools/page.tsx              tool index
  tools/json-formatter/       first live tool
  pricing/ about/ changelog/  marketing pages
  privacy/ terms/             legal pages
  sitemap.ts robots.ts        generated at build → /sitemap.xml, /robots.txt
  icon.svg not-found.tsx
components/
  Nav.tsx Footer.tsx          shell
  ToolCard.tsx PlanCard.tsx   shared cards
  JsonFormatter.tsx           client component, local-only parsing
lib/
  site.ts                     domain, nav, footer, prices — single source of truth
  tools.ts                    tool catalogue (status: live | soon)
  plans.ts                    pricing tiers
```

## Adding a tool

1. Add an entry to `lib/tools.ts`. Keep `status: 'soon'` until the page actually exists —
   "soon" cards render as non-clickable cards, so there are never dead links.
2. Create `app/tools/<slug>/page.tsx` with its own `metadata` (title ≤ 60 chars, description
   ≤ 155) and `alternates.canonical`.
3. Set `status: 'live'` — the sitemap picks it up automatically from `liveTools`.
4. Reuse the tool page pattern: H1 with the keyword → 80-word intro → the tool → how it works →
   limits → next step.

## Design system

Single dark theme, no theme toggle. Tokens live at the top of `app/globals.css`:

- `--bg #08090b`, `--surface #0e1013` — near-black, deliberately flat
- `--ink #edeef0`, `--muted #94989f` — body text hierarchy
- `--accent #e8a54b` — the only accent colour, used sparingly for CTAs and the logo
- `--moss #8aa57e` — status green (valid / live)
- Type: system sans stack + `ui-monospace` for labels, badges and all tool UI

No web fonts are loaded — that keeps LCP low and avoids a third-party request on every page.

## What is stubbed

- **Checkout** — pricing CTAs link to `/pricing/`, not Stripe. Wire up Stripe Payment Links or
  Checkout Sessions before charging anyone.
- **og:image** — not generated yet. Add `app/opengraph-image.tsx` or a static 1200×630 PNG and
  reference it in `layout.tsx`.
- **Analytics** — none. If you add any, keep it off tool pages to preserve the "no tracking"
  claim in the privacy policy.
- **Server-side tools** — webhook tester and uptime monitor need a backend (queue + storage).
  They are listed as `soon` on purpose.

## Notes on the domain

`.app` cannot be served over plain HTTP at all — browsers refuse. Practical consequences:

- `http://moosetools.app` fails instead of redirecting; do not plan an HTTP→HTTPS redirect.
- Local dev must use `localhost` (allowed) — never a LAN IP over http.
- Any staging subdomain needs a valid certificate too.