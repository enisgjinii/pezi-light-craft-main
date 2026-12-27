# PEZI Lightbox Studio

Interactive 3D lightbox configurator for Alexandre / PEZI, built to embed on the existing WordPress + WooCommerce shop at [pezi.fr](https://pezi.fr/product/lightboxe-personnalisee-grande/).

The original product brief is preserved below. This section is the current architecture.

## Architecture

| Layer | Role |
| --- | --- |
| Studio (this repo) | TanStack Start + Vite + React 19 + R3F. Zustand holds configuration. Zod validates the cart payload. |
| TanStack server functions | `getPricing`, `uploadArtwork`, `addConfiguredItemToCart` in `src/lib/woo.functions.ts`. The browser never sees `PEZI_PLUGIN_SECRET`. |
| Public Store API | Catalogue unit prices from `/wp-json/wc/store/v1/products/:id`. Totals are sums of catalogue prices; WooCommerce applies discounts in the cart. |
| WordPress plugin | `wordpress/pezi-configurator` — iframe embed, artwork storage, restore-token cart add, order meta. |

Default shop origin: `https://pezi.fr`. Overlay env: `WOO_BASE_URL`, optional `WOO_PRODUCT_*` / `WOO_VARIATION_*`, and **server-only** `PEZI_PLUGIN_SECRET`.

### Security

- Production artwork and cart mutations **fail closed** if the shared secret is missing.
- Studio → WordPress uses `Authorization: Bearer` verified with `hash_equals()`. Never `VITE_*`.
- Anonymous REST nonces cannot bypass that auth. Session is public `{ok, cartUrl}` only.
- CORS is limited to `/wp-json/pezi/v1` and an origin allow-list (no `*`, no localhost in defaults).
- Iframe messages: parent checks `event.source`, configurator origin, `type`, and that `pezi-navigate` URLs stay on the shop host.
- Restore tokens are 32-char CSPRNG, 15 minute TTL, single-use, consumed by deleting the options row.

### Catalogue

Size is a **product**, not a variation of one SKU:

- 25 cm → 11215 (variations 11428 Portable / 11429 À brancher)
- 35 cm → 11528 (11529 / 11530)
- 120 cm Mega → 11611 simple product. **Do not invent Mega power SKUs.** EXTERNAL BUSINESS CONFIRMATION REQUIRED.

Power attribute: `Alimentation`. IDs are overridable without rewriting the studio.

### Artwork lifecycle

1. Client validates jpg/jpeg/png/pdf ≤ 15 MB.
2. Original file is posted server-side. WordPress uses `wp_check_filetype_and_ext()`.
3. Attachment is `pending`, `_pezi_artwork=1`, `_pezi_pending=1`, reference `pezi-att:<id>`.
4. Replacement of a pending upload deletes the previous pending file.
5. After checkout the attachment is marked `_pezi_on_order=1`. Cron deletes **pending** orphans after 48 hours. Ordered files are never deleted by this plugin.
6. Shop managers download via a nonce-protected admin action (`edit_shop_orders`).

### 3D / manufacturing accuracy

- Converted GLBs in `/public/models`. `useGLTF` cache is never disposed; only local UV clones, materials, textures, and the cable geometry are.
- Texture rebuilds when id, country, size, text, font scale, or artwork identity change — not expand/collapse.
- Text: what fits on the sign is what is ordered. Overflow disables Add to cart (studio + Zod + PHP). No silent truncation.
- Stacking: neighbouring sizes stay equal or increase toward the base (`SIZE_ORDER`). FE, Zod, and PHP share that rule. Confirm with the client if inverted stacks should be allowed later.
- Plug-in: one cable parented to the base lamp. Battery: hidden. Mixed stacks share the base cable.

### Deployment

- Host: Vercel (`https://pezi-light-craft-main.vercel.app`). GitHub Actions runs `npm ci`, lint, typecheck, test, build, and `php -l` — **no deploy job**, so it will not fight Vercel.
- Package manager: npm (`package-lock.json`). `npm run dev` / `build` / `preview` / `lint` / `typecheck` / `test`.
- WordPress: copy the plugin folder, activate, set secret + configurator URL, shortcode first, embed second, hide native cart last. See `wordpress/pezi-configurator/README.md`.

### Troubleshooting

| Symptom | Check |
| --- | --- |
| Add to cart disabled: integration | `PEZI_PLUGIN_SECRET` on the studio host **and** WordPress |
| Add to cart disabled: text | Shorten copy until it fits the sign |
| 401/503 from plugin | Secret missing or mismatch; do not use a nonce from GET `/session` |
| Partial stack in cart | Upgrade to plugin 1.1.0 (atomic restore + rollback) |
| 3D missing, cart still works | WebGL retry; configuration state is kept |
| CORS | Origin must be listed; only PEZI REST routes send CORS headers |
| Native cart missing | Turn off “Hide native Add to cart” or deactivate the plugin |

Status and remaining blockers: `RELEASE-READINESS.md`. Hands-on boxes: `PRODUCTION-CHECKLIST.md`.

---

## Original brief

You are working on a production client project: a custom interactive 3D lightbox configurator for an existing WordPress + WooCommerce store.


Your job is to inspect the existing repository/codebase first, understand what is already implemented, and then complete the configurator end-to-end without unnecessarily rebuilding working functionality.

The result must be production-ready, responsive, performant, maintainable, and suitable for embedding/integrating directly into the client's existing WooCommerce product page.

1. PROJECT CONTEXT

Client: Alexandre / PEZI

Existing store/product page:

https://pezi.fr/product/lightboxe-personnalisee-grande/

The client already has WordPress and WooCommerce.

We are NOT building a new store.

The goal is to build the 3D configurator and integrate it into the existing product purchasing flow.

The client supplied a video/reference configurator and also referenced:

https://symetrie-3d.fr/demo/pezi

The visual/interaction direction should be inspired by the supplied reference, but do not copy proprietary source code or assets from third-party sites.

The mobile UX should be clean, compact, polished, and similar in usability to the Poubel-style mobile configurator referenced by the client.

2. FIRST ACTION: AUDIT THE EXISTING PROJECT

Before changing code:

Inspect the complete repository.

Identify:

framework

package manager

Three.js / React Three Fiber usage

state-management approach

current configurator implementation

existing 3D model loader

existing WordPress integration

existing WooCommerce integration

upload handling

pricing implementation

responsive/mobile implementation

Run the existing project.

Check build/lint/type errors.

Determine what already works.

Reuse working architecture instead of replacing it.

Create a concise implementation plan internally and then execute it.

Do not stop after analysis.

Proceed with implementation unless there is a genuine external blocker such as missing credentials or an inaccessible external service.

3. PRODUCT MODELS

The client supplied three STL models:

Modelisateur1m.stl

Modelisateur240mm.stl

Modelisateur320mm.stl

The requested customer-facing product sizes are:

25 cm

35 cm

120 cm

IMPORTANT:

Do NOT blindly assume which STL corresponds to which commercial size.

Inspect the actual STL dimensions/bounding boxes.

Determine their real dimensions and document the mapping.

If the physical model dimensions do not exactly correspond with the commercial labels, keep the customer-facing labels defined by the client while maintaining a clear internal model mapping.

Do not silently distort geometry merely to force the numbers to match.

4. WEB-OPTIMIZED 3D ASSETS

STL should not remain the preferred runtime production format if a more efficient web asset pipeline is possible.

Prepare optimized GLB/GLTF assets where appropriate.

Requirements:

preserve geometry accurately

preserve proportions

correct orientation

correct pivot/origin

sensible scale

optimize file size

remove unnecessary geometry/data

calculate proper normals

ensure clean lighting response

ensure the three variants render consistently

Use lazy loading/preloading appropriately.

Do not repeatedly reload models when the user changes normal configuration options.

5. CORE CONFIGURATOR

Build a polished interactive 3D product configurator.

The 3D scene must include:

product model

appropriate camera

sensible orbit/interaction controls

realistic but performant lighting

shadows where appropriate

professional product presentation

smooth visual transitions

responsive canvas sizing

loading state

error/fallback state

The user must be able to inspect the product comfortably without losing the intended product presentation.

Prevent awkward camera positions or the product disappearing off-screen.

Mobile camera framing must be handled separately where necessary.

6. CENTRAL CONFIGURATION STATE

Create one predictable central configuration state.

Suggested shape conceptually:

configuration = {
country,
size,
environmentMode,
lightEnabled,
powerType,
customText,
textSettings,
uploadedArtwork,
price,
...
}

Do not scatter business state across unrelated components.

Every UI control, 3D renderer change, cart payload, summary, and WooCommerce integration should derive from the same source of truth.

Avoid race conditions and inconsistent state combinations.

7. COUNTRY / SIGN DESIGN SYSTEM

The client requires country selection that changes the visual design/colors of the lightbox.

Countries:

Germany

Primary requested style:

yellow

black

Netherlands / Holland

Primary requested style:

blue

white

Switzerland

Primary requested style:

black

white

The client also provided reference images showing the target visual/color direction.

Implement each design as a proper reusable theme/configuration rather than hardcoding random colors across components.

Example concept:

countryThemes = {
germany: {...},
netherlands: {...},
switzerland: {...}
}

The theme should be capable of controlling where relevant:

face/background color

border/frame color

lettering

secondary accents

illuminated appearance

Do not guess regulatory/legal requirements.

Use the supplied references and project assets as the main design source.

Keep colors centralized so they can be adjusted easily after client feedback.

8. SIZE SELECTION

Required options:

25 cm

35 cm

120 cm

Changing size must:

select the correct product/model variant

preserve the other valid configuration state

keep camera framing correct

update WooCommerce configuration

update pricing if pricing rules exist in WooCommerce/project data

Do NOT invent prices.

Use existing WooCommerce product/variation/add-on pricing or existing project pricing rules.

If no pricing rules are available yet, architect pricing so values can be connected later without rewriting the configurator.

9. DAY / NIGHT ENVIRONMENT MODE

Implement:

Day mode

Night mode

This is not simply changing the page background.

The complete 3D presentation should react appropriately.

Day mode should provide:

brighter environment

product clearly readable

natural non-illuminated visual context

Night mode should provide:

darker environment

strong visibility of the illuminated sign

believable light emission/glow

readable UI

Transitions should be smooth and performant.

10. LIGHT ON / OFF

Implement a separate:

Light ON

Light OFF

control.

This must work independently from day/night.

Examples:

Night + light ON = illuminated product in dark environment.

Night + light OFF = dark environment with product illumination disabled.

Day + light ON = visible light/emissive effect appropriate for daylight.

Day + light OFF = standard material appearance.

Use proper material/emissive behavior rather than a cheap fullscreen glow effect.

Avoid excessive bloom.

11. POWER OPTION

Required options:

Battery powered

Plug-in / cable

When Battery is selected:

cable should not be visible

When Plug-in is selected:

cable should appear visually in the 3D presentation

The cable must feel physically connected to the product rather than floating randomly.

If a cable model already exists, reuse it.

Otherwise create/use the simplest appropriate geometry or supplied asset while keeping the result realistic and performant.

Preserve the selected power option in the order configuration.

12. CUSTOM TEXT SYSTEM

The client explicitly wants customers to enter custom text.

Support:

single-line text

sentences

multiple words

manual line breaks

multiple lines

adaptive text fitting

adjustable font size

The client specifically asked whether a customer can enter something such as a five-word sentence and create a new line manually.

This must work.

Implement a robust text layout engine.

Requirements:

live preview

preserve newline characters

multiline alignment

maximum printable bounds

prevent text from overflowing outside the sign

automatic scaling when appropriate

optional manual font-size adjustment

sensible min/max font sizes

readable UX

mobile keyboard friendly

If a character/word limit is required, centralize it as configuration.

Do NOT invent an arbitrary restrictive character limit unless the current product/business rules define one.

The UI should make text constraints clear to the customer.

13. TEXT RENDERING ON THE 3D PRODUCT

Text should appear naturally on the intended product/sign face.

Implement whichever technique best matches the current architecture:

CanvasTexture

dynamic texture

SVG texture

Troika text

another performant Three.js-compatible approach

Priorities:

correct appearance

sharp text

multiline support

efficient updating

correct scaling

correct UV/placement

mobile performance

Avoid creating expensive new textures every render frame.

Dispose replaced Three.js resources correctly.

14. FILE / ARTWORK UPLOAD

The client wants users to upload their artwork.

The discussion specifically mentioned:

JPG

PDF

Implement a user-friendly upload workflow.

At minimum:

JPG/JPEG support

PDF support

PNG may also be supported if the existing project already supports it or it improves the workflow, but do not remove JPG/PDF support.

Requirements:

drag/drop where appropriate

file picker

visible filename

loading state

invalid-file feedback

file-size validation

replace file

remove file

preview where technically possible

preserve upload/configuration data through cart/checkout

For raster images:

render the artwork onto the appropriate sign surface

For PDF:

Determine the intended production workflow from the existing code.

If PDF artwork cannot be rendered directly as a Three.js texture reliably, use an appropriate browser-safe preview strategy such as rendering the first page for preview while preserving the original PDF for the WooCommerce order.

Do not discard the original customer file.

15. ARTWORK PLACEMENT

If the architecture supports artwork preview directly on the sign, provide controlled positioning.

At minimum ensure:

correct aspect ratio

no uncontrolled stretching

sensible fit/contain behavior

printable area boundaries

If drag/move/resize functionality is already present or easily supported safely, finish it properly.

Do not introduce a complicated graphic design editor unless needed by the agreed client scope.

16. CONFIGURATION SUMMARY

Provide a concise live summary containing relevant options such as:

country

size

power option

text

uploaded filename

relevant pricing

The summary should update from central configuration state.

It should also be useful as the source for the WooCommerce cart metadata.

17. WOOCOMMERCE INTEGRATION

This is CRITICAL.

The client already has WooCommerce.

Do not replace the store or payment system.

The configurator needs to integrate with the existing WooCommerce product/cart/checkout process.

The configured product must be capable of moving through:

Configurator
→ Add to Cart
→ Cart
→ Checkout
→ Order

without losing customization information.

18. DATA THAT MUST REACH WOOCOMMERCE

Preserve all applicable selections:

country/design

selected size

battery or plug-in

light-related product selection if it has commercial significance

custom text

text line breaks

font-size setting when applicable

uploaded file reference

uploaded original file

configuration identifier

calculated/final price where applicable

Day/night may be only a visualization control and does not necessarily need to become order metadata unless the existing business logic treats it as an order option.

Make that distinction cleanly.

19. WOOCOMMERCE CART ITEM DATA

Implement a robust cart payload.

The customer's selected customization should be visible in an understandable way in:

cart

checkout

WooCommerce admin order

Do not expose giant JSON blobs to the customer.

Human-readable fields should be shown.

A structured internal payload can additionally be stored if useful.

Ensure separate custom configurations do not accidentally merge into one cart line when they represent different personalization.

Use an appropriate unique configuration/cart-item key.

20. UPLOADED FILE + WOOCOMMERCE

The uploaded customer artwork must survive the purchasing flow.

Requirements:

securely store/upload the original file

attach/reference it to the cart item

preserve it into the final WooCommerce order

make it accessible to the store owner from the order/admin workflow

Do not rely solely on temporary browser memory or a blob URL.

Validate:

MIME type

extension

file size

upload errors

Sanitize filenames.

Do not permit arbitrary executable file uploads.

21. PRICE HANDLING

The client expects the final selected configuration to pass correctly into WooCommerce.

However, do NOT invent product pricing.

Inspect:

WooCommerce product

variations

attributes

current add-on pricing

repository config

API responses

Use the store as the source of truth where possible.

If options affect price, implement deterministic calculations and server-side validation where possible.

Do not trust a client-side price sent from JavaScript without validation.

Prevent customers from modifying the cart payload to manipulate pricing.

22. WORDPRESS INTEGRATION ARCHITECTURE

Inspect the existing integration before selecting an approach.

Possible appropriate approaches include:

WordPress plugin

shortcode

Gutenberg block

WooCommerce product-page hook

bundled React application mounted into a WordPress container

custom REST endpoint

AJAX handler

Use the least invasive maintainable approach for the existing project.

The final configurator should be easy to mount on the client's current product page.

Avoid requiring the client to replace their existing WordPress theme.

Avoid unnecessary global CSS.

Namespace styles/classes to minimize conflicts.

23. SECURITY

Treat WordPress/WooCommerce integration as production software.

Implement or verify:

nonce/CSRF protection

permission checks

upload validation

MIME validation

filename sanitization

input sanitization

output escaping

no secrets embedded in frontend code

safe API endpoints

price validation

safe order metadata

no arbitrary file execution

no unsafe HTML rendering from custom text

Never trust client-side values for sensitive order logic.

24. MOBILE EXPERIENCE

Mobile optimization is explicitly part of the paid scope.

Do not treat it as an afterthought.

Test at realistic widths including approximately:

320px

360px

375px

390px

414px

tablet widths

Mobile should provide:

large usable 3D preview

no horizontal overflow

touch-friendly controls

logical option grouping

readable labels

comfortable spacing

fixed/sticky action area only if helpful

smooth scrolling

proper canvas resize

proper camera framing

no accidental page zoom problems

no controls hidden behind browser UI

The design should feel like a real mobile product configurator, not a desktop layout shrunk down.

25. DESKTOP UX

Desktop should use the available space efficiently.

Preferred conceptual layout:

3D Preview | Configuration Panel

or another layout consistent with the current implementation.

Keep the product visually dominant.

Avoid giant forms and excessive empty space.

Use clear sections such as:

Design

Size

Power

Lighting

Personalization

Upload

Order

26. UI QUALITY

Aim for:

modern

minimal

premium

visually clean

ecommerce-friendly

responsive

compact controls

consistent radii

consistent spacing

strong hierarchy

subtle transitions

Avoid:

excessive gradients

giant shadows

clutter

unnecessary cards inside cards

developer-looking debug UI

raw HTML inputs without styling

giant headings

layout shifts

27. PERFORMANCE

This configurator must perform well on mobile.

Audit and optimize:

model size

texture size

texture resolution

render loop

DPR

shadows

post-processing

event handlers

React renders

asset loading

memory disposal

Recommended principles:

cap devicePixelRatio where appropriate

do not render expensive effects unnecessarily

lazy load large assets

preload essential assets

cache models

reuse materials/textures where possible

dispose removed resources

debounce expensive dynamic texture regeneration

avoid React rerenders during every Three.js frame

Do not trade usability for tiny visual effects.

28. ACCESSIBILITY / BASIC UX

Implement reasonable ecommerce accessibility:

proper labels

keyboard-accessible controls

visible selected states

good contrast

readable error messages

button states

disabled/loading states

focus styles

Do not rely exclusively on color to indicate selected options.

29. ERROR HANDLING

Handle gracefully:

model failing to load

upload failing

unsupported file

oversized file

WooCommerce API failure

add-to-cart failure

unavailable price

invalid configuration

slow network

Never leave the user staring at a frozen spinner.

Provide useful recovery actions.

30. LOADING EXPERIENCE

Create polished loading states for:

initial application

3D models

uploaded artwork

PDF preview/conversion if applicable

WooCommerce cart request

Avoid blocking the entire configurator when only one operation is loading.

31. STATE PERSISTENCE

If appropriate for the current architecture, preserve configuration during normal page interactions.

Useful options:

URL state

local/session storage

existing app state persistence

Do not store large customer-upload files unnecessarily in localStorage.

Ensure persisted state cannot create invalid configurations after deployments.

32. RESET

Provide a clean reset/default configuration mechanism.

Reset should restore:

default country

default size

power mode

lighting state

custom text

uploaded artwork

custom text settings

Avoid stale Three.js textures/resources after reset.

33. QUALITY ASSURANCE MATRIX

Before declaring completion, test combinations across:

Countries:

Germany

Netherlands

Switzerland

Sizes:

25 cm

35 cm

120 cm

Lighting:

Day

Night

Light ON

Light OFF

Power:

Battery

Plug-in

Personalization:

short text

five-word sentence

multiline text

manually inserted newline

small font

large font

empty text

Uploads:

JPG

JPEG

PDF

invalid file

oversized file if limits exist

replace file

remove file

WooCommerce:

add default configuration

add customized configuration

add two different configurations

cart

checkout

final order metadata

Devices:

desktop

tablet

iPhone-size viewport

Android-size viewport

34. BROWSER TESTING

At minimum verify major functionality in:

Chrome/Chromium

Safari/WebKit

Firefox where practical

Pay particular attention to:

WebGL

file input

touch events

dynamic textures

PDF preview

WooCommerce request behavior

35. DO NOT BREAK EXISTING FUNCTIONALITY

Preserve anything currently working unless it conflicts directly with the agreed scope.

Do not:

perform broad unrelated refactors

rename everything unnecessarily

replace stable libraries just for preference

change WordPress theme behavior unrelated to configurator

touch payment gateways

modify live transaction settings

expose/order payment information

change unrelated WooCommerce products

The integration scope is the configurator/product purchasing flow, not store administration or payment-provider configuration.

36. DEVELOPMENT PRIORITY

Work in this order:

P0 — Essential

project runs

models render

country styles

sizes

day/night

light on/off

battery/cable

custom text

multiline text

uploads

mobile

WooCommerce add-to-cart

checkout metadata

P1 — Production quality

performance

validation

error states

UI polish

loading states

security

browser/device testing

P2 — Nice polish

subtle transitions

improved visual realism

refined camera animations

minor UX enhancements

Do not spend hours polishing P2 while P0 functionality is incomplete.

37. TIMELINE TARGET

The internal target is to have a complete functional review build ready by August 18.

Development sequence:

August 15

Foundation:

audit repo

models

Three.js scene

product structure

country architecture

WooCommerce architecture

August 16

Core configuration:

country designs

sizes

day/night

light on/off

battery/cable

August 17

Personalization + commerce:

custom text

multiline

font sizing

JPG/PDF upload

WooCommerce cart/checkout integration

August 18

Production pass:

mobile

performance

QA

compatibility

polish

client review build

Do not hardcode dates into the application.

This is only implementation priority.

38. ACCEPTANCE CRITERIA

Do not mark this project complete until the following workflow works:

Customer opens the existing WooCommerce product page.

Configurator loads successfully.

3D product appears.

Customer chooses Germany, Netherlands, or Switzerland.

3D design updates.

Customer chooses 25 / 35 / 120 cm.

Correct product/model configuration loads.

Customer switches Day/Night.

Customer turns product light ON/OFF.

Customer chooses Battery or Plug-in.

Cable appears only for Plug-in.

Customer enters custom text.

Text appears live on the product.

Customer can enter multiple words.

Customer can manually insert a line break.

Customer can adjust font size.

Text remains within valid product bounds.

Customer can upload JPG/JPEG.

Customer can upload PDF.

Upload is represented/preserved correctly.

UI works comfortably on mobile.

Customer clicks Add to Cart.

WooCommerce receives the correct configuration.

Cart displays meaningful configuration information.

Checkout preserves the configuration.

Order admin preserves the configuration and uploaded artwork.

Price comes from valid store/configuration logic rather than an arbitrary frontend value.

No major console errors occur.

No build/type/lint blockers remain.

Production build succeeds.

39. CODE QUALITY

Keep implementation maintainable.

Prefer:

small focused components

reusable hooks/utilities

typed configuration models where TypeScript is available

centralized constants

centralized country/theme configuration

clear WooCommerce service layer

clean separation between UI, 3D scene, business state, and commerce integration

Avoid a massive single component.

Add comments only where the logic is non-obvious.

Do not create documentation comments for trivial code.

40. TESTING

Add automated tests for business-critical pure logic where the project stack supports them.

Useful targets:

configuration state

price calculation

text normalization

cart payload generation

country mapping

model mapping

validation

Do not create brittle screenshot tests simply to increase test count.

Also manually exercise the complete configurator.

41. FINAL VERIFICATION

When implementation is complete:

Run the appropriate commands for the repository, for example:

install

lint

typecheck

tests

production build

Fix all errors caused by this work.

Inspect browser console.

Check network requests.

Check mobile layout.

Check WooCommerce payloads.

Check Three.js memory/resource lifecycle where practical.

42. FINAL RESPONSE FORMAT

At the end, give me a concise engineering report containing:

Completed

Everything implemented.

Existing functionality reused

What was already present and preserved.

WooCommerce integration

How product configuration flows into cart/checkout/order.

3D model mapping

The actual dimensions discovered for each STL and the final mapping to 25/35/120 cm.

Upload flow

How JPG/PDF files are handled and preserved.

Mobile

What was changed for mobile/tablet.

Performance

Optimizations applied.

Security

Validation/security measures applied.

Tests

Commands/tests run and outcomes.

Remaining blockers

Only genuine external blockers such as missing WordPress credentials, production endpoint access, or unspecified store pricing.

Files changed

List the important files/modules modified.

IMPORTANT EXECUTION RULES

Do not merely tell me what should be implemented.

Actually inspect the repository and implement it.

Do not stop after creating TODOs.

Do not return placeholder components when production functionality can be completed.

Do not use mock WooCommerce responses if a working integration already exists.

Do not invent pricing.

Do not assume STL size mapping without inspecting model dimensions.

Do not remove functionality already present.

Do not modify unrelated parts of the store.

Do not touch payment gateway credentials or transactions.

When an architectural decision is uncertain, inspect the repository and choose the safest solution consistent with the current codebase.

Prioritize a complete working customer flow over theoretical perfection.

The final result should be something I can confidently demonstrate to the client as the complete first functional version of his PEZI 3D lightbox configurator.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/58766d7f-84f3-4d21-8cd3-3dc38f471b26).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitLab and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Production

