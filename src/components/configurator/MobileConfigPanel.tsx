import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { POWER_OPTIONS } from "@/config/product";
import { stackHasSimplePowerProduct } from "@/lib/configurator/powerSupply";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useConfiguratorCommerce } from "@/hooks/useConfiguratorCommerce";
import { useI18n } from "@/lib/i18n-context";
import { ConfigurationSummary } from "./ConfigurationSummary";
import { InspirationsPicker } from "./InspirationsPicker";
import { OptionGroup } from "./OptionGroup";
import { PanelEditorFields } from "./PanelEditorFields";
import { UploadField } from "./UploadField";
import type { UploadedArtwork } from "@/store/configurator";

interface Props {
  artwork: UploadedArtwork | null;
  onFile: (file: File) => void;
  onClearFile: () => void;
}

const STEP_COUNT = 4;

function PanelTabLabel({ index, label }: { index: number; label: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <Badge variant="secondary" className="size-5 shrink-0 justify-center p-0 text-[0.65rem]">
        {index + 1}
      </Badge>
      <span className="max-w-[5.5rem] truncate text-xs sm:max-w-[7rem]">{label}</span>
    </span>
  );
}

export function MobileConfigPanel({ artwork, onFile, onClearFile }: Props) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [activePanelId, setActivePanelId] = useState<string | null>(null);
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

  const stepLabels = [t.steps.panels, t.steps.lighting, t.steps.artwork, t.steps.review];
  const stepHints = [t.panelHint, t.powerSharedHint, t.artworkNotice, t.checkoutNotice];
  const megaPowerNote = stackHasSimplePowerProduct(state.panels.map((panel) => panel.size));
  const isLastStep = step === STEP_COUNT - 1;
  const progressValue = ((step + 1) / STEP_COUNT) * 100;

  useEffect(() => {
    if (state.panels.length === 0) return;
    if (!activePanelId || !state.panels.some((panel) => panel.id === activePanelId)) {
      setActivePanelId(state.panels[0]?.id ?? null);
    }
  }, [activePanelId, state.panels]);

  const goNext = () => setStep((current) => Math.min(current + 1, STEP_COUNT - 1));
  const goBack = () => setStep((current) => Math.max(current - 1, 0));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3 pb-2 [scrollbar-gutter:stable]">
      <Card className="border-0 shadow-none">
        <CardHeader className="px-0 pb-2">
          <CardTitle className="text-base">{t.title}</CardTitle>
        </CardHeader>
      </Card>

      <div className="space-y-2" aria-label={stepLabels[step]}>
        <p className="text-sm font-semibold">
          {step + 1}/{STEP_COUNT} · {stepLabels[step]}
        </p>
        <Progress value={progressValue} aria-label={stepLabels[step] ?? t.title} />
        <p className="text-xs text-muted-foreground">{stepHints[step]}</p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {step === 0 && (
          <>
          <Card className="border-0 shadow-none">
            <CardContent className="px-0 pt-0">
              <InspirationsPicker
                value={state.activeInspirationId}
                onChange={state.loadInspiration}
              />
            </CardContent>
          </Card>
          <Card className="border-0 shadow-none">
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 px-0">
              <CardTitle className="text-base">{t.stackTitle}</CardTitle>
              <Badge variant="secondary">{state.panels.length}/6</Badge>
            </CardHeader>
            <CardContent className="space-y-4 px-0">
              <Tabs
                value={activePanelId ?? state.panels[0]?.id ?? "panel-0"}
                onValueChange={setActivePanelId}
              >
                <TabsList className="h-auto w-full justify-start overflow-x-auto">
                  {state.panels.map((panel, index) => (
                    <TabsTrigger key={panel.id} value={panel.id} className="shrink-0">
                      <PanelTabLabel
                        index={index}
                        label={panel.customText || t.panelUntitled}
                      />
                    </TabsTrigger>
                  ))}
                </TabsList>

                {state.panels.map((panel, index) => (
                  <TabsContent key={panel.id} value={panel.id} className="pt-4">
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {t.panelLabel} {index + 1}
                      </span>
                      <div className="flex items-center">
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
                    <PanelEditorFields
                      panel={panel}
                      panelIndex={index}
                      panelSizes={state.panels.map((item) => item.size)}
                      artwork={artwork}
                      onUpdate={(patch) => state.updatePanel(panel.id, patch)}
                      textAreaId={`mobile-panel-text-${panel.id}`}
                    />
                  </TabsContent>
                ))}
              </Tabs>

              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={state.addPanel}
                disabled={state.panels.length >= 6}
              >
                {t.addPanel}
              </Button>
            </CardContent>
          </Card>
          </>
        )}

        {step === 1 && (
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
                options={POWER_OPTIONS.map((option) => ({
                  id: option.id,
                  label: t.powerOptions[option.id]?.label ?? option.label,
                  hint: t.powerOptions[option.id]?.hint ?? option.hint,
                }))}
              />
              {megaPowerNote ? (
                <p className="text-xs text-muted-foreground">{t.powerMegaNote}</p>
              ) : null}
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
            </CardContent>
          </Card>
        )}

        {step === 2 && <UploadField artwork={artwork} onFile={onFile} onClear={onClearFile} />}

        {step === 3 && (
          <div className="space-y-3">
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
            {(commerceNotice || checkoutBlock) && (
              <p className="text-xs text-destructive" role="alert">
                {commerceNotice ?? cartBlockMessage(t, checkoutBlock?.code)}
              </p>
            )}
          </div>
        )}
      </div>
      </div>

      <Card className="shrink-0 rounded-none border-0 shadow-none">
        <CardFooter
          className={
            step === 0
              ? "grid grid-cols-1 gap-2 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
              : "grid grid-cols-2 gap-2 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          }
        >
          {step === 0 ? (
            <Button type="button" onClick={goNext}>
              {t.stepNext}
            </Button>
          ) : isLastStep ? (
            <>
              <Button type="button" variant="secondary" onClick={goBack}>
                {t.stepBack}
              </Button>
              <Button
                type="button"
                onClick={addToCart}
                disabled={submitting || !checkout.isValidForCheckout}
              >
                {submitting ? t.addingToCart : t.cart}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" onClick={goBack}>
                {t.stepBack}
              </Button>
              <Button type="button" onClick={goNext}>
                {t.stepNext}
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
