import {
  FRANCE_FACE_BORDER_LAYOUT,
  getCountryTheme,
  type CountryId,
  type CountryTheme,
  type FaceBorderLayout,
} from "@/config/countryThemes";
import { SIZES, type SizeId } from "@/config/sizes";
import { layoutText, textExceedsTechnicalLimits, type TextLayoutResult } from "./textLayout";

/** Canvas raster used for the on-sign preview. Layout math matches this, not scene units. */
export const SIGN_FACE_TEXTURE_WIDTH = 1024;

/**
 * When artwork is present, lettering occupies the lower portion of the
 * printable area — same split as drawSignFace.
 */
export const ARTWORK_TEXT_HEIGHT_RATIO = 0.3;

/**
 * Floor on the lettering strip once the customer zooms their artwork up.
 * Artwork growth stops here rather than squeezing the text to nothing.
 */
export const MIN_TEXT_HEIGHT_RATIO = 0.18;

export interface SignFaceLayout {
  printable: { x: number; y: number; w: number; h: number };
  border: {
    color: string;
    inset: number;
    strokeWidth: number;
    radius: number;
  } | null;
}

/**
 * Inset applied to the printable area when a customer logo replaces the
 * country frame. Small on purpose: the artwork is the graphic at that point,
 * so it gets nearly the whole face.
 */
const ARTWORK_FACE_PAD_RATIO = 0.035;

/**
 * Printable area and optional EB10-style inset band.
 * Thickness is keyed to the shorter canvas edge so 25 / 35 / 120 cm stay proportional.
 * France proportions live on the theme (`faceBorderLayout`); all countries use inset bands.
 *
 * A customer logo takes the face over completely: the country frame (France's
 * red ring, the black rings on DE / CH / ES) is dropped so it cannot outline
 * the uploaded artwork, and the printable area grows to the full face.
 */
export function getSignFaceLayout(
  width: number,
  height: number,
  theme: Pick<CountryTheme, "faceBorder" | "faceBorderLayout">,
  hasArtwork = false,
): SignFaceLayout {
  if (hasArtwork) {
    const pad = Math.min(width, height) * ARTWORK_FACE_PAD_RATIO;
    return {
      printable: {
        x: pad,
        y: pad,
        w: Math.max(1, width - pad * 2),
        h: Math.max(1, height - pad * 2),
      },
      border: null,
    };
  }
  if (theme.faceBorder) {
    const minDim = Math.min(width, height);
    const proportions: FaceBorderLayout = theme.faceBorderLayout ?? FRANCE_FACE_BORDER_LAYOUT;
    const inset = minDim * proportions.inset;
    const strokeWidth = minDim * proportions.strokeWidth;
    const innerPad = minDim * proportions.innerPad;
    const radius = minDim * proportions.radius;
    const total = inset + strokeWidth + innerPad;
    return {
      printable: {
        x: total,
        y: total,
        w: Math.max(1, width - total * 2),
        h: Math.max(1, height - total * 2),
      },
      border: { color: theme.faceBorder, inset, strokeWidth, radius },
    };
  }
  const pad = width * 0.045;
  return {
    printable: { x: pad * 2, y: pad * 2, w: width - pad * 4, h: height - pad * 4 },
    border: null,
  };
}

export function printableTextBox(
  size: SizeId,
  country: CountryId,
  hasArtwork: boolean,
): { boxWidth: number; boxHeight: number } {
  const option = SIZES[size];
  const theme = getCountryTheme(country);
  const width = SIGN_FACE_TEXTURE_WIDTH;
  const height = Math.max(1, Math.round(width / option.aspect));
  const layout = getSignFaceLayout(width, height, theme, hasArtwork);
  return {
    boxWidth: layout.printable.w,
    boxHeight: hasArtwork ? layout.printable.h * ARTWORK_TEXT_HEIGHT_RATIO : layout.printable.h,
  };
}

export interface PreviewTextPanel {
  customText: string;
  fontScale: number;
  size: SizeId;
  country: CountryId;
}

/** Same box the 3D CanvasTexture uses, so checkout cannot accept non-printable copy. */
export function panelPreviewTextLayout(
  panel: PreviewTextPanel,
  hasArtwork: boolean,
): TextLayoutResult {
  const box = printableTextBox(panel.size, panel.country, hasArtwork);
  return layoutText({
    text: panel.customText,
    fontScale: panel.fontScale,
    boxWidth: box.boxWidth,
    boxHeight: box.boxHeight,
  });
}

export function panelTextFitsPreview(panel: PreviewTextPanel, hasArtwork: boolean): boolean {
  if (textExceedsTechnicalLimits(panel.customText)) return false;
  return !panelPreviewTextLayout(panel, hasArtwork).overflow;
}
