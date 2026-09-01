import { createContext, useContext } from "react";
import type { Language, Messages } from "./i18n";
import type { CopyOverrides } from "./i18n-overrides";
import type { CopyMutationResult } from "./copy.server";

export interface PublishMeta {
  version: number;
  updatedAt: string | null;
  connected: boolean;
  syncing: boolean;
  publishReady: boolean;
}

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Text rendered on the current page (published on site, draft in admin). */
  t: Messages;
  source: Messages;
  /** Admin draft workspace. */
  draftOverrides: CopyOverrides;
  /** Live copy from WordPress. */
  publishedOverrides: CopyOverrides;
  /** @deprecated Use draftOverrides in admin. */
  overrides: CopyOverrides;
  pendingCount: number;
  publishMeta: PublishMeta;
  isPublishing: boolean;
  setOverride: (path: string, value: string) => void;
  resetOverride: (path: string) => void;
  resetAllOverrides: () => void;
  publishDraft: () => Promise<CopyMutationResult>;
  revertDraftToPublished: () => void;
  refreshPublished: () => Promise<void>;
  isPendingKey: (path: string) => boolean;
}

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}
