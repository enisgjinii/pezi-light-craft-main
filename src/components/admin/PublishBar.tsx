import { useEffect, useState } from "react";
import { Cloud, CloudOff, Loader2, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "never";
  const delta = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(delta)) return "recently";
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function PublishBar() {
  const {
    pendingCount,
    publishMeta,
    isPublishing,
    publishDraft,
    revertDraftToPublished,
    refreshPublished,
  } = useI18n();
  const [publishReady, setPublishReady] = useState(false);

  useEffect(() => {
    import("@/lib/copy.functions")
      .then(({ getCopyPublishStatus }) => getCopyPublishStatus())
      .then((status) => setPublishReady(status.ready))
      .catch(() => setPublishReady(false));
  }, []);

  const handlePublish = async () => {
    const result = await publishDraft();
    if (result.ok) {
      toast.success(result.message);
      return;
    }
    if (result.code === "conflict") {
      toast.error(result.message);
      await refreshPublished();
      return;
    }
    toast.error(result.message);
  };

  const statusLabel = publishMeta.syncing
    ? "Syncing…"
    : publishMeta.connected
      ? "WordPress connected"
      : "Offline — draft only";

  return (
    <section className="rounded-xl border border-black/5 bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-full",
              publishMeta.syncing
                ? "bg-sky-100 text-sky-700"
                : publishMeta.connected
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-stone-100 text-stone-500",
            )}
          >
            {publishMeta.syncing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : publishMeta.connected ? (
              <Cloud className="size-3.5" />
            ) : (
              <CloudOff className="size-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium leading-tight">{statusLabel}</p>
            <p className="text-[0.65rem] text-muted-foreground">
              Published {formatRelativeTime(publishMeta.updatedAt)}
              {pendingCount > 0 ? ` · ${pendingCount} unpublished change${pendingCount === 1 ? "" : "s"}` : " · in sync"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            disabled={pendingCount === 0}
            onClick={revertDraftToPublished}
          >
            <RotateCcw className="size-3.5" />
            Discard draft
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 bg-[#c47a45] text-white hover:bg-[#b56d3c]"
            disabled={!publishReady || pendingCount === 0 || isPublishing}
            onClick={handlePublish}
          >
            {isPublishing ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            Publish live
          </Button>
        </div>
      </div>

      {!publishReady ? (
        <p className="mt-2 text-[0.65rem] text-muted-foreground">
          Set <code className="rounded bg-muted px-1">PEZI_PLUGIN_SECRET</code> on the configurator host and install
          the updated WordPress plugin to publish for everyone.
        </p>
      ) : null}
    </section>
  );
}
