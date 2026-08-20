import type { Messages } from "@/lib/i18n";
import type { CheckoutErrorCode } from "@/lib/configurator/checkout";

export function cartBlockMessage(t: Messages, code?: CheckoutErrorCode): string | null {
  switch (code) {
    case "text_overflow":
      return t.cartBlockedOverflow;
    case "upload_in_progress":
    case "upload_error":
      return t.cartBlockedUpload;
    case "invalid_stack":
      return t.cartBlockedStack;
    case "store_mapping":
      return t.cartBlockedMapping;
    case "cart_integration":
      return t.cartBlockedIntegration;
    default:
      return null;
  }
}
