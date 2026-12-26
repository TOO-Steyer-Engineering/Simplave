import { Routes } from "@/lib/routes";

/**
 * Schritte der geführten Demo-Tour – bewusst framework-agnostisch: nur i18n-Keys,
 * Ziel-Route und optionaler Anker-Selektor. Texte liegen in den Sprachdateien
 * (demoTour.steps.<key>.title / .body) → mehrsprachig.
 *
 * `element` fehlt → zentriertes Popover (Seite bleibt sichtbar dahinter).
 * `element` gesetzt → Spotlight auf dieses Element (z. B. Sidebar-Sektion).
 */
export type DemoTourStep = {
  key: string;
  route?: string;
  element?: string;
};

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  { key: "welcome" },
  { key: "dashboard", route: "/dashboard", element: 'a[href="/dashboard"]' },
  {
    key: "customers",
    route: Routes.finance.customers,
    element: `a[href="${Routes.finance.partners}"]`,
  },
  { key: "projects", route: "/dashboard/projects", element: 'a[href="/dashboard/projects"]' },
  { key: "finance", route: "/dashboard/finance", element: 'a[href="/dashboard/finance"]' },
  { key: "orgchart", route: "/dashboard/org/chart", element: 'a[href="/dashboard/org/chart"]' },
  { key: "mail", route: "/dashboard/mail", element: 'a[href="/dashboard/mail"]' },
  { key: "done", route: "/dashboard" },
];

/** Kapitel-Sprung von der Marketing-Site: Kapitel-Name → Start-Schritt-Index. */
export const DEMO_TOUR_CHAPTERS: Record<string, number> = {
  dashboard: 1,
  customers: 2,
  crm: 2,
  projects: 3,
  finance: 4,
  orgchart: 5,
  mail: 6,
};
