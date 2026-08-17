import { cn } from "@/lib/utils";
import { FLAG_SRC, type FlagCode } from "@/lib/configurator/flags";
import {
  Battery,
  CirclePower,
  Lamp,
  Lightbulb,
  Moon,
  Plug,
  Ruler,
  Sun,
  type LucideIcon,
} from "lucide-react";

export interface OptionItem {
  id: string;
  label: string;
  hint?: string;
  /** ISO 3166-1 alpha-2 country code for the supplied flag asset. */
  flag?: string;
  swatch?: { face: string; frame: string; faceBorder?: string | null };
}

interface Props {
  legend: string;
  options: OptionItem[];
  value: string;
  onChange: (id: string) => void;
  columns?: 2 | 3;
  /** Compact image-led choice tiles used by the Inspiration section. */
  presentation?: "default" | "swatch" | "featured";
}

export function OptionGroup({
  legend,
  options,
  value,
  onChange,
  columns = 3,
  presentation = "default",
}: Props) {
  return (
    <fieldset className="cfg-field">
      <legend className="cfg-legend">{legend}</legend>
      <div
        role="radiogroup"
        aria-label={legend}
        className={cn(
          "cfg-option-group",
          columns === 2 ? "cfg-option-group--2" : "cfg-option-group--3",
        )}
      >
        {options.map((option) => {
          const selected = option.id === value;
          const Icon = getOptionIcon(option.id, presentation);

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={cn(
                "cfg-choice",
                presentation === "swatch"
                  ? "cfg-choice--swatch"
                  : presentation === "featured"
                    ? "cfg-choice--featured"
                    : "cfg-choice--default",
                selected && "is-selected",
              )}
              onClick={() => onChange(option.id)}
            >
              {option.swatch && (
                <span
                  aria-hidden
                  className="cfg-swatch"
                  style={{
                    backgroundColor: option.swatch.face,
                    borderColor: option.swatch.frame,
                    boxShadow: option.swatch.faceBorder
                      ? `inset 0 0 0 2px ${option.swatch.faceBorder}`
                      : undefined,
                  }}
                />
              )}
              {Icon && (
                <span className="cfg-choice__icon" aria-hidden>
                  <Icon className="size-4" />
                </span>
              )}
              {option.flag && FLAG_SRC[option.flag as FlagCode] && (
                <img
                  className="cfg-flag"
                  src={FLAG_SRC[option.flag as FlagCode]}
                  width="20"
                  height="15"
                  alt=""
                />
              )}
              <span className="cfg-option__copy">
                <span className="cfg-option__label">{option.label}</span>
                {option.hint && <span className="cfg-option__hint">{option.hint}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function getOptionIcon(id: string, presentation: Props["presentation"]): LucideIcon | null {
  if (presentation === "swatch") return Lamp;

  const icons: Record<string, LucideIcon> = {
    s25: Ruler,
    s35: Ruler,
    s120: Ruler,
    battery: Battery,
    plug: Plug,
    day: Sun,
    night: Moon,
    on: Lightbulb,
    off: CirclePower,
  };

  return icons[id] ?? null;
}
