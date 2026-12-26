/**
 * Anker-IDs für die konsolidierte Rechtsseite (/settings/legal).
 */

export const LEGAL_SETTINGS_ANCHORS = [
  { id: "about", labelKey: "legal.about.title" },
  { id: "imprint", labelKey: "legal.imprint.title" },
  { id: "privacy", labelKey: "legal.privacy.title" },
  { id: "terms", labelKey: "legal.terms.title" },
  { id: "licenses", labelKey: "legal.licenses.title" },
  { id: "accessibility", labelKey: "legal.accessibility.title" },
  { id: "security", labelKey: "legal.security.title" },
] as const;

export type LegalSettingsAnchorId = (typeof LEGAL_SETTINGS_ANCHORS)[number]["id"];
