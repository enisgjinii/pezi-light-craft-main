const ARTWORK_REF = /^pezi-att:([1-9]\d{0,17})$/;

export function parseArtworkReference(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = ARTWORK_REF.exec(value);
  if (!match?.[1]) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function isArtworkReference(value: string | null | undefined): boolean {
  return parseArtworkReference(value) != null;
}

export const artworkReferenceSchemaPattern = ARTWORK_REF.source;
