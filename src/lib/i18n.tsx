import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nContext } from "./i18n-context";
import {
  applyOverrides,
  countPendingChanges,
  isPendingKey as isPendingKeyFor,
  loadDraft,
  saveDraft,
  type CopyOverrides,
} from "./i18n-overrides";

const PUBLISHED_COPY_KEY = ["published-copy"] as const;

export const LANGUAGES = ["fr", "en", "de", "nl", "fr-CH"] as const;
export type Language = (typeof LANGUAGES)[number];
export type Messages = {
  eyebrow: string;
  title: string;
  subtitle: string;
  language: string;
  languageLabel: string;
  inspirations: string;
  inspirationOptions: Record<string, string>;
  stackTitle: string;
  addPanel: string;
  panelHint: string;
  panelLabel: string;
  covering: string;
  format: string;
  duplicatePanel: string;
  moreActions: string;
  panelUntitled: string;
  movePanelUp: string;
  movePanelDown: string;
  removePanel: string;
  artworkNotice: string;
  checkoutNotice: string;
  catalogHint: string;
  pluginMissing: string;
  addingToCart: string;
  formatsHint: string;
  logoResolutionHint: string;
  logoPriceLarge: string;
  logoPriceMega: string;
  logoUploadSizesOnly: string;
  tooSmallResolution: string;
  size: string;
  power: string;
  ambience: string;
  lighting: string;
  day: string;
  night: string;
  on: string;
  off: string;
  customText: string;
  textPlaceholder: string;
  characters: string;
  lines: string;
  scaled: string;
  textSize: string;
  textSizeDecrease: string;
  textSizeIncrease: string;
  textSizes: { medium: string; large: string; mega: string };
  logoSize: string;
  logoSizeDecrease: string;
  logoSizeIncrease: string;
  artwork: string;
  summary: string;
  design: string;
  total: string;
  calculating: string;
  shownAtCart: string;
  reset: string;
  cart: string;
  fixUpload: string;
  storeError: string;
  storeUnavailable: string;
  resetDone: string;
  upload: string;
  dragFile: string;
  max: string;
  choose: string;
  replace: string;
  remove: string;
  preview: string;
  previewOf: string;
  uploading: string;
  saved: string;
  unsupported: string;
  empty: string;
  tooLarge: string;
  previewError: string;
  uploadFailed: string;
  preparingPreview: string;
  previewUnavailable: string;
  previewUnavailableHelp: string;
  countries: Record<string, string>;
  powerOptions: Record<string, { label: string; hint: string }>;
  powerSharedHint: string;
  powerMegaNote: string;
  textOverflow: string;
  cartBlockedOverflow: string;
  cartBlockedUpload: string;
  cartBlockedMapping: string;
  cartBlockedIntegration: string;
  retryPreview: string;
  catalogPriceNote: string;
  turnLampOff: string;
  turnLampOn: string;
  viewAtHome: string;
  copyLink: string;
  saveImage: string;
  startOver: string;
  linkCopied: string;
  linkCopyFailed: string;
  imageSaved: string;
  previewNotReady: string;
  modelSaved: string;
  arFailed: string;
  lightboxProduct: string;
  quantityLine: string;
  catalogFormats: { s25: string; s35: string; s120: string };
  discountHint: string;
  discountShopNote: string;
  madeInFrance: string;
  shortCircuit: string;
  uniquePieces: string;
  trackedShipping: string;
  steps: { panels: string; lighting: string; review: string };
  stepNext: string;
  stepBack: string;
};

