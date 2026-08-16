import { useRef, useState } from "react";
import { Loader2, Upload, X, FileText, ImageIcon } from "lucide-react";
import { Button, Card } from "@heroui/react";
import { cn } from "@/lib/utils";
import { UPLOAD_LIMITS } from "@/config/product";
import { formatBytes } from "@/lib/configurator/upload";
import type { UploadedArtwork } from "@/store/configurator";
import { useI18n } from "@/lib/i18n-context";

interface Props {
  artwork: UploadedArtwork | null;
  onFile: (file: File) => void;
  onClear: () => void;
}

export function UploadField({ artwork, onFile, onClear }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = artwork?.status === "reading" || artwork?.status === "uploading";

  return (
    <fieldset className="cfg-field">
      <legend className="cfg-legend">{t.artwork}</legend>

      <Card.Root
        className={cn(
          "border border-dashed border-field-border bg-surface-secondary transition-colors",
          dragging && "border-accent bg-accent-soft",
        )}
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
          id="cfg-artwork"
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
          <Card.Content className="flex min-h-32 flex-col items-center justify-center gap-2 p-4 text-center">
            <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Upload aria-hidden className="size-4" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{t.dragFile}</p>
              <p className="text-xs text-muted-foreground">
                {t.formatsHint} · {t.max} {formatBytes(UPLOAD_LIMITS.maxBytes)}
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onPress={() => inputRef.current?.click()}
            >
              {t.choose}
            </Button>
          </Card.Content>
        ) : (
          <Card.Content className="flex w-full items-center gap-3 p-3 text-left">
            {artwork.previewUrl ? (
              <img
                src={artwork.previewUrl}
                alt={t.previewOf.replace("{filename}", artwork.filename)}
                className="size-12 shrink-0 rounded-md border border-border object-contain"
              />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md border border-border">
                {artwork.kind === "pdf" ? (
                  <FileText className="size-5" />
                ) : (
                  <ImageIcon className="size-5" />
                )}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{artwork.filename}</p>
              <p className="text-xs text-muted-foreground">
                {busy && (
                  <span className="inline-flex items-center gap-1">
                    <Loader2 aria-hidden className="size-3 animate-spin" />
                    {artwork.status === "reading" ? t.preview : t.uploading}
                  </span>
                )}
                {artwork.status === "ready" && `${formatBytes(artwork.size)} · ${t.saved}`}
                {artwork.status === "error" && (
                  <span role="alert" className="text-destructive">
                    {artwork.error === "unsupported"
                      ? t.unsupported
                      : artwork.error === "empty"
                        ? t.empty
                        : artwork.error === "tooLarge"
                          ? t.tooLarge.replace("{max}", formatBytes(UPLOAD_LIMITS.maxBytes))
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
                onPress={() => inputRef.current?.click()}
                isDisabled={busy}
              >
                {t.replace}
              </Button>
              <Button
                type="button"
                variant="secondary"
                isIconOnly
                size="sm"
                onPress={onClear}
                isDisabled={busy}
                aria-label={t.remove}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </div>
          </Card.Content>
        )}
      </Card.Root>
    </fieldset>
  );
}
