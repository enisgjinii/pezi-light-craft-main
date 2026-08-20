import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface OptionItem {
  id: string;
  label: string;
  hint?: string;
  flag?: string;
  swatch?: { face: string; frame: string; faceBorder?: string | null };
}

interface Props {
  legend: string;
  options: OptionItem[];
  value: string;
  onChange: (id: string) => void;
  columns?: 2 | 3 | 4;
  presentation?: "default" | "swatch" | "featured" | "power";
}

export function OptionGroup({
  legend,
  options,
  value,
  onChange,
  columns = 3,
  presentation = "default",
}: Props) {
  const resolvedColumns =
    presentation === "swatch" && options.length === 4 ? 2 : columns;
  const gridClass =
    resolvedColumns === 2
      ? "grid-cols-2"
      : resolvedColumns === 4
        ? "grid-cols-4"
        : "grid-cols-3";
  const isFeatured = presentation === "featured";
  const isPower = presentation === "power";

  return (
    <div className="space-y-2">
      <Label>{legend}</Label>
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(next) => next && onChange(next)}
        className={cn("grid w-full gap-2", gridClass)}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.id}
            value={option.id}
            aria-label={option.label}
            className={cn(
              "h-auto min-h-11 w-full whitespace-normal border border-border/80 bg-background shadow-sm transition-shadow",
              "data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-md",
              isPower
                ? "flex-row items-start justify-start gap-3 px-3 py-3 text-left"
                : isFeatured
                  ? "flex-row items-center justify-start gap-2 px-3 py-2 text-left"
                  : presentation === "swatch"
                    ? "flex-col gap-1.5 px-2 py-2.5"
                    : "flex-col gap-1 px-2 py-2.5",
            )}
          >
            {isPower ? (
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md border",
                  option.id === value
                    ? "border-primary-foreground/25 bg-primary-foreground/10"
                    : "border-border bg-muted/40",
                )}
              >
                {option.id === "battery" ? <BatteryPreview /> : <PlugPreview />}
              </span>
            ) : null}
            {option.swatch && (
              <span
                aria-hidden
                className="size-3.5 shrink-0 rounded-full border-2"
                style={{
                  backgroundColor: option.swatch.face,
                  borderColor: option.swatch.frame,
                  boxShadow: option.swatch.faceBorder
                    ? `inset 0 0 0 2px ${option.swatch.faceBorder}`
                    : undefined,
                }}
              />
            )}
            <span
              className={cn(
                "flex min-w-0 flex-col gap-0.5",
                isFeatured || isPower ? "items-start text-left" : "items-center text-center",
              )}
            >
              <span className="text-xs font-semibold leading-tight">{option.label}</span>
              {option.hint && (
                <span
                  className={cn(
                    "text-[0.65rem] leading-snug",
                    isPower && option.id === value
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {option.hint}
                </span>
              )}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

function BatteryPreview() {
  return (
    <span className="relative flex h-6 w-7 items-end justify-center gap-0.5">
      {[0, 1, 2].map((slot) => (
        <span
          key={slot}
          className="block w-1.5 rounded-sm border border-current/35 bg-current/15"
          style={{ height: slot === 1 ? "1.35rem" : "1.1rem" }}
        />
      ))}
    </span>
  );
}

function PlugPreview() {
  return (
    <span className="relative flex h-6 w-7 flex-col items-center justify-end">
      <span className="mb-0.5 block h-3 w-4 rounded-sm border border-current/35 bg-current/10" />
      <span className="flex w-3 justify-between">
        <span className="block h-1.5 w-0.5 rounded-full bg-current/70" />
        <span className="block h-1.5 w-0.5 rounded-full bg-current/70" />
      </span>
      <span className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 bg-current/50" />
    </span>
  );
}
