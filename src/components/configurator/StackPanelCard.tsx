import { Copy, Minus, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { COUNTRY_ORDER, COUNTRY_THEMES } from "@/config/countryThemes";
import { TEXT_LIMITS } from "@/config/product";
import { formatFaceSizeCm, SIZE_ORDER, SIZES, type SizeId } from "@/config/sizes";
import { panelPreviewTextLayout } from "@/lib/configurator/signFace";
import { hasActiveArtwork } from "@/lib/configurator/checkout";
import { isLogoUploadSize } from "@/lib/configurator/upload";
import type { ConfiguratorPanel, UploadedArtwork } from "@/store/configurator";
import { useConfigurator } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { PEZI_PILL } from "./peziUi";
import { UploadField } from "./UploadField";

const SIZE_FORMAT: Record<SizeId, "medium" | "large" | "mega"> = {
  s25: "medium",
  s35: "large",
  s120: "mega",
};

const FONT_UI_MAX = TEXT_LIMITS.maxFontScale;

interface Props {
  panel: ConfiguratorPanel;
  panelIndex: number;
  artwork: UploadedArtwork | null;
  formattedPrice: string | null;
  onFile: (file: File) => void;
  onClearFile: () => void;
}

export function StackPanelCard({
  panel,
  panelIndex,
  artwork,
  formattedPrice,
  onFile,
  onClearFile,
}: Props) {
  const { t } = useI18n();
  const panels = useConfigurator((s) => s.panels);
  const updatePanel = useConfigurator((s) => s.updatePanel);
  const duplicatePanel = useConfigurator((s) => s.duplicatePanel);
  const removePanel = useConfigurator((s) => s.removePanel);
  const movePanel = useConfigurator((s) => s.movePanel);
  const canMovePanel = useConfigurator((s) => s.canMovePanel);
  const setPanelArtworkScale = useConfigurator((s) => s.setPanelArtworkScale);
  const sizeOption = SIZES[panel.size];
  const logoAllowed = isLogoUploadSize(panel.size);
  const overflow = panelPreviewTextLayout(panel, hasActiveArtwork(artwork)).overflow;
  const inputId = `panel-text-${panel.id}`;

  return (
    <article className="rounded-xl bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {t.panelLabel} {panelIndex + 1}
        </p>
        <div className="flex items-center gap-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground"
                aria-label={t.moreActions}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={!canMovePanel(panel.id, -1)}
                onClick={() => movePanel(panel.id, -1)}
              >
                {t.movePanelUp}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canMovePanel(panel.id, 1)}
                onClick={() => movePanel(panel.id, 1)}
              >
                {t.movePanelDown}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label={`${t.duplicatePanel} ${panelIndex + 1}`}
            onClick={() => duplicatePanel(panel.id)}
            disabled={panels.length >= 6}
          >
            <Copy />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label={`${t.removePanel} ${panelIndex + 1}`}
            onClick={() => removePanel(panel.id)}
            disabled={panels.length <= 1}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor={inputId} className="text-sm font-semibold text-foreground">
            {t.textPlaceholder}
          </label>
          <Input
            id={inputId}
            value={panel.customText}
            maxLength={TEXT_LIMITS.maxFaceCharacters}
            onChange={(event) => updatePanel(panel.id, { customText: event.target.value })}
            className="h-11 rounded-md border-input text-sm text-[#2563eb]"
          />
          <p className="text-right text-[0.7rem] text-muted-foreground">
            {panel.customText.length}/{TEXT_LIMITS.maxFaceCharacters}
          </p>
          {overflow ? <p className="text-xs text-destructive">{t.textOverflow}</p> : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">{t.textSize}</p>
            <span className="text-[0.7rem] tabular-nums text-muted-foreground">
              {Math.round(Math.min(panel.fontScale, FONT_UI_MAX) * 100)}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0"
              aria-label={t.textSizeDecrease}
              disabled={panel.fontScale <= TEXT_LIMITS.minFontScale}
              onClick={() =>
                updatePanel(panel.id, {
                  fontScale: Math.max(TEXT_LIMITS.minFontScale, panel.fontScale - 0.05),
                })
              }
            >
              <Minus />
            </Button>
            <Slider
              min={TEXT_LIMITS.minFontScale}
              max={FONT_UI_MAX}
              step={0.05}
              value={[Math.min(panel.fontScale, FONT_UI_MAX)]}
              onValueChange={([value]) => {
                if (value == null) return;
                updatePanel(panel.id, { fontScale: value });
              }}
              aria-label={t.textSize}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0"
              aria-label={t.textSizeIncrease}
              disabled={panel.fontScale >= FONT_UI_MAX}
              onClick={() =>
                updatePanel(panel.id, {
                  fontScale: Math.min(FONT_UI_MAX, panel.fontScale + 0.05),
                })
              }
            >
              <Plus />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold">{t.format}</p>
          <ToggleGroup
            type="single"
            value={panel.size}
            onValueChange={(next) => next && updatePanel(panel.id, { size: next as SizeId })}
            className="flex w-full flex-wrap justify-start gap-2"
          >
            {SIZE_ORDER.map((id) => (
              <ToggleGroupItem key={id} value={id} className={PEZI_PILL}>
                {t.textSizes[SIZE_FORMAT[id]]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold">{t.covering}</p>
          <ToggleGroup
            type="single"
            value={panel.country}
            onValueChange={(next) => next && updatePanel(panel.id, { country: next as never })}
            className="flex w-full flex-wrap justify-start gap-2"
          >
            {COUNTRY_ORDER.map((id) => (
              <ToggleGroupItem key={id} value={id} className={PEZI_PILL}>
                {t.countries[id] ?? COUNTRY_THEMES[id].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        {logoAllowed ? (
          <UploadField
            artwork={artwork}
            size={panel.size}
            fieldId={`cfg-artwork-${panel.id}`}
            onFile={onFile}
            onClear={onClearFile}
            onScaleChange={(scale) => setPanelArtworkScale(panel.id, scale)}
          />
        ) : (
          <p className="text-xs text-muted-foreground">{t.logoUploadSizesOnly}</p>
        )}

        <p className="text-sm text-foreground">
          {formatFaceSizeCm(sizeOption)}
          {formattedPrice ? ` — ${formattedPrice}` : ""}
        </p>
      </div>
    </article>
  );
}
