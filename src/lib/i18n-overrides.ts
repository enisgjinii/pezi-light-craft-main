import type { Language, Messages } from "./i18n";

/**
 * Editable-copy layer.
 *
 * The shipped dictionaries in `i18n.tsx` stay the source of truth. Anything the
 * copy editor changes is stored here as a flat `"path.to.key" -> string` map per
 * language and merged over the dictionary at read time, so a wording fix takes
 * effect everywhere the key is used without touching a component.
 *
 * Overrides live in local storage: they are a drafting tool for the shop owner,
 * not a CMS. `exportOverrides` produces the JSON to hand back to the codebase.
 */
export type CopyOverrides = Record<string, string>;

const STORAGE_PREFIX = "pezi-copy-overrides";

const storageKey = (language: Language) => `${STORAGE_PREFIX}:${language}`;

type Nested = { [key: string]: string | Nested };

/** Flattens a dictionary to dotted paths so every editable string has one id. */
export function flattenMessages(messages: Messages): CopyOverrides {
  const flat: CopyOverrides = {};
  const walk = (value: Nested, prefix: string) => {
    for (const [key, entry] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof entry === "string") {
        flat[path] = entry;
      } else {
        walk(entry, path);
      }
    }
  };
  walk(messages as unknown as Nested, "");
  return flat;
}

/**
 * Returns a copy of `messages` with each override applied at its dotted path.
 * Paths that no longer exist in the dictionary are ignored rather than created,
 * so a stale draft can never introduce a key the app does not render.
 */
export function applyOverrides(messages: Messages, overrides: CopyOverrides): Messages {
  const entries = Object.entries(overrides);
  if (!entries.length) return messages;

  const clone = structuredClone(messages) as unknown as Nested;
  for (const [path, value] of entries) {
    const segments = path.split(".");
    const leaf = segments.pop();
    if (!leaf) continue;

    let cursor: Nested | null = clone;
    for (const segment of segments) {
      const next: string | Nested | undefined = cursor[segment];
      if (typeof next !== "object" || next === null) {
        cursor = null;
        break;
      }
      cursor = next;
    }
    if (cursor && typeof cursor[leaf] === "string") cursor[leaf] = value;
  }
  return clone as unknown as Messages;
}

export function loadOverrides(language: Language): CopyOverrides {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(language));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    // A corrupt draft must never take the configurator down.
    return {};
  }
}

export function saveOverrides(language: Language, overrides: CopyOverrides): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(overrides).length === 0) {
      window.localStorage.removeItem(storageKey(language));
      return;
    }
    window.localStorage.setItem(storageKey(language), JSON.stringify(overrides));
  } catch {
    // Private-browsing quota errors are not worth interrupting an edit for.
  }
}

/** Pretty JSON of the edited keys, ready to paste back into `i18n.tsx`. */
export function exportOverrides(language: Language, overrides: CopyOverrides): string {
  return JSON.stringify({ language, overrides }, null, 2);
}

/** Replaces all saved overrides for a language (used by the admin import action). */
export function importOverrides(language: Language, overrides: CopyOverrides): void {
  saveOverrides(language, overrides);
}
