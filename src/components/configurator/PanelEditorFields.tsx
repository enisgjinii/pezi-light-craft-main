import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { COUNTRY_ORDER, COUNTRY_THEMES } from "@/config/countryThemes";
import { allowedSizesForIndex, SIZES } from "@/config/sizes";
import { TEXT_LIMITS } from "@/config/product";
import { countryFlag } from "@/lib/configurator/flags";
import { panelPreviewTextLayout } from "@/lib/configurator/signFace";
import { hasActiveArtwork } from "@/lib/configurator/checkout";
import type { ConfiguratorPanel, UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { OptionGroup } from "./OptionGroup";

interface Props {
  panel: ConfiguratorPanel;
  panelIndex: number;
  panelSizes: ConfiguratorPanel["size"][];
  artwork: UploadedArtwork | null;
  onUpdate: (patch: Partial<ConfiguratorPanel>) => void;
  textAreaId?: string;
}

export function PanelEditorFields({
  panel,
  panelIndex,
  panelSizes,
  artwork,
  onUpdate,
  textAreaId,
}: Props) {
  const { t } = useI18n();
  const panelFit = panelPreviewTextLayout(panel, hasActiveArtwork(artwork));
  const textSizeOptions = [
    { id: "medium", value: 1, label: t.textSizes.medium },
    { id: "large", value: 1.3, label: t.textSizes.large },
    { id: "mega", value: 1.6, label: t.textSizes.mega },
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <OptionGroup
        legend={t.covering}
        columns={2}
        value={panel.country}
        onChange={(id) => onUpdate({ country: id as never })}
        options={COUNTRY_ORDER.map((id) => ({
          id,
          label: t.countries[id] ?? COUNTRY_THEMES[id].label,
          flag: countryFlag(id),
          swatch: {
            face: COUNTRY_THEMES[id].face,
            frame: COUNTRY_THEMES[id].frame,
            faceBorder: COUNTRY_THEMES[id].faceBorder,
          },
        }))}
        presentation="swatch"
      />
      <OptionGroup
        legend={t.size}
        value={panel.size}
        onChange={(id) => onUpdate({ size: id as never })}
        options={allowedSizesForIndex(panelSizes, panelIndex).map((id) => ({
          id,
          label: SIZES[id].label,
        }))}
      />
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={textAreaId}>{t.customText}</Label>
          <span className="text-xs text-muted-foreground">
            {panel.customText.length}/{TEXT_LIMITS.maxFaceCharacters}
          </span>
        </div>
        <Textarea
          id={textAreaId}
          aria-label={`${t.customText} ${panelIndex + 1}`}
          rows={2}
          value={panel.customText}
          maxLength={TEXT_LIMITS.maxFaceCharacters}
          onChange={(e) => onUpdate({ customText: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t.textSize}</Label>
        <ToggleGroup
          type="single"
          value={String(panel.fontScale)}
          onValueChange={(next) => {
            const value = Number(next);
            if (value) onUpdate({ fontScale: value });
          }}
          className="grid w-full grid-cols-3 gap-2"
        >
          {textSizeOptions.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={String(option.value)}
              aria-label={option.label}
              className="h-auto min-h-9 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {panelFit.overflow && (
        <p className="text-xs text-destructive">{t.textOverflow}</p>
      )}
    </div>
  );
}
