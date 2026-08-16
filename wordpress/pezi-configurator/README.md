# PEZI Lightbox Configurator (WordPress plugin)

Minimal plugin for the existing PEZI WooCommerce store. It does **not** replace the theme, payment gateways, or unrelated products.

Install this folder as a plugin, then keep configuring lightboxes in the Vercel/React app. The React app talks to these endpoints server-side.

## Install

1. Copy `wordpress/pezi-configurator/` into `wp-content/plugins/pezi-configurator/` on the WordPress site.
2. Activate **PEZI Lightbox Configurator** in Plugins.
3. Open **Settings → PEZI Configurator**.
4. Confirm product / variation IDs (pre-filled from the public pezi.fr catalogue inspected on 17 Aug 2026).
5. Set **Configurator URL** to the deployed studio (example: `https://pezi-light-craft-main.vercel.app`).
6. Optional but recommended for production: set **Shared secret**, then add the same value as `PEZI_PLUGIN_SECRET` on the Vercel project (server-only, never `VITE_`).

## Embed

Shortcode (any page or product):

```
[pezi_lightbox_configurator]
```

On mapped WooCommerce products the plugin can also inject the iframe automatically (setting *Embed on mapped product pages*). Three.js is **not** loaded on the rest of the site; only the iframe loads the configurator.

A native WooCommerce Add to cart button can be hidden on those product pages so customers use the configurator instead.

CSS is isolated inside the iframe.

## Customer flow

1. Customer configures lamps in the studio.
2. Artwork is posted to `POST /wp-json/pezi/v1/artwork` and stored as a **private** Media Library attachment (original JPG/JPEG/PNG/PDF kept).
3. Add to cart posts the full multi-panel payload to `POST /wp-json/pezi/v1/cart/add`.
4. The plugin returns a one-time restore URL on pezi.fr (`?pezi_add=TOKEN`).
5. Opening that URL adds **one WooCommerce cart item per lamp** (correct SKU / variation / catalogue price) with personalisation metadata, then redirects to the cart.
6. Checkout and the order admin inherit the same human-readable fields. Artwork is linked for shop managers.

Different personalisations never merge. A second Add to cart of the same design is a new stack (`unique_key` includes a one-time nonce).

Mega (`120 cm`) is a simple product on pezi.fr and has no power variation. Power is still stored as order metadata.

## Endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/wp-json/pezi/v1/session` | REST nonce + cart URL |
| POST | `/wp-json/pezi/v1/artwork` | Original artwork upload |
| POST | `/wp-json/pezi/v1/cart/add` | Validate config, create restore token |

If a shared secret is set, artwork and cart/add require `Authorization: Bearer <secret>` (or a valid `X-WP-Nonce`). Leave the secret empty only while first wiring the shop.

## Mapping (size × power)

Inspected publicly from `https://pezi.fr/wp-json/wc/store/v1/products`:

| Size | Product | Portable variation | Plug-in variation | Catalogue unit (verify in Woo) |
| --- | --- | --- | --- | --- |
| 25 cm | 11215 Moyenne personnalisée | 11428 | 11429 | store price |
| 35 cm | 11528 Grande personnalisée | 11529 | 11530 | store price |
| 120 cm | 11611 Mega (simple) | none | none | store price |

Power attribute name: `Alimentation` (`Portable` / `À brancher`).

Override the IDs in settings if the shop catalogue changes. Do not invent prices in the configurator.

## Security

- Every text field is stripped of tags; newlines are preserved as plain text.
- Uploads allow only `.jpg` `.jpeg` `.png` `.pdf` with matching MIME types, 15 MB max, sanitized filenames.
- Files are stored as private attachments, not executed.
- The client cannot send a price. WooCommerce owns the amount.
- Cart restore tokens expire after 30 minutes and are single-use.
