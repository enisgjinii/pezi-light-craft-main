# PEZI Lightbox Configurator (WordPress plugin)

Connects the **externally hosted** PEZI 3D lightbox configurator (Vercel) to an existing WooCommerce store. It does **not** replace the theme, payment gateways, or unrelated products. The React studio is never bundled into this plugin.

The studio talks to these endpoints **server-to-server**. The browser never holds `PEZI_PLUGIN_SECRET`.

## Installation

1. Copy `wordpress/pezi-configurator/` into `wp-content/plugins/pezi-configurator/` (staging first).
2. Activate **PEZI Lightbox Configurator**. WooCommerce must be active (`Requires Plugins: woocommerce`).
3. The plugin declares HPOS / custom order tables compatibility. It does not change permalinks, gateways, or product catalogues on its own.
4. Open **PEZI Configurator** in the WordPress admin sidebar (not Settings).
5. Complete Configuration, Products, then a real staging checkout. Use Diagnostics to record live tests — they are never auto-verified.

Activation defaults are safe: `embed_on_products = 0`, `hide_native_cart = 0`. Deactivation restores native WooCommerce (hooks stop running). Options are not deleted on deactivation.

## Admin Dashboard

The dashboard answers **Is PEZI ready to work?** from real site state:

| Status | Meaning |
| --- | --- |
| Ready | WooCommerce, HTTPS studio URL, secret, product mappings, and REST routes all check out |
| Needs Attention | Configured, but warnings remain (HTTP URL, unconfirmed 120 cm rule, hidden native cart without a live test, missing CORS origin) |
| Configuration Required | URL, secret, or product IDs are missing |
| WooCommerce Missing | WooCommerce is not active |
| Integration Error | Mappings do not resolve, REST routes are missing, or a connection test failed |

**Live checkout** is separate: **Code Ready** / **Needs Live Test** / **Verified**. Verified is stored only when a store manager records a real test on Diagnostics.

Menu: Dashboard, Configuration, WooCommerce, Products, Uploads, Diagnostics, Integration, Help. Capability: `manage_woocommerce` (or `manage_options` if WooCommerce is not active). Editors and authors cannot open these screens.

## Configurator URL

Set the public HTTPS URL of the Vercel-hosted studio under **Configuration → Configurator** (for example `https://pezi-light-craft-main.vercel.app`). The plugin validates the URL, recommends HTTPS, and can open or copy the link. This origin should also appear in **Allowed Origins**.

## Plugin Secret

Mutations fail closed until a secret exists.

- **Preferred:** `define('PEZI_PLUGIN_SECRET', '…');` in `wp-config.php`
- **Also accepted:** server environment `PEZI_PLUGIN_SECRET`, or the WordPress settings field
- **Vercel:** the same value as a **server** environment variable named `PEZI_PLUGIN_SECRET`
- **Never** `VITE_PEZI_PLUGIN_SECRET` — Vite exposes `VITE_*` to the browser

The admin UI never redisplays a saved secret. It shows **Configured** or **Not configured**, plus the source (wp-config / environment / settings). **Replace Secret** only saves a newly typed value. **Generate Secure Secret** uses `random_bytes` (or `wp_generate_password`) and shows the value **once**.

## Product Mapping

Map existing catalogue items on **Products**. Defaults shipped with the plugin come from a public pezi.fr Store API inspection (17 Aug 2026) and can be changed:

| Size | Product (default ID) | Portable variation | Plug-in variation |
| --- | --- | --- | --- |
| 25 cm | 11215 | 11428 | 11429 |
| 35 cm | 11528 | 11529 | 11530 |
| 120 cm Mega | 11611 (simple) | none | none |

Power attribute name: `Alimentation` (`Portable` / `À brancher`).

Statuses are resolved live when WooCommerce is active: Valid, Missing, Wrong parent, Unpublished. View / Edit links appear only for products that exist.

**120 cm:** Mega is typically a simple product with no power variations. Confirm that business rule on the Products screen. The plugin will **not** create variations or SKUs.

Prices are never accepted from the client. WooCommerce remains the commerce authority.

## WooCommerce Integration

**WooCommerce** admin page covers store status, HPOS, cart restore, checkout, and orders:

