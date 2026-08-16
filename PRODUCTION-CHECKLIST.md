# PEZI production checklist

Check a box only after it was actually verified in this pass. Do not treat a Vercel build as proof that WooCommerce checkout works.

## Code

- [x] `npm ci` / `npm install` — 0 vulnerabilities
- [x] `npm run lint` — 0 errors (7 pre-existing react-refresh warnings in unused UI kit files)
- [x] `npm run typecheck` — passed
- [x] `npm run test` — 27 passed
- [x] `npm run build` — production Vite + Nitro build succeeded
- [x] `php -l` on every file under `wordpress/pezi-configurator/` — no syntax errors
- [x] Local `npm run dev` boots — `http://127.0.0.1:8080/` returned 200 with `lang="fr"`

## Security

- [x] Artwork / cart mutations fail closed without `PEZI_PLUGIN_SECRET` (code reviewed)
- [x] No `VITE_*` secret; TanStack server sends `Authorization: Bearer`
- [x] REST nonce cannot bypass auth for anonymous customers (code reviewed)
- [x] Session endpoint returns only `{ok, cartUrl}`
- [x] CORS limited to PEZI routes and configured origins (no `*`, no localhost defaults)
- [x] Restore tokens: CSPRNG, 15 min, atomic consume, unique per add
- [x] Iframe `pezi-navigate` validates origin, source, type, and store host
- [ ] Secrets set on WordPress **and** Vercel (external)
- [ ] Live REST returns 503/401 without a secret, 200 with one (needs WP)

## 3D

- [x] GLTF clones no longer dispose `useGLTF` cached geometry (code reviewed)
- [x] Texture signatures ignore expand/collapse
- [x] `useFrame` no longer allocates Vector3/Set per lamp per frame
- [x] Battery hides the cable; plug-in draws one cable on the base lamp
- [ ] Size switching 25→35→120→25 and add/remove 20+ times in a real browser
- [ ] Mega 120 cm power: catalogue still a simple product — **EXTERNAL BUSINESS CONFIRMATION REQUIRED**

## Mobile + browser

- [x] Sticky cart bar remains in CSS
- [x] Mobile skips GLB preload; DPR/bloom already capped
- [ ] 320 / 360 / 375 / 390 / 414 CSS px in a real browser
- [ ] Desktop sidebar vs 3D split in a real browser
- [ ] Safari iOS, Chrome Android, desktop Chrome / Firefox / Safari

## WooCommerce + WordPress

- [x] Plugin safe defaults: embed off, hide native cart off
- [x] Settings diagnostics: URL, secret configured/missing, product/variation validity, WC active
- [x] Multi-panel add is validate-all-then-add with rollback
- [x] `stackInstanceId` distinct from content-hash `configurationId`
- [x] HPOS compatibility declared
- [ ] Plugin installed on pezi.fr or a staging clone
- [ ] Shortcode or embed on `https://pezi.fr/product/lightboxe-personnalisee-grande/`
- [ ] Add to Cart → cart → checkout → order → shop-manager artwork download

## Uploads

- [x] `wp_check_filetype_and_ext()`; jpg/jpeg/png/pdf; `pezi-att:<id>` only
- [x] Pending status + 48h WP-Cron orphan cleanup; on-order files never deleted by the plugin
- [x] Replacement deletes previous pending artwork
- [x] Admin-only download (shop manager+)
- [ ] Real JPG / PNG / PDF on a live order (external)

## Browser QA

- [ ] Real device / DevTools widths listed above
- [ ] WebGL retry remounts canvas without wiping configuration (code present, visually untested)
- [x] `document.documentElement.lang` follows locale (code reviewed)
- [x] design-qa.md remains **not passed** (no pixel capture this pass)

## Client review

- [ ] Stack size order (small → large toward base) confirmed by Alexandre / PEZI
- [ ] Mega 120 cm power merchandising confirmed
- [ ] Hide native Add to cart on live product pages approved

## Live checkout

- [ ] Current Vercel deployment includes this revision
- [ ] Production env: `WOO_BASE_URL`, `PEZI_PLUGIN_SECRET` (and optional product ID overrides)
- [ ] Full purchase on pezi.fr verified
