import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { FORMATS, FORMAT_ORDER, STACK_LIMITS, STYLES, STYLE_ORDER } from "@/config/stack";
import { useStack, type StackPanel } from "@/store/stack";

interface Props {
  panel: StackPanel;
  index: number;
  total: number;
}

export function PanelCard({ panel, index, total }: Props) {
  const expanded = useStack((s) => s.expandedPanelId) === panel.id;
  const setExpanded = useStack((s) => s.setExpanded);
  const updatePanel = useStack((s) => s.updatePanel);
  const movePanel = useStack((s) => s.movePanel);
  const removePanel = useStack((s) => s.removePanel);

  const style = STYLES[panel.style];

  return (
    <li className={cn("cfg-card", expanded && "cfg-card--open")}>
      <div className="cfg-card__head">
        <button
          type="button"
          className="cfg-card__toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(panel.id)}
        >
          <span
            aria-hidden
            className="cfg-swatch"
            style={{ backgroundColor: style.face, borderColor: style.border }}
          />
          <span className="min-w-0">
            <span className="cfg-card__title">Panel {index + 1}</span>
            <span className="cfg-card__sub">
              {panel.text.trim() ? panel.text.toUpperCase() : "Empty"} ·{" "}
              {FORMATS[panel.format].label}
            </span>
          </span>
          <ChevronDown aria-hidden className={cn("cfg-card__chev", expanded && "rotate-180")} />
        </button>

        <div className="cfg-card__tools">
          <button
            type="button"
            className="cfg-icon-btn"
            aria-label={`Move panel ${index + 1} up`}
            disabled={index === 0}
            onClick={() => movePanel(panel.id, -1)}
          >
            <ChevronUp aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            className="cfg-icon-btn"
            aria-label={`Move panel ${index + 1} down`}
            disabled={index === total - 1}
            onClick={() => movePanel(panel.id, 1)}
          >
            <ChevronDown aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            className="cfg-icon-btn cfg-icon-btn--danger"
            aria-label={`Delete panel ${index + 1}`}
            disabled={total <= STACK_LIMITS.minPanels}
            onClick={() => removePanel(panel.id)}
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="cfg-card__body">
          <label className="cfg-sublabel" htmlFor={`text-${panel.id}`}>
            Text
          </label>
          <input
            id={`text-${panel.id}`}
            className="cfg-input"
            value={panel.text}
            maxLength={STACK_LIMITS.maxCharacters}
            placeholder="Your text"
            onChange={(e) => updatePanel(panel.id, { text: e.target.value })}
          />
          <p className="cfg-hintrow">
            <span>
              {panel.text.length} / {STACK_LIMITS.maxCharacters}
            </span>
          </p>

          <p className="cfg-sublabel">Format</p>
          <div className="cfg-pills">
            {FORMAT_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={panel.format === id}
                className={cn("cfg-pill", panel.format === id && "cfg-pill--active")}
                onClick={() => updatePanel(panel.id, { format: id })}
              >
                {FORMATS[id].label}
                <span className="cfg-pill__hint">{FORMATS[id].hint}</span>
              </button>
            ))}
          </div>

          <p className="cfg-sublabel">Style</p>
          <div className="cfg-pills">
            {STYLE_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={panel.style === id}
                className={cn("cfg-pill", panel.style === id && "cfg-pill--active")}
                onClick={() => updatePanel(panel.id, { style: id })}
              >
                <span
                  aria-hidden
                  className="cfg-swatch cfg-swatch--sm"
                  style={{ backgroundColor: STYLES[id].face, borderColor: STYLES[id].border }}
                />
                {STYLES[id].label}
              </button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}
