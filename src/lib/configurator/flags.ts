export type FlagCode = "fr" | "gb" | "de" | "nl" | "ch" | "es";

export const FLAG_SRC: Record<FlagCode, string> = {
  fr: "/flags/fr.svg",
  gb: "/flags/gb.svg",
  de: "/flags/de.svg",
  nl: "/flags/nl.svg",
  ch: "/flags/ch.svg",
  es: "/flags/es.svg",
};

export function countryFlag(id: string): FlagCode {
  if (id === "france") return "fr";
  if (id === "germany") return "de";
  if (id === "netherlands") return "nl";
  if (id === "spain") return "es";
  return "ch";
}