Canonical package manager: **npm** (`package-lock.json`). `bun.lock` is kept for Lovable compatibility — do not delete it. Run local and CI commands with npm.

### Local development

```sh
npm i
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

App: `http://localhost:3000` (Lovable/Vite sandbox may bind a different port).

### Environment variables (names only)

Set on **Vercel / server runtime**, never in client-prefixed `VITE_*` keys.

| Name | Required | Role |
| --- | --- | --- |
| `WOO_BASE_URL` | Optional | WordPress origin. Defaults to `https://pezi.fr`. |
| `WOO_PRODUCT_ID` | Optional | Fallback product (Grande). Inspected default: `11528`. |
| `WOO_PRODUCT_S25_ID` / `S35` / `S120` | Optional | Override size → product mapping. |
| `WOO_VARIATION_S25_ID` / `S35` / `S120` | Optional | Fallback variation if power-specific ids are unset. |
| `WOO_VARIATION_S25_BATTERY_ID` / `WOO_VARIATION_S25_PLUG_ID` (and S35/S120) | Optional | Override Portable / À brancher variations. |
| `WOO_CONSUMER_KEY` / `WOO_CONSUMER_SECRET` | Optional | Unused by the default plugin cart/upload path. Leave unset unless you later call Woo REST as a logged-in application. |
| `PEZI_PLUGIN_SECRET` | Recommended in production | Same value as **Settings → PEZI Configurator → Shared secret**. Server-only. |

