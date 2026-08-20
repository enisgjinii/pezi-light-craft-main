import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { POWER_OPTIONS } from "@/config/product";
import { SIZES } from "@/config/sizes";
import { stackHasSimplePowerProduct } from "@/lib/configurator/powerSupply";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useConfiguratorCommerce } from "@/hooks/useConfiguratorCommerce";
import { InspirationsPicker } from "./InspirationsPicker";
import { OptionGroup } from "./OptionGroup";
import { UploadField } from "./UploadField";
import { ConfigurationSummary } from "./ConfigurationSummary";
import { MobileConfigPanel } from "./MobileConfigPanel";
import { PanelEditorFields } from "./PanelEditorFields";
import type { UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { useIsMobile } from "@/hooks/use-mobile";

interface Props {
  artwork: UploadedArtwork | null;
  onFile: (file: File) => void;
  onClearFile: () => void;
}

export function ConfigPanel({ artwork, onFile, onClearFile }: Props) {
  const isMobile = useIsMobile();
  if (isMobile) {
    return <MobileConfigPanel artwork={artwork} onFile={onFile} onClearFile={onClearFile} />;
  }
  return <DesktopConfigPanel artwork={artwork} onFile={onFile} onClearFile={onClearFile} />;
}

function DesktopConfigPanel({ artwork, onFile, onClearFile }: Props) {
  const { t } = useI18n();
  const {
    state,
    summary,
    checkout,
    checkoutBlock,
    commerceNotice,
    priceLoading,
    pricingAvailable,
    cartIntegrationAvailable,
    submitting,
    addToCart,
  } = useConfiguratorCommerce(artwork);

  const megaPowerNote = stackHasSimplePowerProduct(state.panels.map((panel) => panel.size));
  const expandedKeys = state.panels.filter((panel) => panel.expanded).map((panel) => panel.id);

  const resetConfiguration = () => {
    state.reset();
    onClearFile();
    toast.success(t.resetDone);
  };

  const handleExpandedChange = (keys: string[]) => {
    const next = new Set(keys);
    state.panels.forEach((panel) => {
      if (panel.expanded !== next.has(panel.id)) {
        state.togglePanel(panel.id);
      }
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 [scrollbar-gutter:stable]">
      <Card className="border-0 shadow-none">
        <CardHeader className="gap-2 px-0 pb-2">
          <div className="min-w-0 space-y-1">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-[#c47a45]">
              {t.eyebrow}
            </CardDescription>
            <CardTitle className="text-xl">{t.title}</CardTitle>
            <CardDescription>{t.subtitle}</CardDescription>
          </div>
        </CardHeader>
      </Card>

      <Card className="border-0 shadow-none">
        <CardContent className="px-0 pt-0">
          <InspirationsPicker
            value={state.activeInspirationId}
            onChange={state.loadInspiration}
          />
        </CardContent>
      </Card>

      <Card className="border-0 shadow-none">
        <CardHeader className="gap-2 px-0">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{t.stackTitle}</CardTitle>
            <Badge variant="secondary">{state.panels.length}/6</Badge>
          </div>
          <CardDescription>{t.panelHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 px-0">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={state.addPanel}
            disabled={state.panels.length >= 6}
          >
            {t.addPanel}
          </Button>

          <Accordion
            type="multiple"
            value={expandedKeys}
            onValueChange={handleExpandedChange}
            className="space-y-2"
          >
            {state.panels.map((panel, index) => (
              <AccordionItem key={panel.id} value={panel.id} className="border-0">
                <div className="flex w-full items-stretch gap-1">
                  <AccordionTrigger className="min-w-0 flex-1 gap-2 px-0 py-2.5 hover:no-underline [&>svg]:hidden">
                    <Badge variant="secondary" className="shrink-0">
                      {index + 1}
                    </Badge>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-semibold">
                        {panel.customText || t.panelUntitled}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {SIZES[panel.size].label}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <div className="flex shrink-0 items-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`${t.movePanelUp} ${index + 1}`}
                      onClick={() => state.movePanel(panel.id, -1)}
                      disabled={!state.canMovePanel(panel.id, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`${t.movePanelDown} ${index + 1}`}
                      onClick={() => state.movePanel(panel.id, 1)}
                      disabled={!state.canMovePanel(panel.id, 1)}
                    >
                      ↓
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`${t.removePanel} ${index + 1}`}
                      onClick={() => state.removePanel(panel.id)}
                      disabled={state.panels.length <= 1}
                    >
                      −
                    </Button>
                  </div>
                </div>
                <AccordionContent className="px-0 pb-4 pt-1">
                  <PanelEditorFields
                    panel={panel}
                    panelIndex={index}
                    panelSizes={state.panels.map((item) => item.size)}
                    artwork={artwork}
                    onUpdate={(patch) => state.updatePanel(panel.id, patch)}
                    textAreaId={`panel-text-${panel.id}`}
                  />
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-none">
        <CardHeader className="px-0">
          <CardTitle className="text-base">
            {t.power} &amp; {t.lighting.toLowerCase()}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-0">
          <OptionGroup
            legend={t.power}
            columns={2}
            presentation="power"
            value={state.powerType}
            onChange={(id) => state.setPowerType(id as never)}
            options={POWER_OPTIONS.map((o) => ({
              id: o.id,
              label: t.powerOptions[o.id]?.label ?? o.label,
              hint: t.powerOptions[o.id]?.hint ?? o.hint,
            }))}
          />
          <p className="text-xs text-muted-foreground">{t.powerSharedHint}</p>
          {megaPowerNote ? (
            <p className="text-xs text-muted-foreground">{t.powerMegaNote}</p>
          ) : null}
          <div className="grid grid-cols-2 gap-4">
            <OptionGroup
              legend={t.ambience}
              columns={2}
              value={state.environmentMode}
              onChange={(id) => state.setEnvironmentMode(id as never)}
              options={[
                { id: "day", label: t.day },
                { id: "night", label: t.night },
              ]}
            />
            <OptionGroup
              legend={t.lighting}
              columns={2}
              value={state.lightEnabled ? "on" : "off"}
              onChange={(id) => state.setLightEnabled(id === "on")}
              options={[
                { id: "on", label: t.on },
                { id: "off", label: t.off },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">{t.artworkNotice}</p>
      <UploadField artwork={artwork} onFile={onFile} onClear={onClearFile} />

      <ConfigurationSummary
        summary={summary}
        powerType={state.powerType}
        priceLoading={priceLoading}
        formattedPrice={state.price.formatted}
      />

      {!pricingAvailable && (
        <p className="text-xs text-muted-foreground" role="status">
          {t.storeUnavailable}
        </p>
      )}
      {pricingAvailable && !cartIntegrationAvailable && (
        <p className="text-xs text-muted-foreground" role="status">
          {t.cartBlockedIntegration}
        </p>
      )}
      <p className="text-xs text-muted-foreground" role="status">
        {t.checkoutNotice}
      </p>
      {(commerceNotice || checkoutBlock) && (
        <p className="text-xs text-destructive" role="alert">
          {commerceNotice ?? cartBlockMessage(t, checkoutBlock?.code)}
        </p>
      )}

      <Separator />

      <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2">
        <Button type="button" variant="secondary" onClick={resetConfiguration}>
          {t.reset}
        </Button>
        <Button
          type="button"
          className="w-full"
          onClick={addToCart}
          disabled={submitting || !checkout.isValidForCheckout}
        >
          {submitting ? t.addingToCart : t.cart}
        </Button>
      </div>
      </div>
    </div>
  );
}
