import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useConfiguratorCommerce } from "@/hooks/useConfiguratorCommerce";
import { useI18n } from "@/lib/i18n-context";
import { ConfigurationSummary } from "./ConfigurationSummary";
import { LampStack } from "./LampStack";
import { OrderActions } from "./OrderActions";
import { PowerSceneControls } from "./PowerSceneControls";
import type { ConfigPanelProps } from "./ConfigPanel";

// Artwork no longer has a step of its own: each lamp card carries its own
// upload field, so the file always sits next to the lightbox it belongs to.
const STEP_COUNT = 3;

export function MobileConfigPanel({ artworkByPanel, onFile, onClearFile }: ConfigPanelProps) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const {
    state,
    checkout,
    checkoutBlock,
    commerceNotice,
    priceLoading,
    pricingAvailable,
    cartIntegrationAvailable,
    linePrices,
    submitting,
    addToCart,
  } = useConfiguratorCommerce(artworkByPanel);

  const stepLabels = [t.steps.panels, t.steps.lighting, t.steps.review];
  const stepHints = [t.artworkNotice, t.powerSharedHint, t.checkoutNotice];
  const isLastStep = step === STEP_COUNT - 1;
  const progressValue = ((step + 1) / STEP_COUNT) * 100;

  const goNext = () => setStep((current) => Math.min(current + 1, STEP_COUNT - 1));
  const goBack = () => setStep((current) => Math.max(current - 1, 0));

  const resetConfiguration = () => {
    state.reset();
    toast.success(t.resetDone);
  };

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
            <LampStack
              artworkByPanel={artworkByPanel}
              linePrices={linePrices}
              onFile={onFile}
              onClearFile={onClearFile}
            />
          )}

          {step === 1 && <PowerSceneControls />}

          {step === 2 && (
            <div className="space-y-3">
              <ConfigurationSummary
                panels={state.panels}
                artworkByPanel={artworkByPanel}
                linePrices={linePrices}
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
              <OrderActions onReset={resetConfiguration} />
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
