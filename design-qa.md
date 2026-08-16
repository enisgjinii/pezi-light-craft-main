# Lamp panel sidebar redesign QA

## Comparison target

- Source visual truth: `/var/folders/h8/4998kk_55f7fvl23rz2ssg780000gn/T/codex-clipboard-0ec4aa73-40d1-46e1-8879-639adb450725.png`
- Source dimensions: 768 x 1328 pixels.
- Intended implementation: active `/` route, lamp-panel section in `src/components/configurator/ConfigPanel.tsx`.
- Intended comparison state: narrow sidebar, three lamps, first card expanded, German locale, warm light theme.
- Intended viewport: 390 CSS pixels wide at device scale factor 1.
- Implementation screenshot: unavailable.
- Density normalization: not performed because no browser-rendered implementation capture was available.

## Source-state findings addressed

- Dense gray expanded card did not visually belong to the warm PEZI sidebar.
- Default blue HeroUI selected state conflicted with the clay accent palette.
- Panel title, size, and action controls competed in one wrapping row.
- Expanded controls lacked a clear editing hierarchy and visible text-field labels.
- Icon-only actions needed larger touch targets and clearer accessible names.
- Multi-panel summary described only the mirrored top panel.
- Newly introduced sidebar labels needed complete localization.

## Implemented changes

- Warm paper, cream, clay, ink, and warm-border tokens scoped to the configurator.
- Compact panel cards with numbered badges, separate title and size metadata, and warm expanded state.
- Larger expand, reorder, and remove targets with focus-visible treatment.
- Grouped Design, Size, Custom text, character count, and Text size controls.
- Responsive wrapping and narrow-width rules for the 390 px sidebar.
- Localized stack, action, notice, and accessibility copy for all supported locales.
- Ordered per-panel configuration summary plus global power and artwork rows.
- Existing panel behavior, size constraints, uploads, 3D updates, and honest checkout gate preserved.

## Required fidelity surfaces

- Fonts and typography: code inspection confirms the existing Manrope, Work Sans, and sidebar hierarchy remain in use, but rendered weight, wrapping, and optical balance could not be visually verified.
- Spacing and layout rhythm: component and responsive CSS were inspected; rendered 390 px overflow, card height, and vertical rhythm could not be captured.
- Colors and visual tokens: warm scoped tokens are present in CSS and blue selected-state overrides were added; final computed browser colors could not be sampled.
- Image quality and asset fidelity: no image assets were introduced or changed by this sidebar-only task.
- Copy and content: new sidebar strings and accessible labels are localized; the ordered summary now represents every lamp.

## Interaction and accessibility checks

- Static inspection confirms expand/collapse, add, remove, reorder, design, size, text, and text-size handlers remain wired.
- `aria-expanded`, `aria-controls`, matching body IDs, visible labels, character counts, button labels, and focus-visible styles are present.
- Browser keyboard navigation, computed hit areas, hover/focus states, console errors, and primary interactions could not be tested without a controllable browser surface.

## Full-view comparison evidence

- Source screenshot opened and inspected.
- No browser-rendered implementation screenshot was available, so a normalized side-by-side comparison could not be produced.

## Focused-region comparison evidence

- Source lamp-panel region was inspected at full supplied resolution.
- Focused implementation evidence is unavailable for the same browser-capture reason.

## Comparison history

1. Initial source-state review identified warm-theme mismatch, dense card structure, weak hierarchy, small action targets, localization gaps, and an inaccurate top-panel-only summary.
2. The sidebar implementation was redesigned and the localization/summary review findings were corrected.
3. Post-fix visual comparison could not run because the in-app browser was not exposed as a controllable capture surface in this session.

## Remaining blocker

- Capture the active sidebar at 390 px with Panel 1 expanded, then compare it with the source screenshot in the same visual input.
- Test add, expand/collapse, allowed/disabled reorder actions, design/size selection, text input, language switching, focus states, and console output.
- Resolve any visible P0/P1/P2 differences before changing this report to passed.

## Final result

blocked
