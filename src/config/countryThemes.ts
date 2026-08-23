/**
 * Central country / sign design system.
 *
 * UI swatches and the 3D CanvasTexture both read these sRGB values. Do not copy
 * hex literals into components. HEX is a digital preview approximation, not a
 * legal conversion of RAL, DIN, NEN, TLP VZ, SSV, or IISR chromaticity coordinates.
 *
 * Day/Night never swaps these colours — only scene lighting, exposure, and
 * emissive intensity change. PEZI lightboxes are decorative/custom products,
 * not certified physical traffic signs.
 */

export type CountryId = "france" | "germany" | "netherlands" | "switzerland" | "spain";

export type RoadSignAuthenticity = "official-inspired" | "client-inspired";

export interface RoadSignReference {
  /** Official or client-facing sign name. Not shown in customer UI. */
  signName: string;
  jurisdiction: string;
  standardReferences: readonly string[];
  /** Named production palettes only (e.g. RAL 1023). Never a claimed HEX conversion. */
  paletteBasis: readonly string[];
  authenticity: RoadSignAuthenticity;
  note?: string;
}

/**
 * Proportional EB10-style band on the CanvasTexture.
 * Fractions of the shorter canvas edge so 25 / 35 / 120 cm stay related.
 * Digital preview only — not an official EB10 millimetre specification.
 */
export interface FaceBorderLayout {
  /** Cream gutter outside the red (fraction of the shorter canvas edge). */
  inset: number;
  /** Red stroke thickness (fraction of the shorter canvas edge). */
  strokeWidth: number;
  /** Gap between the inner red edge and printable text. */
  innerPad: number;
  /** Rounded-rect corner radius (fraction of the shorter canvas edge). */
  radius: number;
}

/**
 * France / PEZI framed look: thin red, inset so cream reads around the 3D housing.
 * Previous preview used inset 0.05 / stroke 0.11 — too flush and too chunky at 25 cm.
 */
export const FRANCE_FACE_BORDER_LAYOUT: FaceBorderLayout = {
  inset: 0.09,
  strokeWidth: 0.044,
  innerPad: 0.07,
  radius: 0.1,
};

/** Shared inset band geometry — each country supplies its own `faceBorder` colour. */
export const INSET_FACE_BORDER_LAYOUT: FaceBorderLayout = FRANCE_FACE_BORDER_LAYOUT;

export interface CountryTheme {
  id: CountryId;
  label: string;
  /** Sign face / background colour (sRGB preview) */
  face: string;
  /** Frame / housing colour (sRGB preview) */
  frame: string;
  /** Lettering colour (sRGB preview) */
  lettering: string;
  /** Secondary accent (inner keyline for countries without a face band) */
  accent: string;
  /**
   * Inset rounded-rect painted on the CanvasTexture (EB10-style).
   * Null: no distinctive inset band — DE/NL/CH keep their thin accent keyline.
   */
  faceBorder: string | null;
  /** Band proportions. Null wherever `faceBorder` is null. */
  faceBorderLayout: FaceBorderLayout | null;
  /** Fill-light colour when the lamp is on — related to the face, not a third identity */
  emissive: string;
  /** Emissive strength multiplier (0..1 relative scale) */
  emissiveIntensity: number;
  roadSignReference: RoadSignReference;
}

/** Documented official Swiss palettes — not the live PEZI Switzerland theme. */
export interface OfficialSignPalette {
  face: string;
  frame: string;
  lettering: string;
  accent: string;
  emissive: string;
  roadSignReference: RoadSignReference;
}

/** Digital near-black for traffic ink. Not a legal RAL 9017 conversion. */
const DIGITAL_TRAFFIC_INK = "#1a1a1a";
/** Digital white for traffic lettering / housing. Not a legal RAL 9016 conversion. */
const DIGITAL_TRAFFIC_WHITE = "#ffffff";
/** Warm cream face for illuminated PEZI acrylic. Not optical-white official EB10 paint. */
const DIGITAL_FACE_CREAM = "#f6eedc";
/** Digital traffic red for the EB10 inset band. Not a legal RAL 3020 conversion. */
const DIGITAL_TRAFFIC_RED = "#c81018";

