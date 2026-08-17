export type FlagCode = "fr" | "gb" | "de" | "nl" | "ch";

export const FLAG_SRC: Record<FlagCode, string> = {
  fr: "/flags/fr.svg",
  gb: "/flags/gb.svg",
  de: "/flags/de.svg",
  nl: "/flags/nl.svg",
  ch: "/flags/ch.svg",
};

export function countryFlag(id: string): FlagCode {
  if (id === "france") return "fr";
  if (id === "germany") return "de";
  if (id === "netherlands") return "nl";
  return "ch";
}
