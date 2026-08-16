import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Camera,
  Layers,
  Link2,
  Lightbulb,
  LightbulbOff,
  Loader2,
  Moon,
  Plus,
  RotateCcw,
  Scan,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { POWER_SOURCES, PRESETS, PRICING, STACK_LIMITS } from "@/config/stack";
import { useStack } from "@/store/stack";
import { formatMoney, quoteStack } from "@/lib/stack/pricing";
import { buildShareUrl, decodeConfig } from "@/lib/stack/shareUrl";
import { captureSnapshot, exportGlb } from "@/lib/stack/viewport";
import { PanelCard } from "./PanelCard";

export function StackSidebar() {
  const state = useStack();
  const [arBusy, setArBusy] = useState(false);

  // Restore a shared configuration once, before the first interaction.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("c");
    if (!param) return;
    const config = decodeConfig(param);
    if (config) state.hydrate(config);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quote = useMemo(() => quoteStack(state.panels, state.power), [state.panels, state.power]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(state.serialize()));
      toast.success("Configuration link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const saveImage = () => {
    const dataUrl = captureSnapshot();
    if (!dataUrl) {
      toast.error("The 3D preview is not ready yet");
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "configuration.png";
    link.click();
    toast.success("Image saved");
  };

  const viewInRoom = async () => {
    setArBusy(true);
    try {
      const blob = await exportGlb();
      if (!blob) throw new Error("no scene");
      const url = URL.createObjectURL(blob);
      const isAndroid = /android/i.test(navigator.userAgent);
      if (isAndroid) {
        window.location.href = `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(url)}&mode=ar_preferred#Intent;scheme=https;package=com.google.ar.core;end;`;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = "configuration.glb";
        link.click();
        toast.success("3D model downloaded — open it to view in your room");
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error("Could not prepare the AR model");
    } finally {
      setArBusy(false);
    }
  };

  return (
    <div className="cfg-panel">
      <header className="cfg-panel__head">
        <p className="cfg-eyebrow">Configurator</p>
        <h1 className="cfg-title">Build your stack</h1>
        <p className="cfg-subtitle">
          Stack panels, personalise each one and watch the 3D preview update instantly.
        </p>
      </header>

      <section className="cfg-field" aria-label="Inspirations">
        <p className="cfg-legend">Inspirations</p>
        <div className="cfg-pills cfg-pills--scroll">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={state.activePresetId === preset.id}
              className={cn("cfg-pill", state.activePresetId === preset.id && "cfg-pill--active")}
              onClick={() => state.loadPreset(preset.id)}
            >
              {preset.label}
              <span className="cfg-pill__hint">{preset.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="cfg-field" aria-label="Your stack">
        <div className="flex items-center justify-between gap-3">
          <p className="cfg-legend">
            <Layers aria-hidden className="mr-1 inline size-3.5" /> Votre pile
          </p>
          <span className="cfg-count">
            {state.panels.length} / {STACK_LIMITS.maxPanels}
          </span>
        </div>

        <ul className="cfg-stacklist">
          {state.panels.map((panel, index) => (
            <PanelCard key={panel.id} panel={panel} index={index} total={state.panels.length} />
          ))}
        </ul>

        <button
          type="button"
          className="cfg-btn cfg-btn--dashed"
          disabled={state.panels.length >= STACK_LIMITS.maxPanels}
          onClick={state.addPanel}
        >
          <Plus aria-hidden className="size-4" /> Add panel
        </button>
      </section>

      <section className="cfg-field" aria-label="Power and lighting">
        <p className="cfg-legend">Power</p>
        <div className="cfg-segment" role="group" aria-label="Power source">
          {POWER_SOURCES.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={state.power === option.id}
              className={cn(
                "cfg-segment__btn",
                state.power === option.id && "cfg-segment__btn--active",
              )}
              onClick={() => state.setPower(option.id)}
            >
              {option.label}
              <span className="cfg-pill__hint">{option.hint}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={state.lightOn}
            className={cn("cfg-btn cfg-btn--ghost cfg-btn--tall", state.lightOn && "cfg-btn--on")}
            onClick={state.toggleLight}
          >
            {state.lightOn ? (
              <Lightbulb aria-hidden className="size-4" />
            ) : (
              <LightbulbOff aria-hidden className="size-4" />
            )}
            {state.lightOn ? "Lamp on" : "Lamp off"}
          </button>
          <button
            type="button"
            aria-pressed={state.background === "night"}
            className={cn(
              "cfg-btn cfg-btn--ghost cfg-btn--tall",
              state.background === "night" && "cfg-btn--on",
            )}
            onClick={() => state.setBackground(state.background === "night" ? "day" : "night")}
          >
            {state.background === "night" ? (
              <Moon aria-hidden className="size-4" />
            ) : (
              <Sun aria-hidden className="size-4" />
            )}
            {state.background === "night" ? "Night" : "Day"}
          </button>
        </div>
      </section>

      <section className="cfg-summary" aria-label="Order summary">
        <h2 className="cfg-legend">Your order</h2>
        <dl>
          {quote.items.map((item) => (
            <div key={item.id} className="cfg-summary__row">
              <dt>
                {item.label}
                {item.detail && <span className="cfg-summary__detail">{item.detail}</span>}
              </dt>
              <dd>{formatMoney(item.amount, quote.currency)}</dd>
            </div>
          ))}
          <div className="cfg-summary__row">
            <dt>Subtotal</dt>
            <dd>{formatMoney(quote.subtotal, quote.currency)}</dd>
          </div>
          <div className="cfg-summary__row">
            <dt>VAT ({Math.round(PRICING.taxRate * 100)}%)</dt>
            <dd>{formatMoney(quote.tax, quote.currency)}</dd>
          </div>
          <div className="cfg-summary__row cfg-summary__row--total">
            <dt>Total</dt>
            <dd>{formatMoney(quote.total, quote.currency)}</dd>
          </div>
        </dl>
      </section>

      <section className="cfg-field" aria-label="Utilities">
        <div className="cfg-utils">
          <button
            type="button"
            className="cfg-btn cfg-btn--ghost"
            onClick={viewInRoom}
            disabled={arBusy}
          >
            {arBusy ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <Scan aria-hidden className="size-4" />
            )}
            View in room
          </button>
          <button type="button" className="cfg-btn cfg-btn--ghost" onClick={copyLink}>
            <Link2 aria-hidden className="size-4" /> Copy link
          </button>
          <button type="button" className="cfg-btn cfg-btn--ghost" onClick={saveImage}>
            <Camera aria-hidden className="size-4" /> Save image
          </button>
          <button type="button" className="cfg-btn cfg-btn--ghost" onClick={state.reset}>
            <RotateCcw aria-hidden className="size-4" /> Reset
          </button>
        </div>
      </section>

      <div className="cfg-actions">
        <button type="button" className="cfg-btn cfg-btn--primary">
          Add to cart · {formatMoney(quote.total, quote.currency)}
        </button>
      </div>
    </div>
  );
}
