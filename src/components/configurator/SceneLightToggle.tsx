import { Button } from "@/components/ui/button";
import { useConfigurator } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

/** Light on/off control overlaid on the 3D preview — not in the config column. */
export function SceneLightToggle({ className }: Props) {
  const { t } = useI18n();
  const lightEnabled = useConfigurator((s) => s.lightEnabled);
  const setLightEnabled = useConfigurator((s) => s.setLightEnabled);
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const isNight = environmentMode === "night";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        "pointer-events-auto border-border/80 bg-background/90 text-xs font-medium shadow-sm backdrop-blur-sm",
        isNight && "border-white/20 bg-black/55 text-white hover:bg-black/70 hover:text-white",
        className,
      )}
      onClick={() => setLightEnabled(!lightEnabled)}
      aria-pressed={lightEnabled}
    >
      {lightEnabled ? t.turnLampOff : t.turnLampOn}
    </Button>
  );
}
