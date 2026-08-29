import { Lightbulb, LightbulbOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfigurator } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

/**
 * The single display control, overlaid on the 3D preview. Switching it on
 * darkens the room and lights the lamp together; switching it off restores
 * daylight with the lamp off. There is deliberately no separate background
 * button — a customer only ever wants to see the product lit or unlit.
 */
export function SceneLightToggle({ className }: Props) {
  const { t } = useI18n();
  const lightEnabled = useConfigurator((s) => s.lightEnabled);
  const setSceneLit = useConfigurator((s) => s.setSceneLit);
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const isNight = environmentMode === "night";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        "pointer-events-auto gap-1.5 border-border/80 bg-background/90 text-xs font-medium shadow-sm backdrop-blur-sm",
        isNight && "border-white/20 bg-black/55 text-white hover:bg-black/70 hover:text-white",
        className,
      )}
      onClick={() => setSceneLit(!lightEnabled)}
      aria-pressed={lightEnabled}
      aria-label={lightEnabled ? t.turnLampOff : t.turnLampOn}
    >
      {lightEnabled ? <Lightbulb className="size-4" /> : <LightbulbOff className="size-4" />}
      {lightEnabled ? t.on : t.off}
    </Button>
  );
}
