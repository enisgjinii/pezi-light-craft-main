import { SIZE_ORDER, type SizeId } from "@/config/sizes";
import type { UploadedArtwork } from "@/store/configurator";
import type { ConfiguratorPanel } from "@/store/configurator";
import { logoSurchargeEur } from "@/lib/configurator/upload";
import { useI18n } from "@/lib/i18n-context";
import { SECTION_HEADING } from "./peziUi";

const DISCOUNT_THRESHOLD = 3;

interface Props {
  panels: ConfiguratorPanel[];
  artwork: UploadedArtwork | null;
  linePrices: Array<string | null>;
  priceLoading: boolean;
  formattedPrice: string | null;
}

function interpolate(template: string, vars: Record<string, string | number>) {
  return Object.entries(vars).reduce(
    (value, [key, next]) => value.replaceAll(`{${key}}`, String(next)),
    template,
  );
}

export function ConfigurationSummary({
  panels,
  artwork,
  linePrices,
  priceLoading,
  formattedPrice,
}: Props) {
  const { t } = useI18n();
  const preview = artwork?.previewUrl;
  const counts = SIZE_ORDER.reduce<Record<SizeId, number>>(
    (acc, size) => {
      acc[size] = panels.filter((panel) => panel.size === size).length;
      return acc;
    },
    { s25: 0, s35: 0, s120: 0 },
  );

  const discountHints = SIZE_ORDER.flatMap((size) => {
    const count = counts[size];
    if (count === 0 || count >= DISCOUNT_THRESHOLD) return [];
    const remaining = DISCOUNT_THRESHOLD - count;
    return [
      interpolate(t.discountHint, {
        count: remaining,
        format: t.catalogFormats[size],
      }),
    ];
  });

  const logoFee =
    artwork && (artwork.status === "ready" || artwork.status === "uploading")
      ? logoSurchargeEur(panels.map((panel) => panel.size))
      : null;

  return (
    <section className="space-y-3" aria-label={t.summary}>
      <p className={SECTION_HEADING}>{t.summary}</p>

      {preview ? (
        <div className="flex justify-center">
          <div className="w-36 overflow-hidden rounded-sm border-[3px] border-[#c41e3a] bg-[#f7f1e6] p-1.5 shadow-sm">
            <img
              src={preview}
              alt={t.previewOf.replace("{filename}", artwork?.filename ?? "")}
              className="aspect-[4/3] w-full bg-white object-cover"
            />
          </div>
        </div>
      ) : null}

      <ul className="space-y-1.5 text-sm">
        {panels.map((panel, index) => {
          const product = interpolate(t.lightboxProduct, { format: t.catalogFormats[panel.size] });
          const price = linePrices[index];
          return (
            <li key={panel.id} className="flex justify-between gap-3">
              <span>
                {interpolate(t.quantityLine, { count: 1, product })}
              </span>
              <span className="shrink-0 font-medium">
                {priceLoading && !price ? t.calculating : (price ?? t.shownAtCart)}
              </span>
            </li>
          );
        })}
        {logoFee != null ? (
          <li className="flex justify-between gap-3">
            <span>{t.artwork}</span>
            <span className="shrink-0 font-medium">
              {logoFee === 0 ? t.logoPriceMega : `+${logoFee} €`}
            </span>
          </li>
        ) : null}
      </ul>

      <div className="flex justify-between gap-3 text-sm font-semibold">
        <span>{t.total}</span>
        <span>{priceLoading ? t.calculating : (formattedPrice ?? t.shownAtCart)}</span>
      </div>

      {discountHints.map((hint) => (
        <p key={hint} className="text-xs italic text-muted-foreground">
          {hint}
        </p>
      ))}
      <p className="text-xs italic text-muted-foreground">{t.discountShopNote}</p>
    </section>
  );
}
