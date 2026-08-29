import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useConfiguratorCommerce } from "@/hooks/useConfiguratorCommerce";
import { LampStack } from "./LampStack";
import { ConfigurationSummary } from "./ConfigurationSummary";
import { PowerSceneControls } from "./PowerSceneControls";
import { OrderActions } from "./OrderActions";
import { MobileConfigPanel } from "./MobileConfigPanel";
import type { UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { useIsMobile } from "@/hooks/use-mobile";

export interface ConfigPanelProps {
  artworkByPanel: Record<string, UploadedArtwork>;
  onFile: (panelId: string, file: File) => void;
  onClearFile: (panelId: string) => void;
}

export function ConfigPanel(props: ConfigPanelProps) {
  const isMobile = useIsMobile();
  return isMobile ? <MobileConfigPanel {...props} /> : <DesktopConfigPanel {...props} />;
}

function DesktopConfigPanel({ artworkByPanel, onFile, onClearFile }: ConfigPanelProps) {
  const { t } = useI18n();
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

  const resetConfiguration = () => {
    state.reset();
    toast.success(t.resetDone);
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

        <p className="text-xs text-muted-foreground">{t.artworkNotice}</p>

        <LampStack
          artworkByPanel={artworkByPanel}
          linePrices={linePrices}
          onFile={onFile}
          onClearFile={onClearFile}
        />

        <PowerSceneControls />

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
  );
}
