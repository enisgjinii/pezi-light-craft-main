import { useI18n } from "@/lib/i18n-context";

export function TrustTags() {
  const { t } = useI18n();
  const tags = [t.madeInFrance, t.shortCircuit, t.uniquePieces, t.trackedShipping];

  return (
    <ul className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li
          key={tag}
          className="rounded-full border border-border bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}