Do not put consumer secrets or the plugin secret in the browser bundle.

Inspected pezi.fr mapping (Store API, 17 Aug 2026) lives in `src/config/catalog.ts` and the WordPress plugin defaults. Size is a **separate product**; power is the `Alimentation` variation (`Portable` / `À brancher`). Mega (`120 cm`, product `11611`) has no power variation.

### 3D assets

Source STLs at the repo root were measured and converted with `node scripts/convert-stl-to-glb.mjs`.

| Commercial label | Source STL | Runtime GLB | Measured bounds (mm) |
| --- | --- | --- | --- |
| 25 cm | `Modelisateur240mm.stl` | `/models/modelisateur240mm.glb` | 60 × 240 × 50 |
| 35 cm | `Modelisateur320mm.stl` | `/models/modelisateur320mm.glb` | 90 × 320 × 50 |
| 120 cm | `Modelisateur1m.stl` | `/models/modelisateur1m.glb` | 450 × 1000 × 450 |

Commercial labels stay as the client defined them. Scene scale is normalized in `src/config/sizes.ts`; GLBs are cached/preloaded and not reloaded when text or colour changes.

### WooCommerce integration

Configurator → `addConfiguredItemToCart` (TanStack server function) → `POST {WOO_BASE_URL}/wp-json/pezi/v1/cart/add` → one-time `?pezi_add=` restore URL on the shop → one WooCommerce line **per lamp** with personalisation metadata → Cart → Checkout → Order.

