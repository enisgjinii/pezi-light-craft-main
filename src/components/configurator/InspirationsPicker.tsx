import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { INSPIRATION_PRESETS, type InspirationId } from "@/config/inspirations";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

interface Props {
  value: InspirationId | null;
  onChange: (id: InspirationId) => void;
}

export function InspirationsPicker({ value, onChange }: Props) {
  const { t } = useI18n();

  return (
    <div className="space-y-2">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#c47a45]">
        {t.inspirations}
      </p>
      <ToggleGroup
        type="single"
        value={value ?? ""}
        onValueChange={(next) => next && onChange(next as InspirationId)}
        className="flex w-full flex-wrap justify-start gap-2"
      >
        {INSPIRATION_PRESETS.map((preset) => (
          <ToggleGroupItem
            key={preset.id}
            value={preset.id}
            aria-label={t.inspirationOptions[preset.id] ?? preset.id}
            className={cn(
              "h-auto min-h-0 min-w-0 w-auto shrink-0 rounded-md border-0 bg-muted px-3.5 py-2 text-sm font-medium text-foreground shadow-none",
              "hover:bg-muted hover:text-foreground",
              "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-none",
            )}
          >
            {t.inspirationOptions[preset.id] ?? preset.id}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
