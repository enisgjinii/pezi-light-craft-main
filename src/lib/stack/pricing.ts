import { FORMATS, POWER_SOURCES, PRICING, type PowerId } from "@/config/stack";
import type { StackPanel } from "@/store/stack";

export interface LineItem {
  id: string;
  label: string;
  detail?: string;
  amount: number;
}

export interface Quote {
  items: LineItem[];
  subtotal: number;
  tax: number;
  total: number;
  currency: string;
}

const money = (value: number) => Math.round(value * 100) / 100;

export function formatMoney(amount: number, currency = PRICING.currency): string {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amount);
}

/** Itemised quote derived from the live stack — panels, format multipliers, power. */
export function quoteStack(panels: StackPanel[], power: PowerId): Quote {
  const items: LineItem[] = [];

  for (const [index, panel] of panels.entries()) {
    const format = FORMATS[panel.format];
    items.push({
      id: panel.id,
      label: `Panel ${index + 1} · ${format.label}`,
      detail: panel.text.trim() ? `"${panel.text.trim().toUpperCase()}"` : "No text",
      amount: money(PRICING.panelBase * format.multiplier),
    });
  }

  items.push({ id: "frame", label: "Mounting pole & base", amount: PRICING.frame });

  const powerOption = POWER_SOURCES.find((p) => p.id === power) ?? POWER_SOURCES[0]!;
  items.push({
    id: "power",
    label: `Power · ${powerOption.label}`,
    detail: powerOption.hint,
    amount: powerOption.price,
  });

  const subtotal = money(items.reduce((sum, item) => sum + item.amount, 0));
  const tax = money(subtotal * PRICING.taxRate);

  return { items, subtotal, tax, total: money(subtotal + tax), currency: PRICING.currency };
}
