import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { UPLOAD_LIMITS } from "@/config/product";
import { formatBytes, logoSurchargeEurForSize } from "@/lib/configurator/upload";
import type { SizeId } from "@/config/sizes";
import type { UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";

interface Props {
  artwork: UploadedArtwork | null;
  /** The lamp this field belongs to — one upload per lightbox. */
  size: SizeId;
  /** Scopes the input id so several fields can coexist on one page. */
  fieldId: string;
  onFile: (file: File) => void;
  onClear: () => void;
}

export function UploadField({ artwork, size, fieldId, onFile, onClear }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = artwork?.status === "reading" || artwork?.status === "uploading";
  const surcharge = logoSurchargeEurForSize(size);
  const priceHint =
    surcharge == null
      ? null
      : surcharge === 0
        ? t.logoPriceMega
        : t.logoPriceLarge.replace("{price}", String(surcharge));

  return (
    <div className="space-y-2">
      <Label htmlFor={fieldId}>{t.artwork}</Label>

      <Card
        className={cn("border-0 bg-muted/40 shadow-none", dragging && "bg-muted")}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFile(file);
        }}
      >
        <input
          ref={inputRef}
          id={fieldId}
          type="file"
          className="sr-only"
          aria-label={artwork ? t.replace : t.choose}
          accept={UPLOAD_LIMITS.acceptedExtensions.join(",")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = "";
          }}
        />

        {!artwork ? (
          <CardContent className="flex min-h-32 flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="space-y-1">
              <p className="text-sm font-medium">{t.dragFile}</p>
              <p className="text-xs text-muted-foreground">
                {t.formatsHint} · {t.max} {formatBytes(UPLOAD_LIMITS.maxBytes)}
              </p>
              <p className="text-xs text-muted-foreground">{t.logoResolutionHint}</p>
              {priceHint ? (
                <p className="text-xs font-medium text-foreground">{priceHint}</p>
              ) : null}
            </div>
            <Button type="button" size="sm" onClick={() => inputRef.current?.click()}>
              {t.choose}
            </Button>
          </CardContent>
        ) : (
          <CardContent className="flex w-full items-center gap-3 p-3 text-left">
            {artwork.previewUrl ? (
              <img
                src={artwork.previewUrl}
                alt={t.previewOf.replace("{filename}", artwork.filename)}
                className="size-12 shrink-0 rounded-md border object-contain"
              />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted text-xs font-medium text-muted-foreground">
                {artwork.kind === "pdf" ? "PDF" : "IMG"}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{artwork.filename}</p>
              <p className="text-xs text-muted-foreground">
                {busy && (artwork.status === "reading" ? t.preview : t.uploading)}
                {artwork.status === "ready" && `${formatBytes(artwork.size)} · ${t.saved}`}
                {artwork.status === "error" && (
                  <span role="alert" className="text-destructive">
                    {artwork.error === "unsupported"
                      ? t.unsupported
                      : artwork.error === "empty"
                        ? t.empty
                        : artwork.error === "tooLarge"
                          ? t.tooLarge.replace("{max}", formatBytes(UPLOAD_LIMITS.maxBytes))
                          : artwork.error === "tooSmallResolution"
                            ? t.tooSmallResolution.replace(
                                "{min}",
                                String(UPLOAD_LIMITS.minLongestSidePx),
                              )
                            : artwork.error === "preview"
                              ? t.previewError
                              : artwork.error === "upload"
                                ? t.uploadFailed
                                : artwork.error}
                  </span>
                )}
              </p>
            </div>

            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                {t.replace}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={onClear} disabled={busy}>
                {t.remove}
              </Button>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
