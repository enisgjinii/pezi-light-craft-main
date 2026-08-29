import { Button } from "@/components/ui/button";
import type { UploadedArtwork } from "@/store/configurator";
import { useConfigurator } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { StackPanelCard } from "./StackPanelCard";

interface Props {
  artworkByPanel: Record<string, UploadedArtwork>;
  linePrices: Array<string | null>;
  onFile: (panelId: string, file: File) => void;
  onClearFile: (panelId: string) => void;
}

export function LampStack({ artworkByPanel, linePrices, onFile, onClearFile }: Props) {
  const { t } = useI18n();
  const panels = useConfigurator((s) => s.panels);
  const addPanel = useConfigurator((s) => s.addPanel);

  return (
    <section className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#c47a45]">{t.stackTitle}</p>
      <div className="space-y-3">
        {panels.map((panel, index) => (
          <StackPanelCard
            key={panel.id}
            panel={panel}
            panelIndex={index}
            artwork={artworkByPanel[panel.id] ?? null}
            formattedPrice={linePrices[index] ?? null}
            onFile={(file) => onFile(panel.id, file)}
            onClearFile={() => onClearFile(panel.id)}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={addPanel}
        disabled={panels.length >= 6}
      >
        {t.addPanel}
      </Button>
    </section>
  );
}
