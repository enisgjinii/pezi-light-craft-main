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

const LEGACY_STORAGE_PREFIX = "pezi-copy-overrides";
const DRAFT_STORAGE_PREFIX = "pezi-copy-draft";

const storageKey = (language: Language, draft = false) =>
  `${draft ? DRAFT_STORAGE_PREFIX : LEGACY_STORAGE_PREFIX}:${language}`;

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
  return loadDraft(language);
}

export function loadDraft(language: Language): CopyOverrides {
  if (typeof window === "undefined") return {};
  try {
    const draft = readStorage(storageKey(language, true));
    if (Object.keys(draft).length) return draft;
    return readStorage(storageKey(language, false));
  } catch {
    return {};
  }
}

function readStorage(key: string): CopyOverrides {
  const raw = window.localStorage.getItem(key);
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) return {};
  return Object.fromEntries(
    Object.entries(parsed as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export function saveDraft(language: Language, overrides: CopyOverrides): void {
  if (typeof window === "undefined") return;
  try {
    const key = storageKey(language, true);
    if (Object.keys(overrides).length === 0) {
      window.localStorage.removeItem(key);
      window.localStorage.removeItem(storageKey(language, false));
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(overrides));
  } catch {
    /* quota / private mode */
  }
}

export function countPendingChanges(draft: CopyOverrides, published: CopyOverrides): number {
  const keys = new Set([...Object.keys(draft), ...Object.keys(published)]);
  let count = 0;
  for (const key of keys) {
    if ((draft[key] ?? null) !== (published[key] ?? null)) count += 1;
  }
  return count;
}

export function isPendingKey(
  path: string,
  draft: CopyOverrides,
  published: CopyOverrides,
): boolean {
  return (draft[path] ?? null) !== (published[path] ?? null);
}

export function saveOverrides(language: Language, overrides: CopyOverrides): void {
  saveDraft(language, overrides);
}

/** Pretty JSON of the edited keys, ready to paste back into `i18n.tsx`. */
export function exportOverrides(language: Language, overrides: CopyOverrides): string {
  return JSON.stringify({ language, overrides }, null, 2);
}

export function importOverrides(language: Language, overrides: CopyOverrides): void {
  saveDraft(language, overrides);
}
