# PEZI lightbox road-sign colour standards

Decorative PEZI lightboxes are **not certified physical traffic signs**. This document records the **official conventions** used as design references, and the **digital sRGB approximations** used by the configurator. HEX values are **not** official legal conversions unless a standard itself publishes that sRGB value (none of the sources below do).

Customer UI must not show DIN, NEN, TLP, SSV, or RAL strings. Those belong here and in `src/config/countryThemes.ts` metadata only.

Source of truth for live preview + swatches: `COUNTRY_THEMES` in `src/config/countryThemes.ts`. Do not copy HEX into components.

Day/Night must never swap country identity colours. Environment lighting, Neutral tone-mapping exposure, lamp fill, and emissive **intensity** may change; `face` / `frame` / `lettering` must not.

---

## Official reference vs digital approximation

| Layer | What it is | What it is not |
| --- | --- | --- |
| **Official reference** | Legal sign identity (geometry, colour *roles*, named traffic palettes) from StVO, RVV, SSV, DIN EN 12899-1, TLP VZ, NEN 3381, ASTRA. | An sRGB HEX, a CSS colour, a Three.js material. |
| **Digital approximation** | sRGB HEX chosen so a CanvasTexture + Three.js preview reads as that sign family on a typical display. | A certified RAL conversion, a retroreflective chromaticity, a production recipe. |

DIN EN 12899-1 and NEN 3381 specify **CIE chromaticity / retroreflection classes** for sheeting, not 8-bit sRGB. RAL Classic names (Verkehrsgelb, Verkehrsblau, …) are **palette labels** used in production practice. RAL itself is a physical colour system; published HEX charts on the web are third-party estimates.

Language used in this project: *digital/sRGB approximation, based on official conventions.*

---

## Germany

### Official reference

