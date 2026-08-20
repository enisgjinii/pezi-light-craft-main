import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { useArtwork } from "@/lib/configurator/useArtwork";
import { ConfigPanel } from "@/components/configurator/ConfigPanel";
import { LanguageSelect } from "@/components/configurator/LanguageSelect";
import { I18nProvider } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n-context";
import { reportEmbedHeight } from "@/lib/configurator/embed";
import { useConfigurator } from "@/store/configurator";
import { cn } from "@/lib/utils";
import { m } from "framer-motion";

const SceneStage = lazy(async () => {
  const mod = await import("@/components/configurator/Scene");
  return { default: mod.SceneStage };
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pezi - Lightbox Studio" },
      {
        name: "description",
        content:
          "Composez votre lightbox personnalisée Pezi en temps réel avec design, taille, éclairage, alimentation, texte et visuel.",
      },
      { property: "og:title", content: "Pezi - Lightbox Studio" },
      {
        property: "og:description",
        content:
          "Design et fabrication dans le Golfe de Saint-Tropez. Prévisualisez votre lightbox Pezi personnalisée en 3D.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Pezi" },
      { property: "og:url", content: "https://pezi.fr/" },
      {
        property: "og:image",
        content: "https://pezi.fr/wp-content/uploads/2025/08/Design-sans-titre-2-1.png",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConfiguratorPage,
});

function SceneFallback() {
  const { t } = useI18n();
  return (
    <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
      {t.preparingPreview}
    </div>
  );
}

function ConfiguratorPage() {
  return (
    <I18nProvider>
      <ConfiguratorPageContent />
    </I18nProvider>
  );
}

function ConfiguratorPageContent() {
  const { artwork, image, accept, clear } = useArtwork();
  const environmentMode = useConfigurator((s) => s.environmentMode);
  const isNight = environmentMode === "night";

  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("embed") !== "1") return;
    const report = () => {
      reportEmbedHeight(document.documentElement.scrollHeight);
    };
    report();
    const observer = new ResizeObserver(report);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, []);

  return (
    <m.main
      className="grid min-h-dvh grid-cols-1 gap-3 bg-muted/30 p-3 min-[900px]:grid-cols-[minmax(0,1fr)_28rem]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <m.div
        className={cn(
          "relative h-[28dvh] min-h-36 w-full overflow-hidden rounded-xl min-[900px]:sticky min-[900px]:top-3 min-[900px]:h-[calc(100dvh-1.5rem)] min-[900px]:min-h-0",
          isNight ? "bg-zinc-900" : "bg-[#fcf9f5]",
        )}
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="pointer-events-none absolute inset-0 z-[2]">
          <div className="pointer-events-auto absolute right-2 top-2 min-[900px]:right-3 min-[900px]:top-3">
            <LanguageSelect
              compact
              className="bg-background/90 backdrop-blur-sm"
            />
          </div>
        </div>
        <Suspense fallback={<SceneFallback />}>
          <SceneStage artwork={image} />
        </Suspense>
      </m.div>
      <m.aside
        className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-background min-[900px]:sticky min-[900px]:top-3 min-[900px]:h-[calc(100dvh-1.5rem)]"
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
      >
        <ConfigPanel artwork={artwork} onFile={accept} onClearFile={clear} />
      </m.aside>
    </m.main>
  );
}