1. Customer configures lamps in the studio.
2. Artwork is posted by the TanStack server to `POST /wp-json/pezi/v1/artwork` (Bearer secret). WordPress verifies the real file with `wp_check_filetype_and_ext()`, stores a **pending** private attachment flagged `_pezi_artwork=1`, and returns `pezi-att:<id>`.
3. Add to cart posts the full multi-panel payload to `POST /wp-json/pezi/v1/cart/add`.
4. The plugin returns a one-time restore URL (`?pezi_add=TOKEN`, 15 minutes, 32-char CSPRNG, consumed atomically).
5. The parent page receives `pezi-navigate` from the iframe (origin + source + type + store-host checks) and assigns `window.location`.
6. Restore validates **every** lamp (product exists, purchasable, variation belongs to parent, in stock), then adds. If any add fails, **all** cart keys from that request are removed.
7. Each lamp is a separate cart line. Merge key is `stackInstanceId|panelIndex|configurationId|powerType`.
8. On order, shop managers download original artwork via a capability-checked admin link. Files attached to orders are never deleted by the plugin. Pending unused uploads are purged after 48 hours.

Hide native Add to Cart only **after** a live cart → checkout test. It affects mapped PEZI products only.

## Diagnostics

Run non-destructive checks: WordPress, WooCommerce, Security, Configurator, Products, Uploads, REST API, Orders, Environment. Safe tools:

- Test Configurator Connection (`wp_remote_get` to the studio URL)
- Test WooCommerce Product Mapping
- Test REST Availability (internal `GET /pezi/v1/session` — no secret)

Live Add to Cart / Checkout / artwork download stay unchecked until a manager **explicitly** records them. Copy the sanitized system report if you need to share environment details. The report never includes the secret, Authorization headers, or artwork file URLs.

## Embedding

Shortcode:

```
[pezi_lightbox_configurator]
```

Optional: `[pezi_lightbox_configurator height="860"]`. The iframe is lazy-loaded with a 560px minimum height. Three.js is never enqueued on the WordPress theme.

Keep **Embed on mapped product pages** off until the shortcode works. See **Integration** for the visual flow:

PEZI Configurator → Vercel Server → secure request → WordPress PEZI REST API → WooCommerce Cart → Checkout → Order

## Security

- Mutations require `Authorization: Bearer` verified with `hash_equals()`.
- Missing secret → HTTP 503 fail-closed. Anonymous REST nonces cannot bypass this. Logged-in shop managers with `manage_woocommerce` may use a cookie nonce for diagnostics only.
- Uploads: jpg/jpeg/png/pdf only, 15 MB, real MIME via `wp_check_filetype_and_ext()`.
- Artwork references must match `pezi-att:<positive integer>` and an existing `_pezi_artwork` attachment that is not trash. Pending files are not publicly browsable.
- Restore tokens are single-use, short TTL, consumed with a row delete (no replay).
- CORS applies **only** to `/pezi/v1` routes for configured origins. `*` is rejected.
- Shop manager / `edit_shop_orders` can download artwork. Customers cannot.
- Admin screens are scoped CSS + vanilla JS. If JavaScript fails, forms and links still work.

## REST endpoints

| Method | Route | Auth | Response |
| --- | --- | --- | --- |
| GET | `/wp-json/pezi/v1/session` | public | `{ ok, cartUrl }` only — no nonce, no tokens |
| POST | `/wp-json/pezi/v1/artwork` | Bearer `PEZI_PLUGIN_SECRET` | `{ ok, reference, filename }` |
| GET | `/wp-json/pezi/v1/copy` | public | `{ ok, version, updatedAt, languages }` — live copy overrides |
| POST | `/wp-json/pezi/v1/copy` | Bearer `PEZI_PLUGIN_SECRET` | Publish language overrides from admin |
| DELETE | `/wp-json/pezi/v1/copy` | Bearer `PEZI_PLUGIN_SECRET` | Revert one language or all published copy |

## Troubleshooting

- **Dashboard says Configuration Required:** set the studio URL and a secret, then save.
- **Add to Cart 401/503:** WordPress and Vercel secrets do not match, or Vercel used `VITE_*`.
- **Iframe blank:** Configurator URL wrong, mixed content (HTTP on an HTTPS store), or the studio blocks embedding.
- **Wrong product / variation:** Products page will show Missing or Wrong parent. Do not invent IDs.
- **REST missing:** visit Settings → Permalinks and save (do not change the structure unless you mean to). Reloading permalinks is a manual admin action.
- **120 cm ignores Portable / Plug-in:** expected for a simple Mega product until your catalogue changes. Confirm the rule; the plugin will not create variations.

## Staging checklist

- [ ] Plugin activated, WooCommerce active, Dashboard health understood
- [ ] `PEZI_PLUGIN_SECRET` configured on WP **and** the studio host (value never shown after the one-time generate)
- [ ] Shortcode iframe loads
- [ ] Add to cart creates the full stack, then checkout shows the same text
- [ ] Native Add to cart still visible until that test passes
- [ ] Hide native cart last
- [ ] Live tests recorded on Diagnostics (optional, never automatic)
