import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { captureSnapshot, exportGlb } from "@/lib/stack/viewport";
import { useI18n } from "@/lib/i18n-context";

interface Props {
  onReset: () => void;
}

export function OrderActions({ onReset }: Props) {
  const { t } = useI18n();
  const [arBusy, setArBusy] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t.linkCopied);
    } catch {
      toast.error(t.linkCopyFailed);
    }
  };

  const saveImage = () => {
    const dataUrl = captureSnapshot();
    if (!dataUrl) {
      toast.error(t.previewNotReady);
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "pezi-lightbox.png";
    link.click();
    toast.success(t.imageSaved);
  };

  const viewAtHome = async () => {
    setArBusy(true);
    try {
      const blob = await exportGlb();
      if (!blob) throw new Error("no scene");
      const url = URL.createObjectURL(blob);
      const isAndroid = /android/i.test(navigator.userAgent);
      if (isAndroid) {
        window.location.href = `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(url)}&mode=ar_preferred#Intent;scheme=https;package=com.google.ar.core;end;`;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = "pezi-lightbox.glb";
        link.click();
        toast.success(t.modelSaved);
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error(t.arFailed);
    } finally {
      setArBusy(false);
    }
  };

  const actionClass = "h-auto min-h-10 border-border bg-white px-3 py-2 text-sm font-medium";

  return (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" className={actionClass} onClick={viewAtHome} disabled={arBusy}>
        {arBusy ? t.preparingPreview : t.viewAtHome}
      </Button>
      <Button type="button" variant="outline" className={actionClass} onClick={copyLink}>
        {t.copyLink}
      </Button>
      <Button type="button" variant="outline" className={actionClass} onClick={saveImage}>
        {t.saveImage}
      </Button>
      <Button type="button" variant="outline" className={actionClass} onClick={onReset}>
        {t.startOver}
      </Button>
    </div>
  );
}
