# Lamp panel sidebar redesign QA

## Comparison target

- Source visual truth: `/var/folders/h8/4998kk_55f7fvl23rz2ssg780000gn/T/codex-clipboard-0ec4aa73-40d1-46e1-8879-639adb450725.png`
- Source dimensions: 768 x 1328 pixels.
- Intended implementation: active `/` route, lamp-panel section in `src/components/configurator/ConfigPanel.tsx`.
- Intended comparison state: narrow sidebar, three lamps, first card expanded, German locale, warm light theme.
- Intended viewport: 390 CSS pixels wide at device scale factor 1.
- Implementation screenshot: unavailable in this pass.
- Density normalization: not performed because no browser-rendered implementation capture was available.

## Verified in this pass (code + local HTML, not pixel match)

- Local studio at `http://127.0.0.1:8080/` returned HTTP 200 with `pezi-configurator` markup, lamp cards, **Voir mon panier** enabled, and **no flagcdn** URLs (local `/flags/de.svg`).
- Germany theme source is yellow `#f5c400` / black `#161616` in `src/config/countryThemes.ts`.
- Country swatches now read from the same theme object as the 3D face.
- Checkout is no longer hard-disabled; multi-panel payloads are sent to the WordPress plugin.
- Visual 390 px overlay against the supplied PNG was still not captured.

## Remaining blocker

- Capture the active sidebar at 390 px with Panel 1 expanded and compare it with the source screenshot.
- Test add, expand/collapse, allowed/disabled reorder, design/size, text, language, focus, and console output in a controllable browser.
- This hardening pass did not add a pixel capture either.

## Final result

not passed
