# PEZI Lightbox Configurator (WordPress plugin)

Minimal plugin for the existing PEZI WooCommerce store. It does **not** replace the theme, payment gateways, or unrelated products.

The React studio talks to these endpoints **server-to-server**. The browser never holds `PEZI_PLUGIN_SECRET`.

## Install (safe order)

1. Copy `wordpress/pezi-configurator/` into `wp-content/plugins/pezi-configurator/` (staging first).
2. Activate **PEZI Lightbox Configurator**.
3. Confirm WooCommerce is active. The plugin declares HPOS / custom order tables compatibility.
4. Open **Settings → PEZI Configurator**.
5. Set **Configurator URL** to the deployed studio, for example `https://pezi-light-craft-main.vercel.app`.
6. Set the **shared secret** the same way on WordPress and Vercel:
   - WordPress: `define('PEZI_PLUGIN_SECRET', '…');` in `wp-config.php` (preferred), or the settings field.
   - Vercel / host: `PEZI_PLUGIN_SECRET` as a **server** env var. Never `VITE_*`.
7. Confirm product / variation IDs. Diagnostics must show each mapped product as valid. Mega (120 cm) is a simple product and has variation `0` by default.
8. On a **staging** product page, add the shortcode. Keep **Embed on mapped product pages** off until that works.
9. Turn **Embed on mapped product pages** on only after the iframe loads and Add to cart restores a WooCommerce cart.
10. Hide the native Add to cart button **LAST**, only after a real cart → checkout smoke test.

Activation defaults are safe: `embed_on_products = 0`, `hide_native_cart = 0`. Deactivation restores native WooCommerce (hooks stop running). Options are not deleted on deactivation.

## Shortcode

```
[pezi_lightbox_configurator]
```

Optional: `[pezi_lightbox_configurator height="860"]`. The iframe is lazy-loaded with a 560px minimum height. Three.js is never enqueued on the WordPress theme.

## Customer flow

1. Customer configures lamps in the studio.
2. Artwork is posted by the TanStack server to `POST /wp-json/pezi/v1/artwork` (Bearer secret). WordPress verifies the real file with `wp_check_filetype_and_ext()`, stores a **pending** private attachment flagged `_pezi_artwork=1`, and returns `pezi-att:<id>`.
3. Add to cart posts the full multi-panel payload to `POST /wp-json/pezi/v1/cart/add`.
4. The plugin returns a one-time restore URL on pezi.fr (`?pezi_add=TOKEN`, 15 minutes, 32-char CSPRNG, consumed atomically).
5. The parent page receives `pezi-navigate` from the iframe (origin + source + type + store-host checks) and assigns `window.location`.
6. Restore validates **every** lamp (product exists, purchasable, variation belongs to parent, in stock), then adds. If any add fails, **all** cart keys from that request are removed.
7. Each lamp is a separate cart line. Merge key is `stackInstanceId|panelIndex|configurationId|powerType`. `configurationId` already hashes power; `powerType` is also stored as `pezi_power` metadata on every line. `stackInstanceId` is generated per add (`pezi-stack-<csprng>`).
8. On order, shop managers download original artwork via a capability-checked admin link. Files attached to orders are never deleted by the plugin. Pending unused uploads are purged after 48 hours.

## Endpoints

| Method | Route | Auth | Response |
| --- | --- | --- | --- |
| GET | `/wp-json/pezi/v1/session` | public | `{ ok, cartUrl }` only — no nonce, no tokens |
| POST | `/wp-json/pezi/v1/artwork` | Bearer `PEZI_PLUGIN_SECRET` | `{ ok, reference, filename }` |
| POST | `/wp-json/pezi/v1/cart/add` | Bearer `PEZI_PLUGIN_SECRET` | `{ ok, restoreUrl, cartUrl }` |

If the secret is missing, artwork and cart/add **fail closed** (HTTP 503). Anonymous REST nonces cannot bypass this. Logged-in shop managers with `manage_woocommerce` may use a cookie nonce for diagnostics only.

CORS is applied **only** to `/pezi/v1` routes and only for configured origins. Defaults do not include localhost.

## Mapping (size × power)

Inspected publicly from `https://pezi.fr/wp-json/wc/store/v1/products` on 17 Aug 2026:

| Size | Product | Portable variation | Plug-in variation |
| --- | --- | --- | --- |
| 25 cm | 11215 Moyenne personnalisée | 11428 | 11429 |
| 35 cm | 11528 Grande personnalisée | 11529 | 11530 |
| 120 cm Mega | 11611 (simple) | none | none |

Power attribute name: `Alimentation` (`Portable` / `À brancher`).

**EXTERNAL BUSINESS CONFIRMATION REQUIRED:** Mega has no power variation. Power is stored as order metadata only. Do not invent Mega SKUs or power rules.

Prices are never accepted from the client. Studio totals are catalogue sums; WooCommerce applies any quantity discounts in the cart.

## Security notes

- Mutations require `Authorization: Bearer` verified with `hash_equals()`.
- Uploads: jpg/jpeg/png/pdf only, 15 MB, real MIME via `wp_check_filetype_and_ext()`. `$_FILES['file']['type']` is not trusted.
- Artwork references must match `pezi-att:<positive integer>` and an existing `_pezi_artwork` attachment that is not trash.
- Restore tokens are single-use, short TTL, consumed with a row delete (no replay).
- Text is not silently truncated. Over-long / overflowing copy is rejected so preview = order.
- Rate limits: 20 artwork posts and 10 cart/add posts per IP per hour.
- Shop manager / `edit_shop_orders` can download artwork. Customers cannot.

## Staging checklist

- [ ] Plugin activated, WooCommerce active, diagnostics green
- [ ] `PEZI_PLUGIN_SECRET` configured on WP **and** the studio host (value never shown in diagnostics)
- [ ] Shortcode iframe loads
- [ ] Add to cart creates the full stack, then checkout shows the same text
- [ ] Native Add to cart still visible until that test passes
- [ ] Hide native cart last