const base: Messages = {
  eyebrow: "LIGHTBOX PERSONNALISABLE",
  title: "Votre lieu, en lumière",
  subtitle:
    "Composez votre pièce, écrivez vos lieux, allumez. Chaque panneau est imprimé et reçoit à la main à Grimaud.",
  language: "Langue",
  languageLabel: "Choisir la langue",
  inspirations: "Inspirations",
  inspirationOptions: {
    golfe: "Le Golfe",
    pile: "La pile",
    export: "Export",
    mega: "La pièce MEGA",
  },
  stackTitle: "Votre pile",
  addPanel: "Ajouter un panneau",
  panelHint: "Chaque lampe se règle séparément. Le visuel reste partagé dans la composition.",
  panelLabel: "Panneau",
  covering: "Pays",
  format: "Format",
  duplicatePanel: "Dupliquer le panneau",
  moreActions: "Plus d’actions",
  panelUntitled: "Sans titre",
  movePanelUp: "Déplacer la lampe vers le haut",
  movePanelDown: "Déplacer la lampe vers le bas",
  removePanel: "Supprimer la lampe",
  artworkNotice:
    "Le logo s’applique aux formats Grande et Mega. Le fichier original est enregistré avec la commande pour l’atelier.",
  checkoutNotice:
    "Chaque lampe est ajoutée au panier comme article boutique (prix WooCommerce). Les remises quantité s’appliquent au checkout.",
  catalogHint: "Prix catalogue ; remises éventuelles appliquées dans le panier.",
  pluginMissing:
    "La commande sera disponible dès que le plugin PEZI sera installé sur la boutique WordPress.",
  addingToCart: "Ajout au panier…",
  formatsHint: "PNG, JPG, SVG ou PDF",
  logoResolutionHint: "PNG/JPG : 1500 px minimum sur le plus grand côté",
  logoPriceLarge: "Grande : +{price} €",
  logoPriceMega: "Mega : inclus",
  logoUploadSizesOnly:
    "Le dépôt de logo est disponible uniquement pour les formats Grande et Mega.",
  tooSmallResolution: "Résolution insuffisante (minimum {min} px sur le plus grand côté).",
  size: "Taille",
  power: "Alimentation",
  ambience: "Ambiance",
  lighting: "Éclairage",
  day: "Jour",
  night: "Nuit",
  on: "Allumé",
  off: "Éteint",
  customText: "Votre texte",
  textPlaceholder: "Texte à inscrire sur votre lampe",
  characters: "caractères",
  lines: "lignes",
  scaled: "Texte ajusté pour tenir sur le panneau",
  textSize: "Taille du texte",
  textSizeDecrease: "Réduire le texte",
  textSizeIncrease: "Agrandir le texte",
  textSizes: { medium: "Moyenne", large: "Grande", mega: "MEGA" },
  logoSize: "Taille du visuel",
  logoSizeDecrease: "Réduire le visuel",
  logoSizeIncrease: "Agrandir le visuel",
  artwork: "Votre visuel",
  summary: "Votre configuration",
  design: "Design",
  total: "Total TTC",
  calculating: "Calcul…",
  shownAtCart: "Indiqué au panier",
  reset: "Réinitialiser",
  cart: "Voir mon panier",
  fixUpload: "Veuillez corriger le téléchargement du visuel avant de commander.",
  storeError: "Impossible de joindre la boutique. Veuillez réessayer.",
  storeUnavailable: "La commande en ligne sera disponible dès que la boutique sera connectée.",
  resetDone: "Configuration réinitialisée.",
  upload: "Télécharger",
  dragFile: "Déposez un fichier ici",
  max: "max",
  choose: "Choisir un fichier",
  replace: "Remplacer",
  remove: "Supprimer le visuel",
  preview: "Génération de l’aperçu…",
  previewOf: "Aperçu de {filename}",
  uploading: "Téléchargement…",
  saved: "enregistré avec votre commande",
  unsupported: "Fichier non pris en charge. Veuillez choisir un PNG, JPG, SVG ou PDF.",
  empty: "Ce fichier semble vide.",
  tooLarge: "Fichier trop volumineux (maximum {max}).",
  previewError: "Impossible de générer un aperçu pour ce fichier.",
  uploadFailed: "Échec du téléchargement. Veuillez réessayer.",
  preparingPreview: "Préparation de l’aperçu…",
  previewUnavailable: "Aperçu 3D indisponible",
  previewUnavailableHelp:
    "Votre navigateur n’a pas pu démarrer WebGL. La configuration et la commande restent disponibles.",
  countries: {
    france: "France",
    germany: "Allemagne",
    netherlands: "Pays-Bas",
    switzerland: "Suisse",
    spain: "Espagne",
  },
  powerOptions: {
    battery: { label: "Portable", hint: "Sans fil, recharge USB-C" },
    plug: { label: "À brancher", hint: "Version secteur, prise murale" },
  },
  powerSharedHint: "Une alimentation unique pour toute la composition.",
  powerMegaNote:
    "Le 120 cm Mega est un produit simple en boutique : le choix d’alimentation est enregistré, le tarif reste celui du produit Mega.",
  textOverflow:
    "Ce texte ne tient pas sur le panneau. Raccourcissez-le pour que l’aperçu et la commande soient identiques.",
  cartBlockedOverflow: "Raccourcissez le texte pour qu’il tienne sur le panneau.",
  cartBlockedUpload: "Attendez la fin du téléchargement du visuel, ou corrigez-le.",
  cartBlockedMapping: "Ce format n’est pas encore relié à un produit boutique.",
  cartBlockedIntegration:
    "La commande sera disponible dès que le plugin PEZI et le secret serveur seront configurés.",
  retryPreview: "Réessayer l’aperçu 3D",
  catalogPriceNote:
    "Total catalogue TTC. D’éventuelles remises quantité s’appliquent dans le panier WooCommerce.",
  turnLampOff: "Lumière éteinte",
  turnLampOn: "Lumière allumée",
  viewAtHome: "Voir chez moi",
  copyLink: "Copier le lien",
  saveImage: "Enregistrer l’image",
  startOver: "Recommencer",
  linkCopied: "Lien copié.",
  linkCopyFailed: "Impossible de copier le lien.",
  imageSaved: "Image enregistrée.",
  previewNotReady: "L’aperçu 3D n’est pas encore prêt.",
  modelSaved: "Modèle 3D téléchargé — ouvrez-le pour le voir chez vous.",
  arFailed: "Impossible de préparer le modèle AR.",
  lightboxProduct: "Lightboxe {format}",
  quantityLine: "{count} × {product}",
  catalogFormats: { s25: "Moyenne", s35: "Grande", s120: "MEGA" },
  discountHint: "Ajoutez {count} panneaux {format} pour passer à -15%",
  discountShopNote: "(Remise appliquée par format, visible sur la boutique.)",
  madeInFrance: "Fabriqué en France",
  shortCircuit: "Circuit court",
  uniquePieces: "Pièces uniques",
  trackedShipping: "Expédition suivie",
  steps: { panels: "Lampes", lighting: "Éclairage", review: "Récap" },
  stepNext: "Suivant",
  stepBack: "Retour",
};

