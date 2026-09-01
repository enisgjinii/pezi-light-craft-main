import { createContext, useContext } from "react";
import type { Language, Messages } from "./i18n";
import type { CopyOverrides } from "./i18n-overrides";

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Shipped dictionary with any saved copy edits applied. */
  t: Messages;
  /** Dictionary as shipped, so the editor can show and restore the original. */
  source: Messages;
  overrides: CopyOverrides;
  setOverride: (path: string, value: string) => void;
  resetOverride: (path: string) => void;
  resetAllOverrides: () => void;
}

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}
