import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useConfigurator } from "@/store/configurator";
import { buildCartPayload, toConfigurationPayload } from "@/lib/configurator/cartPayload";
import { evaluateCheckout, firstCheckoutError } from "@/lib/configurator/checkout";
import { requestParentNavigate } from "@/lib/configurator/embed";
import { cartBlockMessage } from "@/lib/configurator/cartMessages";
import { useI18n } from "@/lib/i18n-context";
import type { UploadedArtwork } from "@/store/configurator";

export function useConfiguratorCommerce(artworkByPanel: Record<string, UploadedArtwork>) {
  const { t } = useI18n();
  const state = useConfigurator();
  const [submitting, setSubmitting] = useState(false);
  const [priceLoading, setPriceLoading] = useState(false);
  const [pricingAvailable, setPricingAvailable] = useState(false);
  const [cartIntegrationAvailable, setCartIntegrationAvailable] = useState(false);
  const [commerceNotice, setCommerceNotice] = useState<string | null>(null);
  const [linePrices, setLinePrices] = useState<Array<string | null>>([]);

  const payload = useMemo(() => toConfigurationPayload(state), [state]);
  const summary = useMemo(() => buildCartPayload(state), [state]);
  const sizeSignature = state.panels.map((panel) => panel.size).join(",");

  const checkout = useMemo(
    () =>
      evaluateCheckout({
        panels: state.panels,
        powerType: state.powerType,
        artworkByPanel,
        pricingAvailable,
        cartIntegrationAvailable,
      }),
    [artworkByPanel, cartIntegrationAvailable, pricingAvailable, state.panels, state.powerType],
  );
  const checkoutBlock = firstCheckoutError(checkout);

  useEffect(() => {
    let cancelled = false;
    setPriceLoading(true);
    import("@/lib/woo.functions")
      .then(({ getPricing }) =>
        getPricing({
          data: { powerType: state.powerType, sizes: state.panels.map((panel) => panel.size) },
        }),
      )
      .then((result) => {
        if (cancelled) return;
        setPricingAvailable(!result.unavailable);
        setCartIntegrationAvailable(result.cartIntegrationAvailable);
        state.setPrice({
          amount: result.amount,
          currency: result.currency,
          formatted: result.formatted,
        });
        setLinePrices((result.lines ?? []).map((line) => line.formatted));
      })
      .catch(() => {
        if (cancelled) return;
        setPricingAvailable(false);
        setCartIntegrationAvailable(false);
        setLinePrices([]);
      })
      .finally(() => !cancelled && setPriceLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.powerType, sizeSignature]);

  const addToCart = async () => {
    if (!checkout.isValidForCheckout) {
      const message = cartBlockMessage(t, checkoutBlock?.code);
      if (message) toast.error(message);
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setCommerceNotice(null);
    try {
      const { addConfiguredItemToCart } = await import("@/lib/woo.functions");
      const result = await addConfiguredItemToCart({ data: payload });
      if (result.ok && result.cartUrl) {
        toast.success(result.message);
        requestParentNavigate(result.cartUrl);
        return;
      }
      const message =
        result.code === "plugin_missing"
          ? t.pluginMissing
          : result.code === "store_not_configured"
            ? t.cartBlockedIntegration
            : result.message || t.storeError;
      setCommerceNotice(message);
      toast.error(message);
    } catch (error) {
      console.error(error);
      toast.error(t.storeError);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    state,
    summary,
    checkout,
    checkoutBlock,
    commerceNotice,
    priceLoading,
    pricingAvailable,
    cartIntegrationAvailable,
    linePrices,
    submitting,
    addToCart,
  };
}
