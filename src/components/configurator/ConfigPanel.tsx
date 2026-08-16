import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShoppingCart,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  Button,
  Card,
  ListBox,
  Select,
  TextArea,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { COUNTRY_ORDER, COUNTRY_THEMES } from "@/config/countryThemes";
import { SIZES, SIZE_ORDER, getSignDimensions } from "@/config/sizes";
import { POWER_OPTIONS, TEXT_LIMITS } from "@/config/product";
import { useConfigurator } from "@/store/configurator";
import { buildCartPayload } from "@/lib/configurator/cartPayload";
import { layoutText } from "@/lib/configurator/textLayout";
import { OptionGroup } from "./OptionGroup";
import { UploadField } from "./UploadField";
import type { UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";
import { AnimatePresence, m } from "framer-motion";

interface Props {
  artwork: UploadedArtwork | null;
  onFile: (file: File) => void;
  onClearFile: () => void;
}

export function ConfigPanel({ artwork, onFile, onClearFile }: Props) {
  return <ConfigPanelContent artwork={artwork} onFile={onFile} onClearFile={onClearFile} />;
}

function ConfigPanelContent({ artwork, onFile, onClearFile }: Props) {
  const { language, setLanguage, t } = useI18n();
  const state = useConfigurator();
  const [submitting, setSubmitting] = useState(false);
  const [priceLoading, setPriceLoading] = useState(false);
  const [storeAvailable, setStoreAvailable] = useState<boolean | null>(null);

  const languages = [
    { id: "fr", label: "Français", flag: "fr" },
    { id: "en", label: "English", flag: "gb" },
    { id: "de", label: "Deutsch", flag: "de" },
    { id: "nl", label: "Nederlands", flag: "nl" },
    { id: "fr-CH", label: "Suisse", flag: "ch" },
  ] as const;
  const activeLanguage = languages.find((item) => item.id === language) ?? languages[0];
  const textSizeOptions = [
    { id: "medium", value: 1, label: t.textSizes.medium },
    { id: "large", value: 1.3, label: t.textSizes.large },
    { id: "mega", value: 1.6, label: t.textSizes.mega },
  ] as const;
  const payload = useMemo(() => buildCartPayload(state), [state]);
  const stackSupportedByStore = false;

  // Price is always resolved by the store, never computed in the browser.
  useEffect(() => {
    let cancelled = false;
    setPriceLoading(true);
    import("@/lib/woo.functions")
      .then(({ getPricing }) =>
        getPricing({ data: { size: state.size, powerType: state.powerType } }),
      )
      .then((result) => {
        if (cancelled) return;
        setStoreAvailable(!result.unavailable);
        state.setPrice({
          amount: result.amount,
          currency: result.currency,
          formatted: result.formatted,
        });
      })
      .catch(() => !cancelled && setStoreAvailable(false))
      .finally(() => !cancelled && setPriceLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.size, state.powerType]);

  const addToCart = async () => {
    if (storeAvailable === false) {
      toast.error(t.storeUnavailable);
      return;
    }
    if (artwork?.status === "error") {
      toast.error(t.fixUpload);
      return;
    }
    setSubmitting(true);
    try {
      const { addConfiguredItemToCart } = await import("@/lib/woo.functions");
      const result = await addConfiguredItemToCart({
        data: {
          country: payload.country as never,
          size: payload.size as never,
          powerType: payload.powerType as never,
          customText: payload.customText,
          fontScale: payload.fontScale,
          artworkReference: payload.artworkReference,
          artworkFilename: payload.artworkFilename,
          configurationId: payload.configurationId,
        },
      });
      if (result.ok && result.cartUrl) {
        toast.success(result.message);
        window.location.href = result.cartUrl;
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(t.storeError);
    } finally {
      setSubmitting(false);
    }
  };

  const resetConfiguration = () => {
    state.reset();
    onClearFile();
    toast.success(t.resetDone);
  };

  return (
    <div className="cfg-panel">
      <header className="cfg-panel__head">
        <div className="flex items-center justify-between gap-3">
          <p className="cfg-eyebrow">{t.eyebrow}</p>
          <Select
            className="cfg-language"
            aria-label={t.languageLabel}
            selectedKey={language}
            onSelectionChange={(key) => setLanguage(String(key) as typeof language)}
          >
            <Select.Trigger>
              <span className="cfg-language__value">
                <img
                  src={`https://flagcdn.com/w40/${activeLanguage.flag}.png`}
                  width="20"
                  height="15"
                  alt=""
                />
                {activeLanguage.label}
              </span>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="cfg-language__menu">
              <ListBox>
                {languages.map((item) => (
                  <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                    <span className="cfg-language__option">
                      <img
                        src={`https://flagcdn.com/w40/${item.flag}.png`}
                        width="20"
                        height="15"
                        alt=""
                      />
                      {item.label}
                    </span>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
        <h1 className="cfg-title">{t.title}</h1>
        <p className="cfg-subtitle">{t.subtitle}</p>
      </header>

      <m.section
        className="cfg-field cfg-stack"
        aria-label={t.stackTitle}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.12 }}
      >
        <div className="cfg-stack__heading">
          <div>
            <h2 className="cfg-section-title">{t.stackTitle}</h2>
            <p className="cfg-hint">{t.panelHint}</p>
          </div>
          <span className="cfg-count" aria-label={`${state.panels.length} / 6`}>
            {state.panels.length}/6
          </span>
        </div>
        <div className="cfg-stack__actions">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="cfg-add-button"
            onPress={state.addPanel}
            isDisabled={state.panels.length >= 6}
          >
            <Plus aria-hidden className="size-4" /> {t.addPanel}
          </Button>
        </div>
        <div className="cfg-stack__list">
          <AnimatePresence initial={false}>
            {state.panels.map((panel, index) => {
              const panelDims = getSignDimensions(SIZES[panel.size]);
              const panelFit = layoutText({
                text: panel.customText,
                boxWidth: panelDims.width,
                boxHeight: panelDims.height * 0.8,
                fontScale: panel.fontScale,
              });
              return (
                <m.article
                  key={panel.id}
                  className={`cfg-panel-card ${panel.expanded ? "is-expanded" : ""}`}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="cfg-panel-card__header">
                    <button
                      type="button"
                      className="cfg-panel-card__toggle"
                      onClick={() => state.togglePanel(panel.id)}
                      aria-expanded={panel.expanded}
                      aria-controls={`panel-body-${panel.id}`}
                      title={panel.customText || t.panelUntitled}
                    >
                      <span className="cfg-panel-card__number" aria-hidden>
                        {index + 1}
                      </span>
                      <span className="cfg-panel-card__summary">
                        <strong className="cfg-panel-card__title">
                          {panel.customText || t.panelUntitled}
                        </strong>
                        <span className="cfg-panel-card__size">{SIZES[panel.size].label}</span>
                      </span>
                      {panel.expanded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
                    </button>
                    <div className="cfg-panel-card__tools">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="cfg-icon-button"
                        aria-label={`${t.movePanelUp} ${index + 1}`}
                        onPress={() => state.movePanel(panel.id, -1)}
                        isDisabled={!state.canMovePanel(panel.id, -1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="cfg-icon-button"
                        aria-label={`${t.movePanelDown} ${index + 1}`}
                        onPress={() => state.movePanel(panel.id, 1)}
                        isDisabled={!state.canMovePanel(panel.id, 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="cfg-icon-button"
                        aria-label={`${t.removePanel} ${index + 1}`}
                        onPress={() => state.removePanel(panel.id)}
                        isDisabled={state.panels.length <= 1}
                      >
                        <Minus className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <AnimatePresence initial={false}>
                    {panel.expanded && (
                      <m.div
                        id={`panel-body-${panel.id}`}
                        className="cfg-panel-card__body"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                      >
                        <OptionGroup
                          legend={t.design}
                          value={panel.country}
                          onChange={(id) => state.updatePanel(panel.id, { country: id as never })}
                          options={COUNTRY_ORDER.map((id) => ({
                            id,
                            label: t.countries[id] ?? COUNTRY_THEMES[id].label,
                            flag: id === "germany" ? "de" : id === "netherlands" ? "nl" : "ch",
                          }))}
                        />
                        <OptionGroup
                          legend={t.size}
                          value={panel.size}
                          onChange={(id) => state.updatePanel(panel.id, { size: id as never })}
                          options={SIZE_ORDER.slice(
                            index > 0
                              ? SIZE_ORDER.indexOf(state.panels[index - 1]?.size ?? "s35")
                              : 0,
                            index < state.panels.length - 1
                              ? SIZE_ORDER.indexOf(state.panels[index + 1]?.size ?? "s35") + 1
                              : SIZE_ORDER.length,
                          ).map((id) => ({ id, label: SIZES[id].label }))}
                        />
                        <div className="cfg-text-field">
                          <div className="cfg-field-label-row">
                            <label className="cfg-sublabel" htmlFor={`panel-text-${panel.id}`}>
                              {t.customText}
                            </label>
                            <span className="cfg-character-count">
                              {panel.customText.length}/{TEXT_LIMITS.maxCharacters}
                            </span>
                          </div>
                          <TextArea
                            id={`panel-text-${panel.id}`}
                            aria-label={`${t.customText} ${index + 1}`}
                            rows={2}
                            value={panel.customText}
                            maxLength={TEXT_LIMITS.maxCharacters}
                            onChange={(e) =>
                              state.updatePanel(panel.id, { customText: e.target.value })
                            }
                          />
                        </div>
                        <div className="cfg-text-size">
                          <span className="cfg-sublabel">{t.textSize}</span>
                          <ToggleButtonGroup
                            aria-label={`${t.textSize} panel ${index + 1}`}
                            selectionMode="single"
                            disallowEmptySelection
                            selectedKeys={[String(panel.fontScale)]}
                            onSelectionChange={(keys) => {
                              const value = Number(Array.from(keys)[0]);
                              if (value) state.updatePanel(panel.id, { fontScale: value });
                            }}
                            fullWidth
                            size="sm"
                            isDetached
                          >
                            {textSizeOptions.map((option) => (
                              <ToggleButton
                                key={option.id}
                                id={String(option.value)}
                                variant="ghost"
                                className="flex-1"
                              >
                                {option.label}
                              </ToggleButton>
                            ))}
                          </ToggleButtonGroup>
                        </div>
                        {panelFit.overflow && (
                          <span className="text-xs text-destructive">{t.scaled}</span>
                        )}
                      </m.div>
                    )}
                  </AnimatePresence>
                </m.article>
              );
            })}
          </AnimatePresence>
        </div>
      </m.section>

      <m.section
        className="cfg-lighting cfg-field"
        aria-labelledby="lighting-power-heading"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.18 }}
      >
        <h2 id="lighting-power-heading" className="cfg-section-title">
          {t.power} &amp; {t.lighting.toLowerCase()}
        </h2>
        <OptionGroup
          legend={t.power}
          columns={2}
          value={state.powerType}
          onChange={(id) => state.setPowerType(id as never)}
          options={POWER_OPTIONS.map((o) => ({
            id: o.id,
            label: t.powerOptions[o.id]?.label ?? o.label,
            hint: t.powerOptions[o.id]?.hint ?? o.hint,
          }))}
        />

        <div className="cfg-lighting__grid">
          <OptionGroup
            legend={t.ambience}
            columns={2}
            value={state.environmentMode}
            onChange={(id) => state.setEnvironmentMode(id as never)}
            options={[
              { id: "day", label: t.day },
              { id: "night", label: t.night },
            ]}
          />
          <OptionGroup
            legend={t.lighting}
            columns={2}
            value={state.lightEnabled ? "on" : "off"}
            onChange={(id) => state.setLightEnabled(id === "on")}
            options={[
              { id: "on", label: t.on },
              { id: "off", label: t.off },
            ]}
          />
        </div>
      </m.section>

      <p className="cfg-hint">{t.artworkNotice}</p>
      <UploadField artwork={artwork} onFile={onFile} onClear={onClearFile} />

      <m.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.22 }}
      >
        <Card.Root className="cfg-summary" aria-label={t.summary}>
          <Card.Content className="cfg-summary__content">
            <h2 className="cfg-legend">{t.summary}</h2>
            <dl>
              {payload.panels.map((panel, index) => (
                <div key={panel.id} className="cfg-summary__panel">
                  <div className="cfg-summary__panel-title">
                    {t.panelLabel} {index + 1}
                  </div>
                  <div className="cfg-summary__row">
                    <dt>{t.customText}</dt>
                    <dd>{panel.customText || t.panelUntitled}</dd>
                  </div>
                  <div className="cfg-summary__row">
                    <dt>{t.design}</dt>
                    <dd>{t.countries[panel.country] ?? COUNTRY_THEMES[panel.country].label}</dd>
                  </div>
                  <div className="cfg-summary__row">
                    <dt>{t.size}</dt>
                    <dd>{SIZES[panel.size].label}</dd>
                  </div>
                </div>
              ))}
              {payload.display
                .filter((row) => row.label === "Power" || row.label === "Artwork")
                .map((row) => (
                  <div key={row.label} className="cfg-summary__row">
                    <dt>
                      {row.label === "Design"
                        ? t.design
                        : row.label === "Size"
                          ? t.size
                          : row.label === "Power"
                            ? t.power
                            : row.label === "Custom text"
                              ? t.customText
                              : row.label === "Artwork"
                                ? t.artwork
                                : row.label}
                    </dt>
                    <dd>
                      {row.label === "Design"
                        ? (t.countries[state.country] ?? COUNTRY_THEMES[state.country].label)
                        : row.label === "Power"
                          ? (t.powerOptions[state.powerType]?.label ?? state.powerType)
                          : row.value}
                    </dd>
                  </div>
                ))}
              <div className="cfg-summary__row cfg-summary__row--total">
                <dt>{t.total}</dt>
                <dd>{priceLoading ? t.calculating : (state.price.formatted ?? t.shownAtCart)}</dd>
              </div>
            </dl>
          </Card.Content>
        </Card.Root>
      </m.div>

      {storeAvailable === false && (
        <p className="cfg-commerce-notice" role="status">
          {t.storeUnavailable}
        </p>
      )}
      {!stackSupportedByStore && (
        <p className="cfg-commerce-notice" role="status">
          {t.checkoutNotice}
        </p>
      )}

      <m.div
        className="cfg-actions"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.26 }}
      >
        <Button
          type="button"
          variant="secondary"
          className="cfg-btn cfg-btn--ghost"
          onPress={resetConfiguration}
        >
          <RotateCcw aria-hidden className="size-4" /> {t.reset}
        </Button>
        <Button
          type="button"
          variant="primary"
          className="cfg-btn cfg-btn--primary"
          onPress={addToCart}
          isDisabled={
            !stackSupportedByStore ||
            storeAvailable === false ||
            submitting ||
            artwork?.status === "uploading"
          }
        >
          {submitting ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <ShoppingCart aria-hidden className="size-4" />
          )}
          {t.cart}
        </Button>
      </m.div>
    </div>
  );
}
