import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { COUNTRY_THEMES } from "@/config/countryThemes";
import { SIZES } from "@/config/sizes";
import type { buildCartPayload } from "@/lib/configurator/cartPayload";
import type { PowerType } from "@/config/product";
import { useI18n } from "@/lib/i18n-context";

type SummaryPayload = ReturnType<typeof buildCartPayload>;

interface Props {
  summary: SummaryPayload;
  powerType: PowerType;
  priceLoading: boolean;
  formattedPrice: string | null;
}

export function ConfigurationSummary({ summary, powerType, priceLoading, formattedPrice }: Props) {
  const { t } = useI18n();

  return (
    <Card className="border-0 shadow-none" aria-label={t.summary}>
      <CardHeader className="px-0">
        <CardTitle className="text-base">{t.summary}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-0">
        <dl className="space-y-3">
          {summary.panels.map((panel, index) => (
            <div key={panel.id} className="space-y-2">
              {index > 0 && <Separator />}
              <dt className="text-sm font-semibold">
                {t.panelLabel} {index + 1}
              </dt>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{t.customText}</span>
                  <span className="text-right">{panel.customText || t.panelUntitled}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{t.design}</span>
                  <span className="text-right">
                    {t.countries[panel.country] ?? COUNTRY_THEMES[panel.country].label}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{t.size}</span>
                  <span className="text-right">{SIZES[panel.size].label}</span>
                </div>
              </div>
            </div>
          ))}

          {summary.display.map((row) => (
            <div key={row.key} className="flex justify-between gap-3 text-sm">
              <dt className="text-muted-foreground">{row.key === "power" ? t.power : t.artwork}</dt>
              <dd className="m-0 text-right">
                {row.key === "power"
                  ? (t.powerOptions[powerType]?.label ?? powerType)
                  : row.value}
              </dd>
            </div>
          ))}

          <Separator />
          <div className="flex justify-between gap-3 text-sm font-semibold">
            <dt>{t.total}</dt>
            <dd className="m-0">{priceLoading ? t.calculating : (formattedPrice ?? t.shownAtCart)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">{t.catalogPriceNote}</p>
      </CardContent>
    </Card>
  );
}