- **Sign:** StVO Anlage 3 Abschnitt 2 **Zeichen 310 — Ortstafel Vorderseite** (start of a built-up area). Counterpart: Zeichen 311 Rückseite.
- **Primary source:** [StVO Anlage 3](https://www.gesetze-im-internet.de/stvo_2013/anlage_3.html) (Zeichen 310 / 311). The statute identifies the sign; it does not publish sRGB.
- **Appearance convention:** yellow rectangular face, **black** place-name lettering, **black** border.
- **Production/technical:** **DIN EN 12899-1** (fixed, vertical road traffic signs — chromaticity and retroreflection, not HEX). German implementation for federal-grade manufacturing: **TLP VZ** and **ZTV VZ** (BMV / BASt practice; RAL-Gütezeichen / CE alongside EN 12899-1).
- **Named palettes (names only):** RAL 1023 Verkehrsgelb (face), RAL 9017 Verkehrsschwarz (lettering/border). These names are **not** HEX values.

### Digital approximation (live theme)

`COUNTRY_THEMES.germany` — `authenticity: "official-inspired"`.

| Token | HEX | Role |
| --- | --- | --- |
| face | `#f6b800` | Yellow sign field |
| frame | `#1a1a1a` | Border / housing |
| lettering | `#1a1a1a` | Town name |
| accent | `#1a1a1a` | Inner keyline |
| emissive | `#f0c014` | Lamp fill (same family, not a second identity) |
| emissiveIntensity | `0.88` | Relative glow scale |

`#f6b800` is a chromatic traffic-yellow **preview** (hue toward Verkehrsgelb, not cream or lemon-white). It is **not** “the official conversion of RAL 1023”. Common unofficial RAL 1023 charts disagree (`#f7ba0b`, `#fad201`, …); none are used as a legal mapping here.

---

## Netherlands

### Official reference

- **Sign:** RVV 1990 Bijlage 1 Hoofdstuk H, **bord H1 — Bebouwde kom** (H2 = einde bebouwde kom).
- **Primary sources:** [RVV 1990](https://wetten.overheid.nl/BWBR0004825) (board catalogue); [Uitvoeringsvoorschriften BABW inzake verkeerstekens](https://wetten.overheid.nl/BWBR0009104) (placement; **NEN 3381** as the execution standard for permanent boards).
- **Appearance convention:** **blue** rectangular face, **white** place-name lettering (H1). Technical colour/retroreflection lives in **NEN 3381** (aligned with NEN-EN 12899-1), not in an sRGB table in the RVV.
- **Named palettes (names only):** RAL 5017 Verkehrsblau, RAL 9016 Verkehrsweiß.

### Digital approximation (live theme)

`COUNTRY_THEMES.netherlands` — `authenticity: "official-inspired"`.

| Token | HEX | Role |
| --- | --- | --- |
| face | `#125ea5` | Blue sign field |
| frame | `#ffffff` | Border |
| lettering | `#ffffff` | Town name |
| accent | `#ffffff` | Inner keyline |
| emissive | `#2a76c4` | Lamp fill in the same blue family |
| emissiveIntensity | `0.78` | Relative glow scale |

**Audit of previous `#1a4fd6`:** that value was a generic royal/electric blue (too purple, too saturated) compared with Dutch H1 boards, which read as medium-deep **traffic blue** with a slight cyan bias. `#125ea5` is the screen preview for that family. Typical unofficial RAL 5017 charts (`#005b8c`, `#063971`) are darker/teal paint chips; using them literally would under-represent an illuminated H1 board. **Not a legal RAL conversion.**

---

## Switzerland — critical distinction

Official Swiss town-entry is **not** black background + white text.

### Official reference (SSV / ASTRA)

**Primary source:** Signalisationsverordnung **SSV (SR 741.21) Art. 50 Ortschaftstafeln**. Annex 2 defines signals **4.27–4.30**. ASTRA is the federal roads office responsible for national signalling practice.

Art. 50 Abs. 1 (as in force in the SSV text) states, in substance:

- **Main roads (Hauptstrassen):** Ortschaftstafeln with **white lettering on blue** — `4.27` Ortsbeginn / `4.28` Ortsende auf Hauptstrassen.
- **Secondary roads (Nebenstrassen):** Ortschaftstafeln with **black lettering on white** — `4.29` Ortsbeginn / `4.30` Ortsende auf Nebenstrassen.
- Motorways/expressways do not use Ortschaftstafeln.

Public text: [Fedlex SR 741.21](https://www.fedlex.admin.ch/eli/cc/1979/2080_2080_2080/de). Innerorts begins at 4.27 or 4.29 (Art. 1 Abs. 4 SSV).

### Official digital *sketches* (not live)

Exported as `SWISS_OFFICIAL_SIGN_VARIANTS` for documentation and tests. **Not** wired to customer UI or the 3D preview.

| Variant | Signal | face | frame | lettering | accent | emissive |
| --- | --- | --- | --- | --- | --- | --- |
| Main road | 4.27 | `#10508e` | `#ffffff` | `#ffffff` | `#ffffff` | `#2a6cb0` |
| Secondary | 4.29 | `#f5f5f0` | `#1a1a1a` | `#1a1a1a` | `#1a1a1a` | `#ecece8` |

These HEX values are sRGB previews of the **official colour roles**. Palette names RAL 5017 / 9016 / 9017 are labels only.

### Current PEZI Switzerland theme (live)

The client brief and earlier PEZI reference are **black face / white lettering**. That look is **kept**. It is labelled `authenticity: "client-inspired"` and must not be described as official SSV town-entry.

`COUNTRY_THEMES.switzerland`:

| Token | HEX | Role |
| --- | --- | --- |
| face | `#111111` | Client black field |
| frame | `#ffffff` | Border |
| lettering | `#ffffff` | Lettering |
| accent | `#ffffff` | Inner keyline |
| emissive | `#dcdcdc` | Cool lamp fill |
| emissiveIntensity | `0.72` | Relative glow scale |

Do not silently switch the live Switzerland option to blue.

---

## Digital colour table (actual live values)

Copied from `COUNTRY_THEMES` at the time this document was written. If code and this table diverge, **code wins**; update this file.

| Country | authenticity | face | frame | lettering | accent | emissive | emissiveIntensity |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Germany | official-inspired | `#f6b800` | `#1a1a1a` | `#1a1a1a` | `#1a1a1a` | `#f0c014` | 0.88 |
| Netherlands | official-inspired | `#125ea5` | `#ffffff` | `#ffffff` | `#ffffff` | `#2a76c4` | 0.78 |
| Switzerland | **client-inspired** | `#111111` | `#ffffff` | `#ffffff` | `#ffffff` | `#dcdcdc` | 0.72 |

---

## Three.js colour pipeline

Implemented in `src/lib/configurator/colorPipeline.ts`, applied from `Scene.tsx` and `signTexture.ts`.

| Setting | Value | Why |
| --- | --- | --- |
| Canvas 2D fills | sRGB HEX from `COUNTRY_THEMES` | Authoring space for sign graphics |
| `CanvasTexture.colorSpace` | `THREE.SRGBColorSpace` | Decode the canvas as sRGB into linear working space |
| `mesh.color` / `mesh.emissive` | `#ffffff` multipliers | Palette lives in the texture; do not multiply by `face` twice |
| `renderer.outputColorSpace` | `THREE.SRGBColorSpace` | Encode back to display sRGB |
| `renderer.toneMapping` | `THREE.NeutralToneMapping` | ACES Filmic shifts yellow toward white and pushes saturated blue toward neon |
| `toneMappingExposure` | `1` | Do not darken HEX to compensate for ACES |
| Day/Night | Lights, fog, bloom intensity, **emissive intensity** | Identity HEX unchanged |

If a colour looks wrong in the preview, fix **colour space / tone mapping / lighting**, not a compensatory HEX.

---

## Sources (primary preferred)

1. Germany: StVO 2013 Anlage 3, Zeichen 310/311 — [gesetze-im-internet.de](https://www.gesetze-im-internet.de/stvo_2013/anlage_3.html)
2. Germany: DIN EN 12899-1; TLP VZ / ZTV VZ (FGSV / BMV); RAL Gütegemeinschaft Verkehrszeichen practice
3. Netherlands: RVV 1990 Bijlage 1 H1/H2 — [wetten.overheid.nl/BWBR0004825](https://wetten.overheid.nl/BWBR0004825)
4. Netherlands: Uitvoeringsvoorschriften BABW — [wetten.overheid.nl/BWBR0009104](https://wetten.overheid.nl/BWBR0009104) (NEN 3381)
5. Switzerland: SSV SR 741.21 Art. 50 and Art. 1 Abs. 4 — [Fedlex](https://www.fedlex.admin.ch/eli/cc/1979/2080_2080_2080/de)
6. Switzerland: ASTRA signalling overview — [astra.admin.ch](https://www.astra.admin.ch/de/signale)

Paywalled texts (full DIN EN 12899-1, NEN 3381:2020 colour tables) were **not** reverse-engineered into HEX. This project uses them as **named technical references** only.

---

## Client decision (optional)

Keep live Switzerland as black/white **unless** the client asks to offer official SSV 4.27 (blue/white) and/or 4.29 (white/black) as additional catalog options. Those palettes are already documented in `SWISS_OFFICIAL_SIGN_VARIANTS` and must not replace the client theme silently.
