# PEZI release readiness

**Status: READY FOR STAGING**

Do not treat this as production-ready. Live pezi.fr cart → checkout → order → Woo admin has not been verified.

## What is ready in code

- TanStack Start studio (Vite, R3F, Zustand, Zod) with server-only Woo/plugin calls
- WordPress plugin `wordpress/pezi-configurator` v1.1.0
- Fail-closed Bearer auth, atomic multi-panel cart restore, pending artwork lifecycle
- Preview text must fit the sign or Add to cart is disabled (FE + Zod + PHP)
- Safe plugin defaults: do not auto-embed or hide native cart on activation

## Staging install order

1. Deploy this revision of the studio. Set `PEZI_PLUGIN_SECRET` and `WOO_BASE_URL=https://pezi.fr` (or the staging shop) as **server** env vars.
2. Install the plugin on a staging WordPress that clones the live catalogue IDs.
3. Define `PEZI_PLUGIN_SECRET` in `wp-config.php` (same value). Leave embed and hide-native-cart off.
4. Place `[pezi_lightbox_configurator]` on a staging product. Confirm iframe height and Add to cart restore.
5. Complete a real checkout with 1, 2, and 3 lamps, battery and plug-in, with and without artwork.
6. Enable embed, then hide native cart last.

## External blockers (this pass)

- No WordPress / WooCommerce admin access on pezi.fr
- `PEZI_PLUGIN_SECRET` not confirmed on Vercel or WordPress
- Plugin not installed on the live shop
- No live order to prove artwork download and HPOS admin UI
- Real mobile/browser visual QA not captured
- Alexandre / PEZI must confirm the small→large stacking rule and Mega 120 cm power merchandising

## Intentionally not invented

- Quantity discount formulas (WooCommerce cart owns them)
- Mega 120 cm Alimentation variations (simple product at last inspection)
- Client-unapproved stack order changes

## Rollback

Deactivate the plugin. Native WooCommerce Add to cart returns because hide-native-cart hooks stop. Do not delete pending orders. Pending (“orphan”) artwork older than 48 hours may be deleted by cron; ordered files are not.
