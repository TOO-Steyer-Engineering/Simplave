import { buttonClasses } from "@/components/ui/button-classes";
import { cn } from "@/lib/utils";

/** Kompakte Hub-/CTA-Navigation (outline/sm, inhaltsbreit, flex-wrap). */
export const financeHubNavLinkClass = buttonClasses({
  variant: "outline",
  size: "sm",
});

/** Kompakte Presets / Hinweiszeilen (outline/xs). */
export const financeHubNavLinkClassXs = buttonClasses({
  variant: "outline",
  size: "xs",
});

/** Zeitraum-Presets im Finance-Steering-Filter (aktiv = Marken-Tint wie Hub-Tabs). */
export function financeHubNavPresetLinkClass(active: boolean): string {
  return cn(
    buttonClasses({ variant: "outline", size: "xs" }),
    "ui-filter-preset-link",
    active && "ui-filter-preset-link--active",
  );
}
