import { useMemo, useState } from "react";
import { Check, Copy, Download, RotateCcw, Search, Upload, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n-context";
import { exportOverrides, flattenMessages, importOverrides } from "@/lib/i18n-overrides";
import type { Language } from "@/lib/i18n";
import { AdminIconButton } from "@/components/admin/AdminIconButton";
import { cn } from "@/lib/utils";

interface Props {
  onEdited?: () => void;
}

type FilterMode = "all" | "edited" | "pending";

function fieldLabel(path: string): string {
  const leaf = path.split(".").pop() ?? path;
  return leaf.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

function CopyField({
  path,
  value,
  edited,
  pending,
  onChange,
  onRevert,
}: {
  path: string;
  value: string;
  edited: boolean;
  pending: boolean;
  onChange: (value: string) => void;
  onRevert: () => void;
}) {
  const multiline = value.includes("\n") || value.length > 72;
  const shared = cn(
    "border-0 bg-transparent px-0 shadow-none focus-visible:ring-0",
    "text-sm leading-snug placeholder:text-muted-foreground/60",
  );

  return (
    <div
      className={cn(
        "group rounded-lg border border-transparent px-3 py-2 transition-colors",
        pending
          ? "border-amber-200/80 bg-amber-50/60 shadow-sm"
          : edited
            ? "border-[#c47a45]/20 bg-white shadow-sm"
            : "hover:bg-white/70",
      )}
    >
      <div className="mb-1 flex items-center gap-2">
        <label
          htmlFor={`copy-${path}`}
          className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
        >
          {fieldLabel(path)}
        </label>
        {pending ? (
          <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[0.6rem] font-medium text-amber-800">
            Pending
          </span>
        ) : null}
        {edited ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 opacity-60 group-hover:opacity-100"
            onClick={onRevert}
            aria-label={`Revert ${fieldLabel(path)}`}
          >
            <Undo2 className="size-3" />
          </Button>
        ) : null}
      </div>
      {multiline ? (
        <Textarea
          id={`copy-${path}`}
          value={value}
          rows={Math.min(4, Math.max(2, value.split("\n").length))}
          className={cn(shared, "min-h-0 resize-none")}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={`copy-${path}`}
          value={value}
          className={cn(shared, "h-8")}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

export function CopyEditorPanel({ onEdited }: Props) {
  const {
    language,
    source,
    draftOverrides,
    setOverride,
    resetOverride,
    resetAllOverrides,
    pendingCount,
    isPendingKey,
  } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const entries = useMemo(() => Object.entries(flattenMessages(source)), [source]);
  const editedCount = Object.keys(draftOverrides).length;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter(([path, original]) => {
      if (filter === "edited" && draftOverrides[path] === undefined) return false;
      if (filter === "pending" && !isPendingKey(path)) return false;
      if (!needle) return true;
      return (
        path.toLowerCase().includes(needle) ||
        original.toLowerCase().includes(needle) ||
        (draftOverrides[path] ?? "").toLowerCase().includes(needle)
      );
    });
  }, [entries, filter, draftOverrides, isPendingKey, query]);

  const handleChange = (path: string, value: string) => {
    setOverride(path, value);
    onEdited?.();
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportOverrides(language, draftOverrides));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportOverrides(language, draftOverrides)], { type: "application/json" });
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
        setImportError("Invalid JSON export.");
        return;
      }
      if (payload.language && payload.language !== language) {
        setImportError(`Switch to ${payload.language.toUpperCase()} first.`);
        return;
      }
      importOverrides(language, payload.overrides);
      window.location.reload();
    } catch {
      setImportError("Could not read file.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search…"
            aria-label="Search copy"
            className="h-9 border-black/5 bg-white pl-8 shadow-sm"
          />
        </div>
        <Tabs value={filter} onValueChange={(value) => setFilter(value as FilterMode)}>
          <TabsList className="h-9 bg-white shadow-sm">
            <TabsTrigger value="all" className="px-2.5 text-xs">
              All
            </TabsTrigger>
            <TabsTrigger value="edited" className="px-2.5 text-xs" disabled={!editedCount}>
              Edited
            </TabsTrigger>
            <TabsTrigger value="pending" className="px-2.5 text-xs" disabled={!pendingCount}>
              Pending
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-black/5 bg-white px-2 py-1 shadow-sm">
        <p className="px-1 text-[0.65rem] text-muted-foreground">
          Draft in this browser · use Publish live above
        </p>
        <div className="flex items-center">
          <AdminIconButton
            label={copied ? "Copied" : "Copy JSON"}
            disabled={!editedCount}
            onClick={handleCopyJson}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </AdminIconButton>
          <AdminIconButton label="Download" disabled={!editedCount} onClick={handleDownload}>
            <Download className="size-3.5" />
          </AdminIconButton>
          <label
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
            title="Import"
            aria-label="Import"
          >
            <Upload className="size-3.5" />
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
          <AdminIconButton
            label="Discard draft"
            disabled={!editedCount}
            onClick={() => {
              resetAllOverrides();
              onEdited?.();
            }}
          >
            <RotateCcw className="size-3.5" />
          </AdminIconButton>
        </div>
      </div>

      {importError ? <p className="text-xs text-destructive">{importError}</p> : null}

      <div className="rounded-xl border border-black/5 bg-white/50 p-1 shadow-sm">
        {filtered.length ? (
          <ul className="divide-y divide-black/5">
            {filtered.map(([path, original]) => {
              const edited = draftOverrides[path] !== undefined;
              const pending = isPendingKey(path);
              const value = draftOverrides[path] ?? original;
              return (
                <li key={path}>
                  <CopyField
                    path={path}
                    value={value}
                    edited={edited}
                    pending={pending}
                    onChange={(next) => handleChange(path, next)}
                    onRevert={() => {
                      resetOverride(path);
                      onEdited?.();
                    }}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {filter === "edited"
              ? "No edits yet."
              : filter === "pending"
                ? "Nothing waiting to publish."
                : `No match for “${query}”.`}
          </p>
        )}
      </div>
    </div>
  );
}
