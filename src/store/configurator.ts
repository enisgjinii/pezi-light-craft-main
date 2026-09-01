import { create } from "zustand";
import {
  ARTWORK_LIMITS,
  DEFAULTS,
  TEXT_LIMITS,
  type EnvironmentMode,
  type PowerType,
} from "@/config/product";
import type { CountryId } from "@/config/countryThemes";
import { type SizeId } from "@/config/sizes";
import { DEFAULT_INSPIRATION_ID, getInspiration, type InspirationId } from "@/config/inspirations";
import { normalizeText } from "@/lib/configurator/textLayout";
import { isLogoUploadSize } from "@/lib/configurator/upload";

// Added panel IDs are monotonic for the lifetime of this configurator module.
// Keeping the counter outside Zustand means removing or resetting panels never
// makes a previously used ID available for reuse.
let nextAddedPanelId = 4;

const createAddedPanelId = () => `panel-${nextAddedPanelId++}`;

export interface UploadedArtwork {
  /** Sanitised filename shown to the customer and stored on the order */
  filename: string;
  mimeType: string;
  size: number;
  kind: "image" | "pdf";
  /** Object URL for the on-sign preview (raster or rendered PDF first page) */
  previewUrl: string | null;
  /** Reference returned by the secure upload endpoint (survives checkout) */
  reference: string | null;
  status: "idle" | "reading" | "uploading" | "ready" | "error";
  error?: string;
  /** Customer zoom on the sign face, relative to the contain-fit size. */
  scale: number;
}

export interface ConfiguratorPanel {
  id: string;
  country: CountryId;
  size: SizeId;
  customText: string;
  fontScale: number;
  expanded: boolean;
}

const makePanel = (
  id: string,
  overrides: Partial<
    Pick<ConfiguratorPanel, "customText" | "size" | "expanded" | "country" | "fontScale">
  > = {},
): ConfiguratorPanel => ({
  id,
  country: overrides.country ?? DEFAULTS.country,
  size: overrides.size ?? DEFAULTS.size,
  customText: overrides.customText ?? DEFAULTS.customText,
  fontScale: overrides.fontScale ?? TEXT_LIMITS.defaultFontScale,
  expanded: overrides.expanded ?? false,
});

export interface ConfiguratorState {
  panels: ConfiguratorPanel[];
  /** Increments only on reset so the preview can replay its entry animation. */
  animationRevision: number;
  country: CountryId;
  size: SizeId;
  environmentMode: EnvironmentMode;
  lightEnabled: boolean;
  powerType: PowerType;
  activeInspirationId: InspirationId | null;
  customText: string;
  textSettings: { fontScale: number };
  /**
   * One customer file per lamp, keyed by panel id. A customer ordering three
   * lightboxes personalises each one separately, so this is never collapsed to
   * a single stack-level upload.
   */
  artworkByPanel: Record<string, UploadedArtwork>;
  /** Price resolved by the store; null while unknown — never invented here. */
  price: { amount: number | null; currency: string; formatted: string | null };

  setCountry: (v: CountryId) => void;
  setSize: (v: SizeId) => void;
  setEnvironmentMode: (v: EnvironmentMode) => void;
  setLightEnabled: (v: boolean) => void;
  /** Single customer-facing display switch: dark room + lit lamp, or neither. */
  setSceneLit: (v: boolean) => void;
  setPowerType: (v: PowerType) => void;
  setCustomText: (v: string) => void;
  setFontScale: (v: number) => void;
  setPanelArtwork: (panelId: string, v: UploadedArtwork | null) => void;
  patchPanelArtwork: (panelId: string, v: Partial<UploadedArtwork>) => void;
  setPanelArtworkScale: (panelId: string, v: number) => void;
  setPrice: (v: ConfiguratorState["price"]) => void;
  updatePanel: (id: string, patch: Partial<Omit<ConfiguratorPanel, "id">>) => void;
  addPanel: () => void;
  duplicatePanel: (id: string) => void;
  removePanel: (id: string) => void;
  movePanel: (id: string, direction: -1 | 1) => void;
  canMovePanel: (id: string, direction: -1 | 1) => boolean;
  togglePanel: (id: string) => void;
  loadInspiration: (id: InspirationId) => void;
  reset: () => void;
}