Prices always come from the public Store API / WooCommerce. The browser never sends an amount. Quantity discounts already configured on the shop apply in the cart.

If the plugin is not installed, Add to Cart fails with a clear message. The studio still runs.

### WordPress integration

Plugin path: `wordpress/pezi-configurator/` (see that folder’s README).

- Shortcode: `[pezi_lightbox_configurator]`
- Optional automatic iframe on mapped product pages
- Three.js is **not** enqueued site-wide
- CSS is isolated in the iframe

### Artwork flow

1. Client validates MIME, extension, size, and filename.
2. Preview: raster as blob URL; PDF first page via PDF.js (PDF.js worker loaded from the bundled module).
3. Original file posted server-side to `/wp-json/pezi/v1/artwork`.
4. Plugin stores a **private** Media Library attachment and returns `pezi-att:{id}`.
5. Cart/order show `Artwork: filename.pdf` and an admin link to the original.

Blob URLs are preview-only and never the order record.

### Deployment

Vercel hosts the studio (this repository). WooCommerce stays on pezi.fr. A successful Vercel build does **not** mean Add to Cart works: the WordPress plugin must be installed and product ids confirmed. Do not store secrets in git.

The current live Vercel deployment is **not** updated by this work (no push).

---

## Author & maintainer

**Enis Gjini** — Full-Stack Engineer & founder of [ANEN Builds](https://anenbuilds.com)  
Kosovo · Available worldwide

I build software for products that don't fit into templates — real-time 3D configurators, custom commerce platforms, business software and AI-powered tools — from the first interface to the infrastructure behind it.

**PEZI Lightbox Studio** is part of my project portfolio. It is built with React, Three.js, Vite, Tailwind, TypeScript. See [AUTHOR.md](AUTHOR.md) for my full profile.

[GitHub](https://github.com/enisgjinii) · [Portfolio](https://enis-gjini.framer.website/) · [ANEN Builds](https://anenbuilds.com) · [LinkedIn](https://linkedin.com/in/enisgjinii) · [hello@enis.dev](mailto:hello@enis.dev)
