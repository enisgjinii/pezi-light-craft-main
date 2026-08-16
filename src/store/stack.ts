import { create } from "zustand";
import {
  FORMATS,
  PRESETS,
  STACK_LIMITS,
  STYLES,
  type BackgroundMode,
  type FormatId,
  type PowerId,
  type StyleId,
} from "@/config/stack";

export interface StackPanel {
  id: string;
  text: string;
  format: FormatId;
  style: StyleId;
}

export interface SerializedConfig {
  p: { t: string; f: FormatId; s: StyleId }[];
  pw: PowerId;
  l: boolean;
  b: BackgroundMode;
}

export interface StackState {
  panels: StackPanel[];
  power: PowerId;
  lightOn: boolean;
  background: BackgroundMode;
  activePresetId: string | null;
  expandedPanelId: string | null;

  addPanel: () => void;
  removePanel: (id: string) => void;
  updatePanel: (id: string, patch: Partial<Omit<StackPanel, "id">>) => void;
  movePanel: (id: string, direction: -1 | 1) => void;
  setExpanded: (id: string | null) => void;
  setPower: (power: PowerId) => void;
  toggleLight: () => void;
  setBackground: (mode: BackgroundMode) => void;
  loadPreset: (presetId: string) => void;
  hydrate: (config: SerializedConfig) => void;
  serialize: () => SerializedConfig;
  reset: () => void;
}

let counter = 0;
const nextId = () => `panel-${Date.now().toString(36)}-${(counter += 1)}`;

const makePanel = (panel: { text: string; format: FormatId; style: StyleId }): StackPanel => ({
  id: nextId(),
  text: panel.text.slice(0, STACK_LIMITS.maxCharacters),
  format: FORMATS[panel.format] ? panel.format : "medium",
  style: STYLES[panel.style] ? panel.style : "a",
});

const defaultPreset = PRESETS[0]!;

const initial = () => ({
  panels: defaultPreset.panels.map(makePanel),
  power: defaultPreset.power,
  lightOn: true,
  background: "day" as BackgroundMode,
  activePresetId: defaultPreset.id,
  expandedPanelId: null as string | null,
});

export const useStack = create<StackState>((set, get) => ({
  ...initial(),

  addPanel: () =>
    set((state) => {
      if (state.panels.length >= STACK_LIMITS.maxPanels) return state;
      const top = makePanel({ text: "", format: "medium", style: state.panels[0]?.style ?? "a" });
      return {
        panels: [top, ...state.panels],
        expandedPanelId: top.id,
        activePresetId: null,
      };
    }),

  removePanel: (id) =>
    set((state) => {
      if (state.panels.length <= STACK_LIMITS.minPanels) return state;
      return {
        panels: state.panels.filter((panel) => panel.id !== id),
        expandedPanelId: state.expandedPanelId === id ? null : state.expandedPanelId,
        activePresetId: null,
      };
    }),

  updatePanel: (id, patch) =>
    set((state) => ({
      activePresetId: null,
      panels: state.panels.map((panel) =>
        panel.id === id
          ? {
              ...panel,
              ...patch,
              text:
                patch.text === undefined
                  ? panel.text
                  : patch.text.replace(/\n/g, " ").slice(0, STACK_LIMITS.maxCharacters),
            }
          : panel,
      ),
    })),

  movePanel: (id, direction) =>
    set((state) => {
      const index = state.panels.findIndex((panel) => panel.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= state.panels.length) return state;
      const panels = [...state.panels];
      const [moved] = panels.splice(index, 1);
      if (!moved) return state;
      panels.splice(target, 0, moved);
      return { panels, activePresetId: null };
    }),

  setExpanded: (expandedPanelId) =>
    set((state) => ({
      expandedPanelId: state.expandedPanelId === expandedPanelId ? null : expandedPanelId,
    })),

  setPower: (power) => set({ power, activePresetId: null }),
  toggleLight: () => set((state) => ({ lightOn: !state.lightOn })),
  setBackground: (background) => set({ background }),

  loadPreset: (presetId) => {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    set({
      panels: preset.panels.map(makePanel),
      power: preset.power,
      activePresetId: preset.id,
      expandedPanelId: null,
    });
  },

  hydrate: (config) => {
    if (!config?.p?.length) return;
    set({
      panels: config.p
        .slice(0, STACK_LIMITS.maxPanels)
        .map((panel) => makePanel({ text: panel.t ?? "", format: panel.f, style: panel.s })),
      power: config.pw === "battery" ? "battery" : "plug",
      lightOn: config.l !== false,
      background: config.b === "night" ? "night" : "day",
      activePresetId: null,
    });
  },

  serialize: () => {
    const state = get();
    return {
      p: state.panels.map((panel) => ({ t: panel.text, f: panel.format, s: panel.style })),
      pw: state.power,
      l: state.lightOn,
      b: state.background,
    };
  },

  reset: () => set(initial()),
}));
