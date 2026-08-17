import { TEXT_LIMITS } from "@/config/product";
import { SIZES, getSignDimensions, type SizeId } from "@/config/sizes";
import { purchasableCatalogId } from "@/config/catalog";
import { isValidStackOrder } from "./schema";
import { layoutText } from "./textLayout";
import { parseArtworkReference } from "./artworkRef";
import type { PowerType } from "@/config/product";
import type { ConfiguratorPanel, UploadedArtwork } from "@/store/configurator";

export type CheckoutErrorCode =
  | "text_overflow"
  | "upload_in_progress"
  | "upload_error"
  | "invalid_stack"
  | "store_mapping"
  | "cart_integration";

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
  artwork: UploadedArtwork | null;
  pricingAvailable: boolean;
  cartIntegrationAvailable: boolean;
}

export function panelTextFits(
  panel: Pick<ConfiguratorPanel, "customText" | "fontScale" | "size">,
): boolean {
  const rawLines = panel.customText.split("\n").length;
  if (panel.customText.length > TEXT_LIMITS.maxCharacters) return false;
  if (rawLines > TEXT_LIMITS.maxLines) return false;
  const dims = getSignDimensions(SIZES[panel.size]);
  const layout = layoutText({
    text: panel.customText,
    boxWidth: dims.width,
    boxHeight: dims.height * 0.8,
    fontScale: panel.fontScale,
  });
  return !layout.overflow;
}

/** A size can check out when Woo has a purchasable id — variation or simple product. */
export function hasCatalogMapping(size: SizeId, powerType: PowerType): boolean {
  return purchasableCatalogId(size, powerType) != null;
}

export function evaluateCheckout(input: CheckoutInput): CheckoutValidity {
  const errors: CheckoutError[] = [];

  if (!isValidStackOrder(input.panels.map((panel) => panel.size))) {
    errors.push({ code: "invalid_stack" });
  }

  for (const panel of input.panels) {
    if (!panelTextFits(panel)) {
      errors.push({ code: "text_overflow", panelId: panel.id });
    }
    if (!hasCatalogMapping(panel.size, input.powerType)) {
      errors.push({ code: "store_mapping", panelId: panel.id });
    }
  }

  if (input.artwork?.status === "reading" || input.artwork?.status === "uploading") {
    errors.push({ code: "upload_in_progress" });
  }
  if (input.artwork?.status === "error") {
    errors.push({ code: "upload_error" });
  }
  if (input.artwork?.reference && parseArtworkReference(input.artwork.reference) == null) {
    errors.push({ code: "upload_error" });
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
