import { describe, expect, it } from "vitest";
import { I18N_MESSAGES, LANGUAGES } from "./i18n";

function leafPaths(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  return Object.entries(value).flatMap(([key, next]) =>
    leafPaths(next, prefix ? `${prefix}.${key}` : key),
  );
}

describe("i18n completeness", () => {
  it("defines the same message paths for every supported language", () => {
    const frPaths = leafPaths(I18N_MESSAGES.fr).sort();
    for (const language of LANGUAGES) {
      expect(leafPaths(I18N_MESSAGES[language]).sort()).toEqual(frPaths);
    }
  });

  it("translates inspiration presets outside French", () => {
    expect(I18N_MESSAGES.en.inspirationOptions["pile"]).toBe("The stack");
    expect(I18N_MESSAGES.de.inspirationOptions["pile"]).toBe("Der Stapel");
    expect(I18N_MESSAGES.nl.inspirationOptions["pile"]).toBe("De stapel");
    expect(I18N_MESSAGES["fr-CH"].inspirationOptions["pile"]).toBe("La pile");
  });
});
