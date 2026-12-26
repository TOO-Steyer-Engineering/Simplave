import { buttonClasses } from "@/components/ui/button-classes";

/** Kompakte Hub-/CTA-Navigation (outline/sm, inhaltsbreit, flex-wrap). */
export const hrHubNavLinkClass = buttonClasses({
  variant: "outline",
  size: "sm",
});

/** Primär-CTA im HR-Hub (z. B. „Neuer Mitarbeiter“). */
export const hrHubNavPrimaryLinkClass = buttonClasses({
  variant: "default",
  size: "sm",
});
