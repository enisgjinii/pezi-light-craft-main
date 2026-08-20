import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { INSPIRATION_PRESETS, type InspirationId } from "@/config/inspirations";
import { useI18n } from "@/lib/i18n-context";
import { PEZI_PILL, SECTION_HEADING } from "./peziUi";

interface Props {
  value: InspirationId | null;
  onChange: (id: InspirationId) => void;
}

export function InspirationsPicker({ value, onChange }: Props) {
  const { t } = useI18n();

  return (
    <div className="space-y-2">
      <p className={SECTION_HEADING}>{t.inspirations}</p>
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
            className={PEZI_PILL}
          >
            {t.inspirationOptions[preset.id] ?? preset.id}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