const initial = () => {
  const preset = getInspiration(DEFAULT_INSPIRATION_ID);
  const panels = preset.panels.map((panel, index) =>
    makePanel(`panel-${index + 1}`, {
      customText: panel.customText,
      size: panel.size,
      country: panel.country,
      expanded: index === 0,
    }),
  );
  nextAddedPanelId = panels.length + 1;
  const first = panels[0];
  if (!first) throw new Error("Configurator requires at least one default panel");
  return {
    panels,
    animationRevision: 0,
    country: first.country,
    size: first.size,
    environmentMode: DEFAULTS.environmentMode,
    lightEnabled: DEFAULTS.lightEnabled,
    powerType: preset.powerType,
    activeInspirationId: DEFAULT_INSPIRATION_ID,
    customText: first.customText,
    textSettings: { fontScale: first.fontScale },
    artworkByPanel: {} as Record<string, UploadedArtwork>,
    price: { amount: null, currency: "EUR", formatted: null },
  };
};

const revoke = (artwork: UploadedArtwork | null | undefined) => {
  if (artwork?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(artwork.previewUrl);
};

/** Drops artwork whose panel no longer exists so removed lamps cannot leak previews. */
const pruneArtwork = (
  artworkByPanel: Record<string, UploadedArtwork>,
  panels: ConfiguratorPanel[],
): Record<string, UploadedArtwork> => {
  const live = new Set(panels.map((panel) => panel.id));
  const next: Record<string, UploadedArtwork> = {};
  let changed = false;
  for (const [panelId, artwork] of Object.entries(artworkByPanel)) {
    if (live.has(panelId)) {
      next[panelId] = artwork;
      continue;
    }
    revoke(artwork);
    changed = true;
  }
  return changed ? next : artworkByPanel;
};

const mirrorTopPanel = (panels: ConfiguratorPanel[]) => {
  const first = panels[0];
  return first
    ? {
        country: first.country,
        size: first.size,
        customText: first.customText,
        textSettings: { fontScale: first.fontScale },
      }
    : {};
};

export const useConfigurator = create<ConfiguratorState>((set, get) => ({
  ...initial(),

  setCountry: (country) => get().updatePanel(get().panels[0]?.id ?? "panel-1", { country }),
  setSize: (size) => get().updatePanel(get().panels[0]?.id ?? "panel-1", { size }),
  setEnvironmentMode: (environmentMode) => set({ environmentMode }),
  setLightEnabled: (lightEnabled) => set({ lightEnabled }),
  setSceneLit: (lit) => set({ lightEnabled: lit, environmentMode: lit ? "night" : "day" }),
  setPowerType: (powerType) => set({ powerType }),
  setCustomText: (customText) =>
    get().updatePanel(get().panels[0]?.id ?? "panel-1", { customText }),
  setFontScale: (fontScale) => get().updatePanel(get().panels[0]?.id ?? "panel-1", { fontScale }),
  setPanelArtwork: (panelId, artwork) => {
    const { [panelId]: previous, ...rest } = get().artworkByPanel;
    if (previous && previous.previewUrl !== artwork?.previewUrl) revoke(previous);
    set({ artworkByPanel: artwork ? { ...rest, [panelId]: artwork } : rest });
  },
  patchPanelArtwork: (panelId, patch) => {
    const current = get().artworkByPanel[panelId];
    if (!current) return;
    const next = { ...current, ...patch };
    if (current.previewUrl && current.previewUrl !== next.previewUrl) revoke(current);
    set({ artworkByPanel: { ...get().artworkByPanel, [panelId]: next } });
  },
  setPanelArtworkScale: (panelId, scale) => {
    const current = get().artworkByPanel[panelId];
    if (!current) return;
    const clamped = Math.min(ARTWORK_LIMITS.maxScale, Math.max(ARTWORK_LIMITS.minScale, scale));
    if (clamped === current.scale) return;
    set({
      artworkByPanel: { ...get().artworkByPanel, [panelId]: { ...current, scale: clamped } },
    });
  },
  setPrice: (price) => set({ price }),
  updatePanel: (id, patch) =>
    set((state) => {
      // Each lamp owns its size outright — neighbouring panels are never consulted.
      const panels = state.panels.map((panel) =>
        panel.id === id
          ? {
              ...panel,
              ...patch,
              ...(patch.customText === undefined
                ? {}
                : {
                    customText: normalizeText(patch.customText).slice(
                      0,
                      TEXT_LIMITS.maxFaceCharacters,
                    ),
                  }),
              ...(patch.fontScale === undefined
                ? {}
                : {
                    fontScale: Math.min(
                      TEXT_LIMITS.maxFontScale,
                      Math.max(TEXT_LIMITS.minFontScale, patch.fontScale),
                    ),
                  }),
            }
          : panel,
      );
      // A lamp resized down to a format that cannot carry a logo loses its file.
      const artworkByPanel =
        patch.size !== undefined && !isLogoUploadSize(patch.size) && state.artworkByPanel[id]
          ? (() => {
              const { [id]: dropped, ...rest } = state.artworkByPanel;
              revoke(dropped);
              return rest;
            })()
          : state.artworkByPanel;
      return { panels, artworkByPanel, activeInspirationId: null, ...mirrorTopPanel(panels) };
    }),
  addPanel: () =>
    set((state) => {
      if (state.panels.length >= 6) return state;
      const panels = [...state.panels, makePanel(createAddedPanelId())];
      return { panels, activeInspirationId: null, ...mirrorTopPanel(panels) };
    }),
  duplicatePanel: (id) =>
    set((state) => {
      if (state.panels.length >= 6) return state;
      const index = state.panels.findIndex((panel) => panel.id === id);
      const source = state.panels[index];
      if (!source) return state;
      const copy = makePanel(createAddedPanelId(), {
        customText: source.customText,
        size: source.size,
        country: source.country,
        fontScale: source.fontScale,
        expanded: true,
      });
      const panels = [...state.panels.slice(0, index + 1), copy, ...state.panels.slice(index + 1)];
      return { panels, activeInspirationId: null, ...mirrorTopPanel(panels) };
    }),
  removePanel: (id) =>
    set((state) =>
      state.panels.length <= 1
        ? state
        : (() => {
            const panels = state.panels.filter((panel) => panel.id !== id);
            return {
              panels,
              artworkByPanel: pruneArtwork(state.artworkByPanel, panels),
              activeInspirationId: null,
              ...mirrorTopPanel(panels),
            };
          })(),
    ),
  movePanel: (id, direction) =>
    set((state) => {
      const from = state.panels.findIndex((panel) => panel.id === id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= state.panels.length) return state;
      const panels = [...state.panels];
      const fromPanel = panels[from];
      const toPanel = panels[to];
      if (!fromPanel || !toPanel) return state;
      panels[from] = toPanel;
      panels[to] = fromPanel;
      return { panels, activeInspirationId: null, ...mirrorTopPanel(panels) };
    }),
  canMovePanel: (id, direction) => {
    const panels = get().panels;
    const from = panels.findIndex((panel) => panel.id === id);
    const to = from + direction;
    return from >= 0 && to >= 0 && to < panels.length;
  },
  togglePanel: (id) =>
    set((state) => ({
      panels: state.panels.map((panel) =>
        panel.id === id ? { ...panel, expanded: !panel.expanded } : panel,
      ),
    })),
  loadInspiration: (id) => {
    const preset = getInspiration(id);
    const panels = preset.panels.map((panel, index) =>
      makePanel(`panel-${index + 1}`, {
        customText: panel.customText,
        size: panel.size,
        country: panel.country,
        expanded: index === 0,
      }),
    );
    nextAddedPanelId = panels.length + 1;
    set({
      panels,
      artworkByPanel: pruneArtwork(get().artworkByPanel, panels),
      powerType: preset.powerType,
      activeInspirationId: id,
      animationRevision: get().animationRevision + 1,
      ...mirrorTopPanel(panels),
    });
  },
  reset: () => {
    Object.values(get().artworkByPanel).forEach(revoke);
    set({ ...initial(), animationRevision: get().animationRevision + 1 });
  },
}));