const translations: Record<Language, Messages> = {
  fr: base,
  "fr-CH": {
    ...base,
    language: "Langue",
    languageLabel: "Choisir la langue",
    inspirationOptions: {
      golfe: "Le Golfe",
      pile: "La pile",
      export: "Export",
      mega: "La pièce MEGA",
    },
  },
  en: {
    ...base,
    eyebrow: "CUSTOM LIGHTBOX",
    title: "Your place, illuminated",
    subtitle:
      "Compose your piece, write your places, switch it on. Each panel is printed and finished by hand in Grimaud.",
    language: "Language",
    languageLabel: "Choose language",
    inspirations: "Inspirations",
    inspirationOptions: {
      golfe: "The Gulf",
      pile: "The stack",
      export: "Export",
      mega: "The MEGA piece",
    },
    stackTitle: "Your stack",
    addPanel: "Add a panel",
    covering: "Country",
    format: "Format",
    duplicatePanel: "Duplicate panel",
    moreActions: "More actions",
    panelHint: "Each lamp is editable. Artwork stays shared across the stack.",
    panelLabel: "Lamp",
    panelUntitled: "Untitled",
    movePanelUp: "Move lamp up",
    movePanelDown: "Move lamp down",
    removePanel: "Remove lamp",
    artworkNotice:
      "Logo upload is available for Large and Mega. The original file is stored with the order for the workshop.",
    checkoutNotice:
      "Each lamp is added to the cart as a shop item (WooCommerce prices). Quantity discounts apply at checkout.",
    catalogHint: "Catalogue price; any discounts are applied in the cart.",
    pluginMissing:
      "Ordering will be available once the PEZI plugin is installed on the WordPress store.",
    addingToCart: "Adding to cart…",
    formatsHint: "PNG, JPG, SVG or PDF",
    logoResolutionHint: "PNG/JPG: minimum 1500 px on the longest side",
    logoPriceLarge: "Large: +€{price}",
    logoPriceMega: "Mega: included",
    logoUploadSizesOnly: "Logo upload is only available for Large and Mega sizes.",
    tooSmallResolution: "Resolution too low (minimum {min} px on the longest side).",
    size: "Size",
    power: "Power",
    ambience: "Ambience",
    lighting: "Lighting",
    day: "Day",
    night: "Night",
    on: "On",
    off: "Off",
    customText: "Your text",
    textPlaceholder: "Text to display on your light",
    characters: "characters",
    lines: "lines",
    scaled: "Text scaled to fit the sign",
    textSize: "Text size",
    textSizeDecrease: "Decrease text size",
    textSizeIncrease: "Increase text size",
    textSizes: { medium: "Medium", large: "Large", mega: "MEGA" },
    logoSize: "Artwork size",
    logoSizeDecrease: "Decrease artwork size",
    logoSizeIncrease: "Increase artwork size",
    artwork: "Your artwork",
    summary: "Your configuration",
    design: "Design",
    total: "Total incl. VAT",
    calculating: "Calculating…",
    shownAtCart: "Shown at cart",
    reset: "Reset",
    cart: "View my cart",
    fixUpload: "Please fix the artwork upload before ordering.",
    storeError: "Could not reach the store. Please try again.",
    storeUnavailable: "Ordering will be available as soon as the store is connected.",
    resetDone: "Configuration reset.",
    upload: "Upload",
    dragFile: "Drag a file here",
    max: "max",
    choose: "Choose file",
    replace: "Replace",
    remove: "Remove artwork",
    preview: "Generating preview…",
    previewOf: "Preview of {filename}",
    uploading: "Uploading…",
    saved: "saved with your order",
    unsupported: "Unsupported file. Please upload a PNG, JPG, SVG or PDF.",
    empty: "That file appears to be empty.",
    tooLarge: "File is too large (max {max}).",
    previewError: "We could not generate a preview for this file.",
    uploadFailed: "Upload failed. Please try again.",
    preparingPreview: "Preparing preview…",
    previewUnavailable: "3D preview unavailable",
    previewUnavailableHelp:
      "Your browser could not start WebGL. Configuration and ordering remain available.",
    countries: {
      france: "France",
      germany: "Germany",
      netherlands: "Netherlands",
      switzerland: "Switzerland",
      spain: "Spain",
    },
    powerOptions: {
      battery: { label: "Portable", hint: "Cordless, USB-C rechargeable" },
      plug: { label: "Plug-in", hint: "Mains wall-plug version" },
    },
    powerSharedHint: "One power choice for the whole stack.",
    powerMegaNote:
      "The 120 cm Mega is a simple shop product: power is saved with the order, the Mega price stays unchanged.",
    textOverflow:
      "This text does not fit on the sign. Shorten it so the preview and the order stay identical.",
    cartBlockedOverflow: "Shorten the text so it fits on the sign.",
    cartBlockedUpload: "Wait for the artwork upload to finish, or fix the file.",
    cartBlockedMapping: "This size is not mapped to a shop product yet.",
    cartBlockedIntegration:
      "Ordering will be available once the PEZI plugin and server secret are configured.",
    retryPreview: "Retry 3D preview",
    catalogPriceNote:
      "Catalogue total incl. VAT. Any quantity discounts are applied in the WooCommerce cart.",
    turnLampOff: "Light off",
    turnLampOn: "Light on",
    viewAtHome: "View in my room",
    copyLink: "Copy link",
    saveImage: "Save image",
    startOver: "Start over",
    linkCopied: "Link copied.",
    linkCopyFailed: "Could not copy the link.",
    imageSaved: "Image saved.",
    previewNotReady: "The 3D preview is not ready yet.",
    modelSaved: "3D model downloaded — open it to view in your room.",
    arFailed: "Could not prepare the AR model.",
    lightboxProduct: "Lightbox {format}",
    quantityLine: "{count} × {product}",
    catalogFormats: { s25: "Medium", s35: "Large", s120: "MEGA" },
    discountHint: "Add {count} {format} panels to unlock -15%",
    discountShopNote: "(Discount applied per size, shown in the shop.)",
    madeInFrance: "Made in France",
    shortCircuit: "Short supply chain",
    uniquePieces: "Unique pieces",
    trackedShipping: "Tracked shipping",
    steps: { panels: "Lamps", lighting: "Lighting", review: "Review" },
    stepNext: "Next",
    stepBack: "Back",
  },
  de: {
    ...base,
    eyebrow: "PERSONALISIERTE LEUCHTBOX",
    title: "Ihr Ort im Licht",
    subtitle:
      "Gestalten Sie Ihr Stück, schreiben Sie Ihre Orte darauf und schalten Sie es ein. Jedes Panel wird in Grimaud von Hand bedruckt und fertiggestellt.",
    language: "Sprache",
    languageLabel: "Sprache wählen",
    inspirations: "Inspirationen",
    inspirationOptions: {
      golfe: "Der Golf",
      pile: "Der Stapel",
      export: "Export",
      mega: "Das MEGA-Stück",
    },
    stackTitle: "Ihr Stapel",
    addPanel: "Lampe hinzufügen",
    covering: "Land",
    format: "Format",
    duplicatePanel: "Panel duplizieren",
    moreActions: "Weitere Aktionen",
    panelHint: "Jede Lampe ist separat einstellbar. Das Motiv bleibt in der Komposition geteilt.",
    panelLabel: "Lampe",
    panelUntitled: "Ohne Titel",
    movePanelUp: "Lampe nach oben verschieben",
    movePanelDown: "Lampe nach unten verschieben",
    removePanel: "Lampe entfernen",
    artworkNotice:
      "Logo-Upload ist für Groß und Mega verfügbar. Die Originaldatei wird mit der Bestellung für die Werkstatt gespeichert.",
    checkoutNotice:
      "Jede Lampe wird als Shop-Artikel in den Warenkorb gelegt (WooCommerce-Preise). Mengenrabatte gelten an der Kasse.",
    catalogHint: "Katalogpreis; Rabatte werden im Warenkorb angewendet.",
    pluginMissing:
      "Die Bestellung ist verfügbar, sobald das PEZI-Plugin im WordPress-Shop installiert ist.",
    addingToCart: "Wird in den Warenkorb gelegt…",
    formatsHint: "PNG, JPG, SVG oder PDF",
    logoResolutionHint: "PNG/JPG: mindestens 1500 px auf der längsten Seite",
    logoPriceLarge: "Groß: +{price} €",
    logoPriceMega: "Mega: inklusive",
    logoUploadSizesOnly: "Logo-Upload ist nur für die Formate Groß und Mega verfügbar.",
    tooSmallResolution: "Auflösung zu niedrig (mindestens {min} px auf der längsten Seite).",
    size: "Größe",
    power: "Stromversorgung",
    ambience: "Ambiente",
    lighting: "Beleuchtung",
    day: "Tag",
    night: "Nacht",
    on: "An",
    off: "Aus",
    customText: "Ihr Text",
    textPlaceholder: "Text für Ihre Leuchte",
    characters: "Zeichen",
    lines: "Zeilen",
    scaled: "Text an das Schild angepasst",
    textSize: "Textgröße",
    textSizeDecrease: "Text verkleinern",
    textSizeIncrease: "Text vergrößern",
    textSizes: { medium: "Mittel", large: "Groß", mega: "MEGA" },
    logoSize: "Motivgröße",
    logoSizeDecrease: "Motiv verkleinern",
    logoSizeIncrease: "Motiv vergrößern",
    artwork: "Ihr Motiv",
    summary: "Ihre Konfiguration",
    design: "Design",
    total: "Gesamt inkl. MwSt.",
    calculating: "Wird berechnet…",
    shownAtCart: "Im Warenkorb angezeigt",
    reset: "Zurücksetzen",
    cart: "Warenkorb ansehen",
    fixUpload: "Bitte korrigieren Sie den Upload vor der Bestellung.",
    storeError: "Der Shop ist nicht erreichbar. Bitte versuchen Sie es erneut.",
    storeUnavailable: "Die Bestellung ist verfügbar, sobald der Shop verbunden ist.",
    resetDone: "Konfiguration zurückgesetzt.",
    choose: "Datei auswählen",
    replace: "Ersetzen",
    remove: "Motiv entfernen",
    dragFile: "Datei hier ablegen",
    upload: "Hochladen",
    max: "max.",
    preview: "Vorschau wird erstellt…",
    previewOf: "Vorschau von {filename}",
    uploading: "Wird hochgeladen…",
    saved: "mit Ihrer Bestellung gespeichert",
    unsupported: "Nicht unterstützte Datei. Bitte wählen Sie PNG, JPG, SVG oder PDF.",
    empty: "Diese Datei scheint leer zu sein.",
    tooLarge: "Datei ist zu groß (maximal {max}).",
    previewError: "Für diese Datei konnte keine Vorschau erstellt werden.",
    uploadFailed: "Upload fehlgeschlagen. Bitte versuchen Sie es erneut.",
    preparingPreview: "Vorschau wird vorbereitet…",
    previewUnavailable: "3D-Vorschau nicht verfügbar",
    previewUnavailableHelp:
      "Ihr Browser konnte WebGL nicht starten. Konfiguration und Bestellung bleiben verfügbar.",
    countries: {
      france: "Frankreich",
      germany: "Deutschland",
      netherlands: "Niederlande",
      switzerland: "Schweiz",
      spain: "Spanien",
    },
    powerOptions: {
      battery: { label: "Tragbar", hint: "Kabellos, USB-C aufladbar" },
      plug: { label: "Netzbetrieb", hint: "Mit Netzkabel und Stecker" },
    },
    powerSharedHint: "Eine Stromversorgung für die ganze Komposition.",
    powerMegaNote:
      "Das 120-cm-Mega ist ein einfaches Shop-Produkt: Die Stromwahl wird gespeichert, der Mega-Preis bleibt gleich.",
    textOverflow:
      "Dieser Text passt nicht auf das Schild. Kürzen Sie ihn, damit Vorschau und Bestellung identisch bleiben.",
    cartBlockedOverflow: "Kürzen Sie den Text, bis er auf das Schild passt.",
    cartBlockedUpload:
      "Warten Sie, bis der Motiv-Upload fertig ist, oder korrigieren Sie die Datei.",
    cartBlockedMapping: "Dieses Format ist noch keinem Shop-Produkt zugeordnet.",
    cartBlockedIntegration:
      "Die Bestellung ist verfügbar, sobald das PEZI-Plugin und das Server-Geheimnis konfiguriert sind.",
    retryPreview: "3D-Vorschau erneut versuchen",
    catalogPriceNote:
      "Katalogsumme inkl. MwSt. Mengenrabatte werden im WooCommerce-Warenkorb angewendet.",
    turnLampOff: "Licht aus",
    turnLampOn: "Licht an",
    viewAtHome: "Bei mir ansehen",
    copyLink: "Link kopieren",
    saveImage: "Bild speichern",
    startOver: "Neu beginnen",
    linkCopied: "Link kopiert.",
    linkCopyFailed: "Der Link konnte nicht kopiert werden.",
    imageSaved: "Bild gespeichert.",
    previewNotReady: "Die 3D-Vorschau ist noch nicht bereit.",
    modelSaved: "3D-Modell heruntergeladen — öffnen Sie es, um es bei sich zu sehen.",
    arFailed: "Das AR-Modell konnte nicht vorbereitet werden.",
    lightboxProduct: "Lightboxe {format}",
    quantityLine: "{count} × {product}",
    catalogFormats: { s25: "Mittel", s35: "Groß", s120: "MEGA" },
    discountHint: "Fügen Sie {count} Panels {format} hinzu, um -15% zu erhalten",
    discountShopNote: "(Rabatt gilt pro Format und ist im Shop sichtbar.)",
    madeInFrance: "Hergestellt in Frankreich",
    shortCircuit: "Kurze Wege",
    uniquePieces: "Unikate",
    trackedShipping: "Sendungsverfolgung",
    steps: { panels: "Lampen", lighting: "Licht", review: "Überblick" },
    stepNext: "Weiter",
    stepBack: "Zurück",
  },
  nl: {
    ...base,
    eyebrow: "GEPERSONALISEERDE LIGHTBOX",
    title: "Jouw plek, verlicht",
    subtitle:
      "Stel je stuk samen, schrijf je plaatsen erop en zet het aan. Elk paneel wordt in Grimaud met de hand gedrukt en afgewerkt.",
    language: "Taal",
    languageLabel: "Kies taal",
    inspirations: "Inspiraties",
    inspirationOptions: {
      golfe: "De Golf",
      pile: "De stapel",
      export: "Export",
      mega: "Het MEGA-stuk",
    },
    stackTitle: "Jouw stapel",
    addPanel: "Lamp toevoegen",
    covering: "Land",
    format: "Formaat",
    duplicatePanel: "Paneel dupliceren",
    moreActions: "Meer acties",
    panelHint:
      "Elke lamp is afzonderlijk aanpasbaar. De afbeelding blijft gedeeld in de compositie.",
    panelLabel: "Lamp",
    panelUntitled: "Naamloos",
    movePanelUp: "Lamp omhoog verplaatsen",
    movePanelDown: "Lamp omlaag verplaatsen",
    removePanel: "Lamp verwijderen",
    artworkNotice:
      "Logo-upload is beschikbaar voor Groot en Mega. Het originele bestand wordt bij de bestelling bewaard voor het atelier.",
    checkoutNotice:
      "Elke lamp wordt als winkelartikel in de mand gelegd (WooCommerce-prijzen). Korting op hoeveelheid geldt bij het afrekenen.",
    catalogHint: "Catalogusprijs; eventuele kortingen worden in de mand toegepast.",
    pluginMissing:
      "Bestellen is mogelijk zodra de PEZI-plugin in de WordPress-winkel is geïnstalleerd.",
    addingToCart: "Toevoegen aan winkelmand…",
    formatsHint: "PNG, JPG, SVG of PDF",
    logoResolutionHint: "PNG/JPG: minimaal 1500 px op de langste zijde",
    logoPriceLarge: "Groot: +€{price}",
    logoPriceMega: "Mega: inbegrepen",
    logoUploadSizesOnly: "Logo-upload is alleen beschikbaar voor de formaten Groot en Mega.",
    tooSmallResolution: "Resolutie te laag (minimaal {min} px op de langste zijde).",
    size: "Formaat",
    power: "Voeding",
    ambience: "Sfeer",
    lighting: "Verlichting",
    day: "Dag",
    night: "Nacht",
    on: "Aan",
    off: "Uit",
    customText: "Jouw tekst",
    textPlaceholder: "Tekst op je lamp",
    characters: "tekens",
    lines: "regels",
    scaled: "Tekst aangepast aan het bord",
    textSize: "Tekstgrootte",
    textSizeDecrease: "Tekst verkleinen",
    textSizeIncrease: "Tekst vergroten",
    textSizes: { medium: "Normaal", large: "Groot", mega: "MEGA" },
    logoSize: "Afbeeldingsgrootte",
    logoSizeDecrease: "Afbeelding verkleinen",
    logoSizeIncrease: "Afbeelding vergroten",
    artwork: "Jouw afbeelding",
    summary: "Jouw configuratie",
    design: "Ontwerp",
    total: "Totaal incl. btw",
    calculating: "Berekenen…",
    shownAtCart: "Te zien in winkelmand",
    reset: "Resetten",
    cart: "Naar mijn winkelmand",
    fixUpload: "Corrigeer de upload voordat je bestelt.",
    storeError: "De winkel is niet bereikbaar. Probeer het opnieuw.",
    storeUnavailable: "Bestellen is mogelijk zodra de winkel is verbonden.",
    resetDone: "Configuratie gereset.",
    choose: "Bestand kiezen",
    replace: "Vervangen",
    remove: "Afbeelding verwijderen",
    dragFile: "Sleep hier een bestand",
    upload: "Uploaden",
    max: "max.",
    preview: "Voorbeeld maken…",
    previewOf: "Voorbeeld van {filename}",
    uploading: "Uploaden…",
    saved: "opgeslagen bij je bestelling",
    unsupported: "Bestand wordt niet ondersteund. Upload een PNG, JPG, SVG of PDF.",
    empty: "Dit bestand lijkt leeg te zijn.",
    tooLarge: "Bestand is te groot (maximaal {max}).",
    previewError: "Voor dit bestand kon geen voorbeeld worden gemaakt.",
    uploadFailed: "Upload mislukt. Probeer het opnieuw.",
    preparingPreview: "Voorbeeld voorbereiden…",
    previewUnavailable: "3D-voorbeeld niet beschikbaar",
    previewUnavailableHelp:
      "Je browser kon WebGL niet starten. Configureren en bestellen blijven beschikbaar.",
    countries: {
      france: "Frankrijk",
      germany: "Duitsland",
      netherlands: "Nederland",
      switzerland: "Zwitserland",
      spain: "Spanje",
    },
    powerOptions: {
      battery: { label: "Draagbaar", hint: "Draadloos, USB-C oplaadbaar" },
      plug: { label: "Stekker", hint: "Netsnoerversie voor het stopcontact" },
    },
    powerSharedHint: "Eén voeding voor de hele compositie.",
    powerMegaNote:
      "De 120 cm Mega is een eenvoudig winkelproduct: de voedingskeuze wordt bewaard, de Mega-prijs blijft gelijk.",
    textOverflow:
      "Deze tekst past niet op het bord. Kort hem in zodat voorbeeld en bestelling identiek blijven.",
    cartBlockedOverflow: "Kort de tekst in tot hij op het bord past.",
    cartBlockedUpload: "Wacht tot de upload klaar is, of corrigeer het bestand.",
    cartBlockedMapping: "Dit formaat is nog niet gekoppeld aan een winkelproduct.",
    cartBlockedIntegration:
      "Bestellen is mogelijk zodra de PEZI-plugin en het servergeheim zijn geconfigureerd.",
    retryPreview: "3D-voorbeeld opnieuw proberen",
    catalogPriceNote:
      "Catalogustotaal incl. btw. Eventuele hoeveelheidskortingen worden in de WooCommerce-winkelmand toegepast.",
    turnLampOff: "Licht uit",
    turnLampOn: "Licht aan",
    viewAtHome: "Bij mij bekijken",
    copyLink: "Link kopiëren",
    saveImage: "Afbeelding opslaan",
    startOver: "Opnieuw beginnen",
    linkCopied: "Link gekopieerd.",
    linkCopyFailed: "De link kon niet worden gekopieerd.",
    imageSaved: "Afbeelding opgeslagen.",
    previewNotReady: "Het 3D-voorbeeld is nog niet klaar.",
    modelSaved: "3D-model gedownload — open het om het bij jou te zien.",
    arFailed: "Het AR-model kon niet worden voorbereid.",
    lightboxProduct: "Lightboxe {format}",
    quantityLine: "{count} × {product}",
    catalogFormats: { s25: "Medium", s35: "Groot", s120: "MEGA" },
    discountHint: "Voeg {count} panelen {format} toe voor -15%",
    discountShopNote: "(Korting per formaat, zichtbaar in de winkel.)",
    madeInFrance: "Gemaakt in Frankrijk",
    shortCircuit: "Korte keten",
    uniquePieces: "Unieke stukken",
    trackedShipping: "Traceerbare verzending",
    steps: { panels: "Lampen", lighting: "Licht", review: "Overzicht" },
    stepNext: "Volgende",
    stepBack: "Terug",
  },
};