export const COUNTRY_THEMES: Record<CountryId, CountryTheme> = {
  france: {
    id: "france",
    label: "France",
    // Warm cream matches the lit PEZI acrylic in the client photo more than #fff.
    face: DIGITAL_FACE_CREAM,
    frame: DIGITAL_TRAFFIC_WHITE,
    lettering: DIGITAL_TRAFFIC_INK,
    accent: DIGITAL_TRAFFIC_RED,
    faceBorder: DIGITAL_TRAFFIC_RED,
    faceBorderLayout: FRANCE_FACE_BORDER_LAYOUT,
    emissive: "#ffe9bb",
    emissiveIntensity: 0.66,
    roadSignReference: {
      signName: "EB10 — Entrée d'agglomération",
      jurisdiction: "France",
      standardReferences: [
        "IISR / Instruction interministérielle sur la signalisation routière (EB10)",
        "Arrêté du 24 novembre 1967 relatif à la signalisation des routes et des autoroutes",
        "EN 12899-1 (fixed vertical road-traffic signs; material class, not sRGB)",
      ],
      paletteBasis: ["RAL 3020 Traffic Red", "RAL 9016 Traffic White", "RAL 9017 Traffic Black"],
      authenticity: "official-inspired",
      note: "Cream face with a thin red inset border framed inside the white housing, black lettering. HEX is an sRGB/Three.js preview, not an official RAL conversion. The live face is a warm cream to match the illuminated PEZI product, not optical-white sheeting. Border proportions are a digital approximation, not official EB10 stroke millimetres.",
    },
  },
  germany: {
    id: "germany",
    label: "Germany",
    // Chromatic Verkehrsgelb-family yellow for Zeichen 310 — more orange than a
    // generic gold so it stays yellow under Neutral tone-mapping + lamp fill.
    // Housing matches the face so the whole box reads as one yellow volume.
    face: "#f6b800",
    frame: "#f6b800",
    lettering: DIGITAL_TRAFFIC_INK,
    accent: DIGITAL_TRAFFIC_INK,
    faceBorder: DIGITAL_TRAFFIC_INK,
    faceBorderLayout: INSET_FACE_BORDER_LAYOUT,
    emissive: "#f0c014",
    emissiveIntensity: 0.88,
    roadSignReference: {
      signName: "Zeichen 310 — Ortstafel Vorderseite",
      jurisdiction: "Germany",
      standardReferences: [
        "StVO Anlage 3 Abschnitt 2 (Zeichen 310 / 311)",
        "DIN EN 12899-1 (fixed vertical road-traffic signs; chromaticity, not sRGB)",
        "TLP VZ / ZTV VZ (German implementation of EN 12899-1)",
      ],
      paletteBasis: ["RAL 1023 Verkehrsgelb", "RAL 9017 Verkehrsschwarz"],
      authenticity: "official-inspired",
      note: "Yellow face and housing, black lettering, black border. HEX is an sRGB/Three.js preview, not an official RAL conversion.",
    },
  },
  netherlands: {
    id: "netherlands",
    label: "Netherlands",
    // Traffic-blue family for RVV H1. Previous #1a4fd6 was too royal/saturated
    // versus NEN/EN 12899 blue boards (slightly cyan, medium-deep).
    // Housing matches the face so the whole box reads as one blue volume.
    face: "#125ea5",
    frame: "#125ea5",
    lettering: DIGITAL_TRAFFIC_WHITE,
    accent: DIGITAL_TRAFFIC_WHITE,
    faceBorder: DIGITAL_TRAFFIC_WHITE,
    faceBorderLayout: INSET_FACE_BORDER_LAYOUT,
    emissive: "#2a76c4",
    emissiveIntensity: 0.78,
    roadSignReference: {
      signName: "Bord H1 — Bebouwde kom",
      jurisdiction: "Netherlands",
      standardReferences: [
        "RVV 1990 Bijlage 1 Hoofdstuk H (H1 / H2)",
        "Uitvoeringsvoorschriften BABW inzake verkeerstekens (NEN 3381)",
        "NEN 3381 / NEN-EN 12899-1 (colour and retroreflection; not sRGB)",
      ],
      paletteBasis: ["RAL 5017 Verkehrsblau", "RAL 9016 Verkehrsweiß"],
      authenticity: "official-inspired",
      note: "Blue face and housing, white lettering. HEX approximates H1 board appearance on screen; it is not a legal RAL 5017 conversion.",
    },
  },
  switzerland: {
    id: "switzerland",
    label: "Switzerland",
    // PEZI / client interpretation. Official SSV town-entry is not black/white.
    face: "#111111",
    frame: DIGITAL_TRAFFIC_WHITE,
    lettering: DIGITAL_TRAFFIC_WHITE,
    accent: DIGITAL_TRAFFIC_WHITE,
    faceBorder: DIGITAL_TRAFFIC_WHITE,
    faceBorderLayout: INSET_FACE_BORDER_LAYOUT,
    emissive: "#dcdcdc",
    emissiveIntensity: 0.72,
    roadSignReference: {
      signName: "PEZI Switzerland town-entry lightbox (client interpretation)",
      jurisdiction: "Switzerland (PEZI interpretation — not SSV 4.27 / 4.29)",
      standardReferences: [
        "SSV (SR 741.21) Art. 50 Ortschaftstafeln — official comparison only",
        "ASTRA signalling practice — official comparison only",
      ],
      paletteBasis: ["PEZI client black / white"],
      authenticity: "client-inspired",
      note: "Black face with white lettering is a PEZI/client look, not official Swiss town-entry. Official Hauptstrasse is white on blue (4.27); Nebenstrasse is black on white (4.29). See SWISS_OFFICIAL_SIGN_VARIANTS.",
    },
  },
  spain: {
    id: "spain",
    label: "Spain",
    // White / black PEZI look with the same inset-band logic as Switzerland.
    face: DIGITAL_TRAFFIC_WHITE,
    frame: DIGITAL_TRAFFIC_WHITE,
    lettering: DIGITAL_TRAFFIC_INK,
    accent: DIGITAL_TRAFFIC_INK,
    faceBorder: DIGITAL_TRAFFIC_INK,
    faceBorderLayout: INSET_FACE_BORDER_LAYOUT,
    emissive: "#f0f0f0",
    emissiveIntensity: 0.72,
    roadSignReference: {
      signName: "PEZI Spain town-entry lightbox (client interpretation)",
      jurisdiction: "Spain (PEZI interpretation)",
      standardReferences: [
        "Reglamento General de Circulación — comparison only",
      ],
      paletteBasis: ["PEZI client white / black"],
      authenticity: "client-inspired",
      note: "White face with black lettering and black inset border — same black/white band logic as Switzerland, inverted palette.",
    },
  },
};

