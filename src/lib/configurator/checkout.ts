import type { SizeId } from "@/config/sizes";
import { purchasableCatalogId } from "@/config/catalog";
import { parseArtworkReference } from "./artworkRef";
import { panelTextFitsPreview } from "./signFace";
import type { PowerType } from "@/config/product";
import type { ConfiguratorPanel, UploadedArtwork } from "@/store/configurator";

export type CheckoutErrorCode =
  "text_overflow" | "upload_in_progress" | "upload_error" | "store_mapping" | "cart_integration";

export interface CheckoutError {
  code: CheckoutErrorCode;
  panelId?: string;
}

export interface CheckoutValidity {
  isValidForCheckout: boolean;
  errors: CheckoutError[];
  pricingAvailable: boolean;
  cartIntegrationAvailable: boolean;
}

export interface CheckoutInput {
  panels: ConfiguratorPanel[];
  powerType: PowerType;
  /** One entry per lamp that has a file, keyed by panel id. */
  artworkByPanel: Record<string, UploadedArtwork>;
  pricingAvailable: boolean;
  cartIntegrationAvailable: boolean;
}

export function hasActiveArtwork(artwork: UploadedArtwork | null | undefined): boolean {
  return Boolean(
    artwork &&
    (artwork.status === "ready" || artwork.status === "uploading" || artwork.status === "reading"),
  );
}

export function panelTextFits(
  panel: Pick<ConfiguratorPanel, "customText" | "fontScale" | "size" | "country">,
  hasArtwork = false,
): boolean {
  return panelTextFitsPreview(panel, hasArtwork);
}

/** A size can check out when Woo has a purchasable id — variation or simple product. */
export function hasCatalogMapping(size: SizeId, powerType: PowerType): boolean {
  return purchasableCatalogId(size, powerType) != null;
}

export function evaluateCheckout(input: CheckoutInput): CheckoutValidity {
  const errors: CheckoutError[] = [];

  for (const panel of input.panels) {
    const artwork = input.artworkByPanel[panel.id] ?? null;
    if (!panelTextFits(panel, hasActiveArtwork(artwork))) {
      errors.push({ code: "text_overflow", panelId: panel.id });
    }
    if (!hasCatalogMapping(panel.size, input.powerType)) {
      errors.push({ code: "store_mapping", panelId: panel.id });
    }
    if (artwork?.status === "reading" || artwork?.status === "uploading") {
      errors.push({ code: "upload_in_progress", panelId: panel.id });
    }
    if (artwork?.status === "error") {
      errors.push({ code: "upload_error", panelId: panel.id });
    }
    if (artwork?.reference && parseArtworkReference(artwork.reference) == null) {
      errors.push({ code: "upload_error", panelId: panel.id });
    }
  }

  if (!input.cartIntegrationAvailable) {
    errors.push({ code: "cart_integration" });
  }

  return {
    isValidForCheckout: errors.length === 0,
    errors,
    pricingAvailable: input.pricingAvailable,
    cartIntegrationAvailable: input.cartIntegrationAvailable,
  };
}

export function firstCheckoutError(validity: CheckoutValidity): CheckoutError | undefined {
  return validity.errors[0];
}
