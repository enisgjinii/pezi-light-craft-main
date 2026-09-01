import { useCallback, useRef, useState } from "react";
import { ExternalLink, Lock, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSelect } from "@/components/configurator/LanguageSelect";
import { CopyEditorPanel } from "@/components/admin/CopyEditorPanel";
import { lockAdmin } from "@/lib/admin-auth";
import { useI18n } from "@/lib/i18n-context";

export function AdminDashboard() {
  const { language, overrides } = useI18n();
  const previewRef = useRef<HTMLIFrameElement>(null);
  const reloadTimer = useRef<number | null>(null);
  const [previewKey, setPreviewKey] = useState(0);

  const refreshPreview = useCallback(() => {
    if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(() => {
      setPreviewKey((current) => current + 1);
    }, 400);
  }, []);

  const handleLogout = () => {
    lockAdmin();
    window.location.reload();
  };

  const editedCount = Object.keys(overrides).length;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#c47a45]">
            Pezi admin
          </p>
          <h1 className="text-lg font-semibold">Copy dashboard</h1>
          <p className="text-xs text-muted-foreground">
            Edit wording live · {language.toUpperCase()} · {editedCount} change
            {editedCount === 1 ? "" : "s"} saved in this browser
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelect />
          <Button type="button" variant="outline" size="sm" className="gap-2" asChild>
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" />
              Open configurator
            </a>
          </Button>
          <Button type="button" variant="ghost" size="sm" className="gap-2" onClick={handleLogout}>
            <LogOut className="size-4" />
            Lock
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <section className="flex min-h-0 flex-col border-r bg-white">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Site copy</h2>
            <p className="text-xs text-muted-foreground">
              Changes apply to the preview on the right. Export JSON when you are ready to publish.
            </p>
          </div>
          <CopyEditorPanel onEdited={refreshPreview} />
        </section>

        <section className="hidden min-h-0 flex-col bg-[#fcf9f5] lg:flex">
          <div className="flex items-center justify-between border-b bg-white px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Live preview</h2>
              <p className="text-xs text-muted-foreground">The public configurator with your edits</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPreviewKey((current) => current + 1)}
            >
              Refresh preview
            </Button>
          </div>
          <iframe
            ref={previewRef}
            key={previewKey}
            title="Configurator preview"
            src="/"
            className="min-h-0 flex-1 w-full border-0"
          />
        </section>
      </div>

      <footer className="border-t bg-white px-4 py-2 text-center text-xs text-muted-foreground lg:hidden">
        <Lock className="mr-1 inline size-3" />
        Open the configurator in another tab to preview your edits on mobile.
      </footer>
    </div>
  );
}
