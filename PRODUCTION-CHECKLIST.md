# PEZI production checklist

Check a box only after it was actually verified in this pass. Do not treat a Vercel build as proof that WooCommerce checkout works.

## Tooling

- [x] `npm i` (canonical lockfile: `package-lock.json`; `bun.lock` retained for Lovable)
- [x] `npm run lint` — 0 errors (7 pre-existing react-refresh warnings in unused UI kit files)
- [x] `npm run typecheck` — passed
- [x] `npm run test` — 19 passed
- [x] `npm run build` — production Vite + Nitro build succeeded
- [x] Local `npm run dev` boots — `http://127.0.0.1:8080/` returned 200 with `pezi-configurator` markup

## Configurator (in-app)

- [x] Country themes centralized in `src/config/countryThemes.ts` (Germany yellow/black, Netherlands blue/white, Switzerland black/white)
- [x] Sizes 25 / 35 / 120 cm mapped to converted GLBs; commercial labels unchanged
- [x] Day / Night and Light ON / OFF are visualization-only and independent
- [x] Plug-in shows a single stack cable; battery hides it
- [x] Custom text keeps manual newlines; 500-char technical cap only
- [x] JPG / JPEG / PNG / PDF upload with client validation, preview, replace, remove
- [x] Live summary lists every lamp plus global power and artwork
- [x] Multi-panel add/remove/reorder with physical size stacking rule documented
- [x] Local flag assets (no flag CDN)
- [x] FR / EN / DE / NL / Swiss French copy goes through i18n
- [x] Mobile sticky cart bar and 3D DPR/bloom cap
- [ ] Visual QA at 320 / 360 / 375 / 390 / 414 px in a real browser — not captured in this pass
- [ ] Desktop sidebar vs 3D split verified in a real browser — not captured in this pass

## Commerce

- [x] Inspected public Store API on pezi.fr (size = product, power = Alimentation variation)
- [x] Server-side pricing from Store API; browser never sends a price
- [x] Multi-panel payload (Zod, version 1) includes every lamp + power + artwork
- [x] WordPress plugin at `wordpress/pezi-configurator/` with restore-token cart flow
- [ ] Plugin installed on pezi.fr
- [ ] `PEZI_PLUGIN_SECRET` set on both WordPress and Vercel (optional until first hardening)
- [ ] Add to Cart → pezi.fr cart → checkout → WooCommerce order tested with a real session
- [ ] Original artwork visible to a shop manager on a real order

## Embedding

- [x] Shortcode `[pezi_lightbox_configurator]` and optional product-page iframe
- [x] Three.js not enqueued on the WordPress theme
- [ ] Shortcode rendered on the live product page

## Deployment

- [ ] Current Vercel deployment updated with this revision (not pushed)
- [ ] Production env vars configured on Vercel
