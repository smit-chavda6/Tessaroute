# Tessaroute website

The showcase / landing page for Tessaroute. Next.js 16 (App Router, static
export) and React 19, with hand-written CSS and no other runtime dependencies.
No backend: the failover demo and the cost calculator run in the browser from
the data in `lib/data.ts`.

```bash
cd website
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build      # static site in out/
```

## Design

A "signal box": a page with one dark control panel on it, where tracks run
from your app through the gateway to each provider. Colours are the
dashboard's own (`frontend/src/index.css`): white / `#0a0c10` grounds, grey
hairlines, indigo `#4f46e5` / `#818cf8` as the one accent and the lit route,
and green, amber and red only for circuit state. The logo and favicon are the
dashboard's mark. One type family, Archivo, uses its width axis for hierarchy
(expanded headlines, normal body, condensed labels); IBM Plex Mono is used
only for code and model ids. Light and dark themes share one token set in
`app/globals.css`; the theme follows the system until the visitor picks one
with the nav toggle (stored in `localStorage`, applied before paint by the
inline script in `app/layout.tsx`).

## Layout

| Path | What |
|------|------|
| `app/layout.tsx` | fonts, metadata, pre-paint theme script |
| `app/globals.css` | tokens (light + dark), every component style |
| `app/page.tsx` | the page: hero, drop-in code, request path, model table, dashboard, cost, build log, quickstart |
| `components/SignalPanel.tsx` | the hero demo: tracks from your app through the gateway to each provider; break a provider and watch retries, same-tier fallback and the circuit breaker (same defaults as `routing.py` / `circuit_breaker.py`) |
| `components/Sections.tsx` | code tabs, dashboard tabs, cost calculator, quickstart commands |
| `components/ui.tsx` | logo (the dashboard's mark), theme toggle, copy button, money formatting |
| `lib/data.ts` | every fact on the page: models, prices, aliases, pipeline, tour, stats, phases |

## Keeping it accurate

`lib/data.ts` mirrors `backend/models.yaml` and `backend/pricing.yaml`. When you
change models or prices there, update `ALIASES` / `PRICES` / `PRICING_VERSION`
here too. Screenshots in `public/screenshots/` are copies of `docs/screenshots/`.

## Deploy

Live at **https://tessaroute.vercel.app**. The Vercel project `tessaroute`
(team `smit-chavda-projects`) is linked to this repo with Root Directory
`website`, so every push to `master` deploys to production.


Vercel: import the repo and set **Root Directory** to `website`. Any static
host also works: upload `out/` after `npm run build`.