export const I18N_MESSAGES = translations;

export function I18nProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [language, setLanguage] = useState<Language>("fr");
  const [storageReady, setStorageReady] = useState(false);
  const [draftOverrides, setDraftOverrides] = useState<CopyOverrides>({});
  const [isPublishing, setIsPublishing] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("pezi-language");
    if (LANGUAGES.includes(stored as Language)) setLanguage(stored as Language);
    setIsAdmin(window.location.pathname.startsWith("/admin"));
    setStorageReady(true);
  }, []);
  useEffect(() => {
    if (storageReady) window.localStorage.setItem("pezi-language", language);
  }, [language, storageReady]);
  useEffect(() => {
    document.documentElement.lang = language === "fr-CH" ? "fr-CH" : language;
  }, [language]);

  const publishedQuery = useQuery({
    queryKey: PUBLISHED_COPY_KEY,
    queryFn: async () => {
      const { getPublishedCopy } = await import("./copy.functions");
      return getPublishedCopy();
    },
    refetchInterval: 30_000,
    staleTime: 5_000,
    enabled: storageReady,
  });

  const publishedBundle = publishedQuery.data;
  const publishedOverrides = publishedBundle?.languages[language] ?? {};
  const publishVersion = publishedBundle?.version ?? 0;
  const publishUpdatedAt = publishedBundle?.updatedAt ?? null;

  useEffect(() => {
    if (!storageReady || !isAdmin) return;
    setDraftOverrides(loadDraft(language));
  }, [language, storageReady, isAdmin]);

  const commitDraft = (next: CopyOverrides) => {
    setDraftOverrides(next);
    if (isAdmin) saveDraft(language, next);
  };

  const setOverride = (path: string, value: string) =>
    commitDraft({ ...draftOverrides, [path]: value });

  const resetOverride = (path: string) => {
    const publishedValue = publishedOverrides[path];
    if (publishedValue !== undefined) {
      commitDraft({ ...draftOverrides, [path]: publishedValue });
      return;
    }
    const { [path]: removed, ...rest } = draftOverrides;
    if (removed === undefined) return;
    commitDraft(rest);
  };

  const revertDraftToPublished = () => commitDraft({ ...publishedOverrides });

  const resetAllOverrides = () => revertDraftToPublished();

  const publishDraft = async () => {
    setIsPublishing(true);
    try {
      const { publishCopy } = await import("./copy.functions");
      return publishCopy({
        data: {
          language,
          overrides: draftOverrides,
          expectedVersion: publishVersion,
        },
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const refreshPublished = async () => {
    await queryClient.invalidateQueries({ queryKey: PUBLISHED_COPY_KEY });
  };

  const source = translations[language];
  const activeOverrides = isAdmin ? draftOverrides : publishedOverrides;
  const pendingCount = isAdmin
    ? countPendingChanges(draftOverrides, publishedOverrides)
    : 0;

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: applyOverrides(source, activeOverrides),
      source,
      draftOverrides,
      publishedOverrides,
      overrides: draftOverrides,
      pendingCount,
      publishMeta: {
        version: publishVersion,
        updatedAt: publishUpdatedAt,
        connected: publishedBundle?.ok === true,
        syncing: publishedQuery.isFetching,
        publishReady: false,
      },
      isPublishing,
      setOverride,
      resetOverride,
      resetAllOverrides,
      publishDraft,
      revertDraftToPublished,
      refreshPublished,
      isPendingKey: (path: string) => isPendingKeyFor(path, draftOverrides, publishedOverrides),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      language,
      source,
      draftOverrides,
      publishedOverrides,
      activeOverrides,
      pendingCount,
      publishVersion,
      publishUpdatedAt,
      publishedBundle?.ok,
      publishedQuery.isFetching,
      isPublishing,
      isAdmin,
    ],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
