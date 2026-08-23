import { useCallback, useEffect, useRef, useState } from "react";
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
 * Owns the upload lifecycle: validation, preview generation (raster, SVG or PDF
 * first page) and the secure server-side hand-off. The original file is kept
 * for the order — only the preview is derived.
 */
export function useArtwork() {
  const artwork = useConfigurator((s) => s.uploadedArtwork);
  const setArtwork = useConfigurator((s) => s.setArtwork);
  const patchArtwork = useConfigurator((s) => s.patchArtwork);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const originalFile = useRef<File | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    if (!artwork) setImage(null);
  }, [artwork]);

  const clear = useCallback(() => {
    generationRef.current += 1;
    originalFile.current = null;
    setImage(null);
    setArtwork(null);
  }, [setArtwork]);

  const accept = useCallback(
    async (file: File) => {
      const generation = ++generationRef.current;
      const filename = sanitizeFilename(file.name);
      const validation = validateUpload({ name: filename, type: file.type, size: file.size });
      if (!validation.ok) {
        setArtwork({
          filename,
          mimeType: file.type,
          size: file.size,
          kind: file.type === "application/pdf" ? "pdf" : "image",
          previewUrl: null,
          reference: null,
          status: "error",
          error: validation.code ?? "unsupported",
        });
        setImage(null);
        return;
      }

      originalFile.current = file;
      const kind = validation.kind!;
      const previousReference = useConfigurator.getState().uploadedArtwork?.reference;
      setArtwork({
        filename,
        mimeType: file.type,
        size: file.size,
        kind: kind === "pdf" ? "pdf" : "image",
        previewUrl: null,
        reference: null,
        status: "reading",
      });

      try {
        const previewUrl =
          kind === "pdf" ? await renderPdfFirstPage(file) : URL.createObjectURL(file);
        try {
          const element = await loadImageElement(previewUrl);
          if (generation !== generationRef.current) {
            if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
            return;
          }
          if (kind === "image") {
            const resolution = validateImageResolution(element.naturalWidth, element.naturalHeight);
            if (!resolution.ok) {
              if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
              setImage(null);
              patchArtwork({
                status: "error",
                error: resolution.code ?? "tooSmallResolution",
                previewUrl: null,
              });
              return;
            }
          }
          setImage(element);
          patchArtwork({ previewUrl, status: "uploading" });
        } catch (error) {
          if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
          if (generation !== generationRef.current) return;
          console.error(error);
          patchArtwork({
            status: "error",
            error: "preview",
          });
          return;
        }
      } catch (error) {
        if (generation !== generationRef.current) return;
        console.error(error);
        patchArtwork({
          status: "error",
          error: "preview",
        });
        return;
      }

      // Hand the original file to the server so it survives into the order.
      try {
        const { uploadArtwork } = await import("@/lib/woo.functions");
        const form = new FormData();
        form.append("file", file, filename);
        if (previousReference) form.append("replace", previousReference);
        const result = await uploadArtwork({ data: form });
        if (generation !== generationRef.current) return;
        patchArtwork(
          result.ok
            ? { status: "ready", reference: result.reference }
            : { status: "error", error: result.message },
        );
      } catch (error) {
        if (generation !== generationRef.current) return;
        console.error(error);
        patchArtwork({ status: "error", error: "upload" });
      }
    },
    [patchArtwork, setArtwork],
  );

  return { artwork, image, accept, clear, originalFile };
}
