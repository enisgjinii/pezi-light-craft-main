import { useCallback, useEffect, useRef, useState } from "react";

import { ARTWORK_LIMITS } from "@/config/product";
import { useConfigurator } from "@/store/configurator";
import { sanitizeFilename, validateImageResolution, validateUpload } from "./upload";

/** Renders the first page of a PDF to a data URL for on-sign preview. */
async function renderPdfFirstPage(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const data = await file.arrayBuffer();
  const loading = pdfjs.getDocument({ data });
  let doc: Awaited<typeof loading.promise> | null = null;
  try {
    doc = await loading.promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1200 / viewport.width, 2);
    const scaled = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(scaled.width);
    canvas.height = Math.floor(scaled.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not read that PDF.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: scaled }).promise;
    return canvas.toDataURL("image/png");
  } finally {
    try {
      await doc?.cleanup();
    } catch {
      /* ignore worker teardown */
    }
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = src;
  });
}

/**
 * Owns the upload lifecycle for every lamp in the stack: validation, preview
 * generation (raster, SVG or PDF first page) and the secure server-side
 * hand-off. The original file is kept for the order — only the preview is
 * derived. Every operation is scoped to a panel id, so a customer ordering
 * three lightboxes personalises each one with its own file.
 */
export function useArtwork() {
  const artworkByPanel = useConfigurator((s) => s.artworkByPanel);
  const setPanelArtwork = useConfigurator((s) => s.setPanelArtwork);
  const patchPanelArtwork = useConfigurator((s) => s.patchPanelArtwork);
  const [imageByPanel, setImageByPanel] = useState<Record<string, HTMLImageElement>>({});
  // Per-panel counters: an upload for one lamp must never cancel another's.
  const generations = useRef<Record<string, number>>({});

  // Previews for lamps that were removed are dropped alongside their artwork.
  useEffect(() => {
    setImageByPanel((current) => {
      const stale = Object.keys(current).filter((panelId) => !artworkByPanel[panelId]);
      if (!stale.length) return current;
      const next = { ...current };
      stale.forEach((panelId) => delete next[panelId]);
      return next;
    });
  }, [artworkByPanel]);

  const dropImage = useCallback((panelId: string) => {
    setImageByPanel((current) => {
      if (!(panelId in current)) return current;
      const next = { ...current };
      delete next[panelId];
      return next;
    });
  }, []);

  const clear = useCallback(
    (panelId: string) => {
      generations.current[panelId] = (generations.current[panelId] ?? 0) + 1;
      dropImage(panelId);
      setPanelArtwork(panelId, null);
    },
    [dropImage, setPanelArtwork],
  );

  const accept = useCallback(
    async (panelId: string, file: File) => {
      const generation = (generations.current[panelId] = (generations.current[panelId] ?? 0) + 1);
      const isStale = () => generations.current[panelId] !== generation;
      const filename = sanitizeFilename(file.name);
      const validation = validateUpload({ name: filename, type: file.type, size: file.size });
      if (!validation.ok) {
        setPanelArtwork(panelId, {
          filename,
          mimeType: file.type,
          size: file.size,
          kind: file.type === "application/pdf" ? "pdf" : "image",
          previewUrl: null,
          reference: null,
          status: "error",
          error: validation.code ?? "unsupported",
          scale: ARTWORK_LIMITS.defaultScale,
        });
        dropImage(panelId);
        return;
      }

      const kind = validation.kind!;
      const previousReference = useConfigurator.getState().artworkByPanel[panelId]?.reference;
      setPanelArtwork(panelId, {
        filename,
        mimeType: file.type,
        size: file.size,
        kind: kind === "pdf" ? "pdf" : "image",
        previewUrl: null,
        reference: null,
        status: "reading",
        // A replacement file has its own proportions, so the zoom starts over.
        scale: ARTWORK_LIMITS.defaultScale,
      });

      try {
        const previewUrl =
          kind === "pdf" ? await renderPdfFirstPage(file) : URL.createObjectURL(file);
        try {
          const element = await loadImageElement(previewUrl);
          if (isStale()) {
            if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
            return;
          }
          if (kind === "image") {
            const resolution = validateImageResolution(element.naturalWidth, element.naturalHeight);
            if (!resolution.ok) {
              if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
              dropImage(panelId);
              patchPanelArtwork(panelId, {
                status: "error",
                error: resolution.code ?? "tooSmallResolution",
                previewUrl: null,
              });
              return;
            }
          }
          setImageByPanel((current) => ({ ...current, [panelId]: element }));
          patchPanelArtwork(panelId, { previewUrl, status: "uploading" });
        } catch (error) {
          if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
          if (isStale()) return;
          console.error(error);
          patchPanelArtwork(panelId, { status: "error", error: "preview" });
          return;
        }
      } catch (error) {
        if (isStale()) return;
        console.error(error);
        patchPanelArtwork(panelId, { status: "error", error: "preview" });
        return;
      }

      // Hand the original file to the server so it survives into the order.
      try {
        const { uploadArtwork } = await import("@/lib/woo.functions");
        const form = new FormData();
        form.append("file", file, filename);
        if (previousReference) form.append("replace", previousReference);
        const result = await uploadArtwork({ data: form });
        if (isStale()) return;
        patchPanelArtwork(
          panelId,
          result.ok
            ? { status: "ready", reference: result.reference }
            : { status: "error", error: result.message },
        );
      } catch (error) {
        if (isStale()) return;
        console.error(error);
        patchPanelArtwork(panelId, { status: "error", error: "upload" });
      }
    },
    [dropImage, patchPanelArtwork, setPanelArtwork],
  );

  return { artworkByPanel, imageByPanel, accept, clear };
}
