import { LanguageSelect } from "@/components/configurator/LanguageSelect";
import { CopyEditorPanel } from "@/components/admin/CopyEditorPanel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lockAdmin } from "@/lib/admin-auth";
import { useI18n } from "@/lib/i18n-context";
import { ExternalLink, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AdminDashboard() {
  const { language, overrides } = useI18n();
  const editedCount = Object.keys(overrides).length;

  const handleLogout = () => {
    lockAdmin();
    window.location.reload();
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="min-h-dvh bg-[#fcf9f5]">
        <header className="sticky top-0 z-10 border-b border-black/5 bg-[#fcf9f5]/90 backdrop-blur-sm">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold lowercase tracking-[0.18em] text-[#c47a45]">
                pezi
              </p>
              <p className="truncate text-sm text-muted-foreground">
                Copy · {language.toUpperCase()}
                {editedCount > 0 ? (
                  <span className="ml-1.5 inline-flex rounded-full bg-[#c47a45]/10 px-1.5 py-0.5 text-[0.65rem] font-medium text-[#c47a45]">
                    {editedCount}
                  </span>
                ) : null}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <LanguageSelect compact />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground"
                asChild
              >
                <a href="/" target="_blank" rel="noreferrer" aria-label="Open configurator">
                  <ExternalLink className="size-4" />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground"
                onClick={handleLogout}
                aria-label="Lock admin"
              >
                <Lock className="size-4" />
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-4 py-4">
          <CopyEditorPanel />
        </main>
      </div>
    </TooltipProvider>
  );
}
