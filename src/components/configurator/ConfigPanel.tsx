import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useConfiguratorCommerce } from "@/hooks/useConfiguratorCommerce";
import { stackAllowsLogoUpload } from "@/lib/configurator/upload";
import { InspirationsPicker } from "./InspirationsPicker";
import { LampStack } from "./LampStack";
import { UploadField } from "./UploadField";
import { ConfigurationSummary } from "./ConfigurationSummary";
import { PowerSceneControls } from "./PowerSceneControls";
import { OrderActions } from "./OrderActions";
import { TrustTags } from "./TrustTags";
import { MobileConfigPanel } from "./MobileConfigPanel";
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
    checkout,
    checkoutBlock,
    commerceNotice,
    priceLoading,
    pricingAvailable,
    cartIntegrationAvailable,
    linePrices,
    submitting,
    addToCart,
  } = useConfiguratorCommerce(artwork);

  const logoAllowed = stackAllowsLogoUpload(state.panels.map((panel) => panel.size));

  useEffect(() => {
    if (!logoAllowed && artwork) onClearFile();
  }, [artwork, logoAllowed, onClearFile]);

  const resetConfiguration = () => {
    state.reset();
    onClearFile();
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

        <Card className="border-0 shadow-none">
          <CardContent className="px-0 pt-0">
            <InspirationsPicker
              value={state.activeInspirationId}
              onChange={state.loadInspiration}
            />
          </CardContent>
        </Card>

        <LampStack artwork={artwork} linePrices={linePrices} />

        <PowerSceneControls />

        {logoAllowed ? (
          <>
            <p className="text-xs text-muted-foreground">{t.artworkNotice}</p>
            <UploadField
              artwork={artwork}
              sizes={state.panels.map((panel) => panel.size)}
              onFile={onFile}
              onClear={onClearFile}
            />
          </>
        ) : null}

        <ConfigurationSummary
          panels={state.panels}
          artwork={artwork}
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

        <TrustTags />
      </div>
    </div>
  );
}
