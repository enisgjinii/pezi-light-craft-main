import { createContext, useContext } from "react";
import type { Language, Messages } from "./i18n";

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Messages;
}

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}