/**
 * Official Swiss SSV palettes for documentation and review. Not used by the
 * customer UI or 3D preview — Switzerland remains the client-inspired theme.
 */
export const SWISS_OFFICIAL_SIGN_VARIANTS: {
  mainRoad: OfficialSignPalette;
  secondary: OfficialSignPalette;
} = {
  mainRoad: {
    face: "#10508e",
    frame: DIGITAL_TRAFFIC_WHITE,
    lettering: DIGITAL_TRAFFIC_WHITE,
    accent: DIGITAL_TRAFFIC_WHITE,
    emissive: "#2a6cb0",
    roadSignReference: {
      signName: "4.27 Ortsbeginn auf Hauptstrassen",
      jurisdiction: "Switzerland",
      standardReferences: [
        "SSV (SR 741.21) Art. 50 Abs. 1 — weisse Schrift auf blauem Grund",
        "SSV Anhang 2 Signale 4.27 / 4.28",
        "ASTRA Signalisationspraxis",
      ],
      paletteBasis: ["RAL 5017 Verkehrsblau (name only)", "RAL 9016 Verkehrsweiß (name only)"],
      authenticity: "official-inspired",
      note: "Main-road town-entry: white lettering on blue. Not the live PEZI Switzerland theme.",
    },
  },
  secondary: {
    face: "#f5f5f0",
    frame: DIGITAL_TRAFFIC_INK,
    lettering: DIGITAL_TRAFFIC_INK,
    accent: DIGITAL_TRAFFIC_INK,
    emissive: "#ecece8",
    roadSignReference: {
      signName: "4.29 Ortsbeginn auf Nebenstrassen",
      jurisdiction: "Switzerland",
      standardReferences: [
        "SSV (SR 741.21) Art. 50 Abs. 1 — schwarze Schrift auf weissem Grund",
        "SSV Anhang 2 Signale 4.29 / 4.30",
        "ASTRA Signalisationspraxis",
      ],
      paletteBasis: ["RAL 9016 Verkehrsweiß (name only)", "RAL 9017 Verkehrsschwarz (name only)"],
      authenticity: "official-inspired",
      note: "Secondary-road town-entry: black lettering on white. Not the live PEZI Switzerland theme.",
    },
  },
};

export const COUNTRY_ORDER: CountryId[] = [
  "france",
  "germany",
  "netherlands",
  "switzerland",
  "spain",
];

export const getCountryTheme = (id: CountryId): CountryTheme => COUNTRY_THEMES[id];
