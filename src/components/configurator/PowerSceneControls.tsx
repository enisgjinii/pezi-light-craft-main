import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button } from "@/components/ui/button";
import { POWER_OPTIONS } from "@/config/product";
import { stackHasSimplePowerProduct } from "@/lib/configurator/powerSupply";
import { useConfigurator } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { PEZI_PILL, SECTION_HEADING } from "./peziUi";

export function PowerSceneControls() {
  const { t } = useI18n();
  const powerType = useConfigurator((s) => s.powerType);
  const setPowerType = useConfigurator((s) => s.setPowerType);
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const setEnvironmentMode = useConfigurator((s) => s.setEnvironmentMode);
  const lightEnabled = useConfigurator((s) => s.lightEnabled);
  const setLightEnabled = useConfigurator((s) => s.setLightEnabled);
  const panels = useConfigurator((s) => s.panels);
  const megaPowerNote = stackHasSimplePowerProduct(panels.map((panel) => panel.size));
  const selectedHint = t.powerOptions[powerType]?.hint;

  return (
    <div className="space-y-3">
      <p className={SECTION_HEADING}>{t.power}</p>
      <ToggleGroup
        type="single"
        value={powerType}
        onValueChange={(next) => next && setPowerType(next as typeof powerType)}
        className="flex w-full flex-wrap justify-start gap-2"
      >
        {POWER_OPTIONS.map((option) => (
          <ToggleGroupItem key={option.id} value={option.id} className={PEZI_PILL}>
            {t.powerOptions[option.id]?.label ?? option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {selectedHint ? <p className="text-xs italic text-muted-foreground">{selectedHint}</p> : null}
      {megaPowerNote ? <p className="text-xs text-muted-foreground">{t.powerMegaNote}</p> : null}

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-10 whitespace-normal border-border bg-white px-3 py-2 text-sm font-medium"
          onClick={() => setLightEnabled(!lightEnabled)}
        >
          {lightEnabled ? t.turnLampOff : t.turnLampOn}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-10 whitespace-normal border-border bg-white px-3 py-2 text-sm font-medium"
          onClick={() => setEnvironmentMode(environmentMode === "day" ? "night" : "day")}
        >
          {environmentMode === "day" ? t.lightBackground : t.darkBackground}
        </Button>
      </div>
    </div>
  );
}
