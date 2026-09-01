import { useMemo, useState } from "react";
import { Check, Copy, Download, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n-context";
import { exportOverrides, flattenMessages, importOverrides } from "@/lib/i18n-overrides";
import type { Language } from "@/lib/i18n";

interface Props {
  onEdited?: () => void;
}

export function CopyEditorPanel({ onEdited }: Props) {
  const {
    language,
    source,
    overrides,
    setOverride,
    resetOverride,
    resetAllOverrides,
  } = useI18n();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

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

  const handleChange = (path: string, value: string) => {
    setOverride(path, value);
    onEdited?.();
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportOverrides(language, overrides));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportOverrides(language, overrides)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `pezi-copy-${language}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const payload =
        typeof parsed === "object" && parsed !== null && "overrides" in parsed
          ? (parsed as { language?: Language; overrides: Record<string, string> })
          : null;
      if (!payload?.overrides) {
        setImportError("Invalid file — expected a JSON export from this dashboard.");
        return;
      }
      if (payload.language && payload.language !== language) {
        setImportError(`This file is for ${payload.language.toUpperCase()}. Switch language first.`);
        return;
      }
      importOverrides(language, payload.overrides);
      onEdited?.();
      window.location.reload();
    } catch {
      setImportError("Could not read that file.");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b p-4">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by key or text…"
          aria-label="Search copy"
          className="h-9"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-2"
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
            className="gap-2"
            disabled={!editedCount}
            onClick={handleDownload}
          >
            <Download className="size-4" />
            Download
          </Button>
          <Button type="button" variant="secondary" size="sm" className="gap-2" asChild>
            <label>
              <Upload className="size-4" />
              Import
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleImport(file);
                  event.target.value = "";
                }}
              />
            </label>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-2"
            disabled={!editedCount}
            onClick={() => {
              resetAllOverrides();
              onEdited?.();
            }}
          >
            <RotateCcw className="size-4" />
            Reset all
          </Button>
        </div>
        {importError ? <p className="text-xs text-destructive">{importError}</p> : null}
        <p className="text-xs text-muted-foreground">
          {editedCount} edited · saved in this browser · send the JSON export to your developer
          to publish for everyone
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {filtered.length ? (
          <ul className="space-y-4">
            {filtered.map(([path, original]) => {
              const edited = overrides[path];
              const value = edited ?? original;
              return (
                <li key={path} className="space-y-1.5 rounded-lg border bg-card p-3">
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
                        onClick={() => {
                          resetOverride(path);
                          onEdited?.();
                        }}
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
                    onChange={(event) => handleChange(path, event.target.value)}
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
    </div>
  );
}
