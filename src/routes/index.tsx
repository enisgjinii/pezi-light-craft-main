import { createFileRoute } from "@tanstack/react-router";
import { useArtwork } from "@/lib/configurator/useArtwork";
import { SceneStage } from "@/components/configurator/Scene";
import { ConfigPanel } from "@/components/configurator/ConfigPanel";
import { I18nProvider } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n-context";
import { m } from "framer-motion";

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

function ConfiguratorPage() {
  return (
    <I18nProvider>
      <ConfiguratorPageContent />
    </I18nProvider>
  );
}

function ConfiguratorPageContent() {
  const { artwork, image, accept, clear } = useArtwork();
  const { t } = useI18n();

  return (
    <m.main
      className="pezi-configurator"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <m.div
        className="cfg-stage"
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <span className="cfg-stage__brand" aria-hidden="true">
          pezi
        </span>
        <SceneStage artwork={image} />
        <p className="cfg-stage__tip">{t.stageTip}</p>
      </m.div>
      <m.aside
        className="cfg-sidebar"
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
      >
        <ConfigPanel artwork={artwork} onFile={accept} onClearFile={clear} />
      </m.aside>
    </m.main>
  );
}
