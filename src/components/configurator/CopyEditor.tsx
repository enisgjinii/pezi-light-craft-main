import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Pencil, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n-context";
import { exportOverrides, flattenMessages } from "@/lib/i18n-overrides";

/**
 * In-page copy editor for the shop owner.
 *
 * Every string the interface renders comes from the i18n dictionary, so this
 * lists those strings by dotted path and writes edits straight back through the
 * i18n provider — the change is visible in the configurator as you type.
 *
 * Opened with `?edit=1` (or Ctrl/Cmd + Shift + E) so customers never see it.
 * Edits are saved in this browser only; "Copy JSON" hands them to a developer
 * to commit into `src/lib/i18n.tsx` for everyone.
 */
export function CopyEditor() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("edit") === "1") setEnabled(true);

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        setEnabled((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!enabled) return null;

  return open ? (
    <CopyEditorPanel onClose={() => setOpen(false)} />
  ) : (
    <Button
      type="button"
      size="sm"
      className="fixed bottom-4 left-4 z-50 gap-2 shadow-lg"
      onClick={() => setOpen(true)}
    >
      <Pencil className="size-4" />
      Edit copy
    </Button>
  );
}

function CopyEditorPanel({ onClose }: { onClose: () => void }) {
  const { language, source, overrides, setOverride, resetOverride, resetAllOverrides } = useI18n();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const entries = useMemo(() => Object.entries(flattenMessages(source)), [source]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter(
      ([path, original]) =>
        path.toLowerCase().includes(needle) ||
        original.toLowerCase().includes(needle) ||
        (overrides[path] ?? "").toLowerCase().includes(needle),
    );
  }, [entries, overrides, query]);

  const editedCount = Object.keys(overrides).length;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportOverrides(language, overrides));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      aria-label="Copy editor"
      className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col border-r bg-background shadow-2xl"
    >
      <header className="flex items-start justify-between gap-2 border-b p-4">
        <div>
          <h2 className="text-sm font-semibold">Edit copy</h2>
          <p className="text-xs text-muted-foreground">
            {language.toUpperCase()} · {editedCount} edited · saved in this browser
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Close copy editor"
          onClick={onClose}
        >
          <X />
        </Button>
      </header>

      <div className="space-y-2 border-b p-4">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search text or key…"
          aria-label="Search copy"
          className="h-9"
        />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1 gap-2"
            disabled={!editedCount}
            onClick={handleCopyJson}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy JSON"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1 gap-2"
            disabled={!editedCount}
            onClick={resetAllOverrides}
          >
            <RotateCcw className="size-4" />
            Reset all
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {filtered.length ? (
          <ul className="space-y-4">
            {filtered.map(([path, original]) => {
              const edited = overrides[path];
              const value = edited ?? original;
              return (
                <li key={path} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`copy-${path}`}
                      className="truncate font-mono text-[0.7rem] text-muted-foreground"
                    >
                      {path}
                    </label>
                    {edited !== undefined ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 shrink-0 px-2 text-[0.7rem]"
                        onClick={() => resetOverride(path)}
                      >
                        Revert
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    id={`copy-${path}`}
                    value={value}
                    rows={value.length > 70 ? 3 : 1}
                    className="min-h-0 resize-y text-sm"
                    onChange={(event) => setOverride(path, event.target.value)}
                  />
                  {edited !== undefined ? (
                    <p className="text-[0.7rem] text-muted-foreground">
                      Original: <span className="italic">{original}</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No text matches “{query}”.</p>
        )}
      </div>
    </aside>
  );
}
