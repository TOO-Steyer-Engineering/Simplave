import type { ReactNode } from "react";
import {
  NavIconAlltag,
  NavIconCompany,
  NavIconDashboard,
  NavIconProjects,
} from "@/lib/nav-section-icons";
import {
  ARNI_L1_IDS,
  MEINE_ARBEIT_L2_IDS,
  UNTERNEHMEN_MODULE_L2_IDS,
  UNTERNEHMEN_SHEET_L2_IDS,
  withUnternehmenNavCtx,
} from "@/lib/nav/arni-menu-ia";
import {
  FINANZEN_L3_LEGACY_ROUTES,
  VERTRIEB_L3_LEGACY_ROUTES,
} from "@/lib/nav/module-hub-tabs";
import type { SidebarItem, SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { Routes } from "@/lib/routes";

export type BuildArniSidebarProjectRef = {
  id: string;
  /** Sichtbarer Sidebar-Text = Projekttitel (`projects.name`). */
  label: string;
  /** Optional: Kürzel für HoverCard-Unterzeile. */
  code?: string | null;
  /** Optional: Beschreibung für HoverCard (wie lesbarer Projektkontext). */
  description?: string | null;
};

/** HoverCard für dynamische Projekt-Links in der Sidebar. */
export function arniSidebarProjectHoverCard(
  project: BuildArniSidebarProjectRef,
): NonNullable<SidebarItem["hoverCard"]> {
  const parts: string[] = [];
  const code = project.code?.trim();
  const description = project.description?.trim();
  if (code) parts.push(code);
  if (description) parts.push(description);
  return {
    title: project.label,
    body: parts.length > 0 ? parts.join(" · ") : "—",
  };
}

export type BuildArniSidebarInput = {
  t: (key: string) => string;
  /** Optional HoverCard-Resolver (z. B. resolveSidebarNavHoverCard gebunden). */
  navHover?: (href: string) => SidebarItem["hoverCard"];
  icons?: {
    dashboard?: ReactNode;
    meineArbeit?: ReactNode;
    projekte?: ReactNode;
    unternehmen?: ReactNode;
  };
  canMail?: boolean;
  canCalendar?: boolean;
  canNotesNav?: boolean;
  canFilesNav?: boolean;
  /** Spec listet Collections nicht; v1 pragmatisch unter Meine Arbeit wenn true. */
  canCollectionsNav?: boolean;
  canSeeCrm?: boolean;
  canFinance?: boolean;
  canInventory?: boolean;
  canHr?: boolean;
  /** Einsatz-Modul unter Unternehmen; default true (wie bisher immer sichtbar). */
  canPlanning?: boolean;
  canSeeProjects?: boolean;
  /** Ohne Projektrechte, aber Mitglied in Projekten (externe Mitarbeiter): nur Baustellenmodus. */
  canSiteNav?: boolean;
  /** Data-Hosting / Automationen-Feature-Flag aus layout (showDataHostingNav). */
  showAutomationsNav?: boolean;
  openProject?: BuildArniSidebarProjectRef | null;
  /** Ignoriert — Projektfavoriten hängen in der Liste, nicht in der Sidebar. */
  favoriteProjects?: BuildArniSidebarProjectRef[];
};

function item(
  href: string,
  label: string,
  opts: Partial<SidebarItem> & { navHover?: BuildArniSidebarInput["navHover"] } = {},
): SidebarItem {
  const { navHover, ...rest } = opts;
  return {
    href,
    label,
    hoverCard: navHover?.(href),
    ...rest,
  };
}

function buildMeineArbeit(input: BuildArniSidebarInput): SidebarItem[] {
  const { t, navHover } = input;
  const items: SidebarItem[] = [];

  for (const id of MEINE_ARBEIT_L2_IDS) {
    switch (id) {
      case "aufgaben":
        items.push(
          item(Routes.tasks.root, t("nav.arni.aufgaben"), {
            pathPrefix: Routes.tasks.root,
            navHover,
          }),
        );
        break;
      case "email":
        if (input.canMail) {
          items.push(item(Routes.mail.root, t("nav.arni.email"), { navHover }));
        }
        break;
      case "zeiterfassung":
        items.push(
          item(Routes.selfService.timetracking, t("nav.arni.zeiterfassung"), {
            pathPrefix: Routes.selfService.timetracking,
            navHover,
          }),
        );
        break;
      case "kalender": {
        if (input.canMail && input.canCalendar) {
          items.push(
            item(Routes.mail.calendar, t("nav.arni.kalender"), { navHover }),
          );
        } else {
          items.push(
            item(Routes.planning.my, t("nav.arni.kalender"), {
              pathPrefix: ["/dashboard/planning/my"],
              navHover,
            }),
          );
        }
        break;
      }
      case "wiki":
        if (input.canNotesNav) {
          items.push(
            item(Routes.notes.root, t("nav.arni.wiki"), {
              pathPrefix: Routes.notes.root,
              navHover,
            }),
          );
        }
        break;
      case "dateien":
        if (input.canFilesNav) {
          items.push(
            item(Routes.files.root, t("nav.arni.dateien"), {
              pathPrefix: Routes.files.root,
              navHover,
            }),
          );
        }
        break;
      default:
        break;
    }
  }

  // Office ist kein separates L2 (Task 6 bettet Office unter Dateien ein).
  // Collections: Spec listet sie nicht; v1 unter Meine Arbeit wenn canCollectionsNav.
  if (input.canCollectionsNav) {
    items.push(
      item(Routes.collections.root, t("nav.collections"), {
        pathPrefix: Routes.collections.root,
        navHover,
      }),
    );
  }

  return items;
}

function buildProjekte(input: BuildArniSidebarInput): SidebarItem[] {
  const { t, navHover } = input;
  if (input.canSeeProjects === false) {
    return input.canSiteNav
      ? [item(Routes.site, t("siteField.title"), { pathPrefix: Routes.site, navHover })]
      : [];
  }

  // Ein Item → SidebarNav rendert flachen L1-Link (kein Accordion), wie Dashboard.
  return [
    item(Routes.projects.root, t("nav.arni.projekte"), {
      pathPrefix: Routes.projects.root,
      navHover,
    }),
  ];
}

function buildUnternehmenSheet(input: BuildArniSidebarInput): SidebarItem[] {
  const { t, navHover } = input;
  const items: SidebarItem[] = [];

  for (const id of UNTERNEHMEN_SHEET_L2_IDS) {
    switch (id) {
      case "organigram":
        items.push(
          item(withUnternehmenNavCtx(Routes.org.chart), t("nav.arni.organigram"), {
            pathPrefix: Routes.org.chart,
            navHover,
          }),
        );
        break;
      default:
        break;
    }
  }

  return items;
}

function buildUnternehmenModules(input: BuildArniSidebarInput): SidebarItem[] {
  const { t, navHover } = input;
  const items: SidebarItem[] = [];

  for (const id of UNTERNEHMEN_MODULE_L2_IDS) {
    switch (id) {
      case "partner":
        if (input.canFinance) {
          items.push(
            item(Routes.finance.partners, t("nav.arni.partner"), {
              pathPrefix: [
                Routes.finance.partners,
                Routes.finance.customers,
                Routes.finance.vendors,
                Routes.finance.contacts,
              ],
              navHover,
            }),
          );
        }
        break;
      case "vertrieb":
        if (input.canSeeCrm || input.canFinance) {
          items.push(
            item(Routes.finance.sales, t("nav.arni.vertrieb"), {
              pathPrefix: [
                Routes.finance.sales,
                Routes.finance.invoices,
                Routes.crm.root,
                ...Object.values(VERTRIEB_L3_LEGACY_ROUTES),
              ],
              navHover,
            }),
          );
        }
        break;
      case "finanzen":
        if (input.canFinance) {
          // Kein Catch-all-pathPrefix auf `/dashboard/finance` — sonst schlägt der
          // pathPrefix+hrefIsPrefix-Bonus Partner/Vertrieb. Href-Prefix bleibt für
          // sonstige Finance-Kinder; Geschwister-Module brauchen eigene pathPrefixes.
          items.push(
            item(Routes.finance.root, t("nav.arni.finanzen"), {
              pathPrefix: Object.values(FINANZEN_L3_LEGACY_ROUTES).filter(
                (p) => p !== Routes.finance.root,
              ),
              navHover,
            }),
          );
        }
        break;
      case "lager":
        if (input.canInventory) {
          items.push(
            item(Routes.inventory.root, t("nav.arni.lager"), {
              pathPrefix: Routes.inventory.root,
              navHover,
            }),
          );
        }
        break;
      case "personal":
        if (input.canHr) {
          items.push(
            item(Routes.hr.root, t("nav.arni.personal"), {
              pathPrefix: Routes.hr.root,
              navHover,
            }),
          );
        }
        break;
      case "einsatz":
        if (input.canPlanning !== false) {
          items.push(
            item(Routes.planning.root, t("nav.arni.einsatz"), {
              pathPrefix: Routes.planning.root,
              navHover,
            }),
          );
        }
        break;
      default:
        break;
    }
  }

  if (input.showAutomationsNav) {
    items.push(
      item(Routes.settings.integrations.automations, t("automations.navLabel"), {
        pathPrefix: Routes.settings.integrations.automations,
        navHover,
      }),
    );
  }

  // Einstellungen unter Automationen (Company-/Settings-Hub, kein Unternehmen-ctx).
  items.push(
    item(Routes.company.overview, t("nav.arni.einstellungen"), {
      pathPrefix: [
        "/company",
        "/settings",
        Routes.settings.company.tenants,
      ],
      navHover,
    }),
  );

  return items;
}

/**
 * Baut die Arni-Sidebar: Dashboard (flach) · Meine Arbeit · Projekte · Unternehmen.
 * L2-Sichtbarkeit bleibt an bestehende Permission-Flags gebunden.
 */
export function buildArniSidebarSections(input: BuildArniSidebarInput): SidebarSection[] {
  const { t, navHover } = input;
  const icons = input.icons ?? {};
  const dashboardLabel = t("nav.dashboard");

  const sections: SidebarSection[] = [
    {
      id: ARNI_L1_IDS[0],
      label: dashboardLabel,
      icon: icons.dashboard ?? <NavIconDashboard />,
      baseHref: Routes.dashboard,
      // Ein Item → SidebarNav rendert flachen L1-Link (kein Accordion).
      items: [
        item(Routes.dashboard, dashboardLabel, {
          exact: true,
          navHover,
        }),
      ],
    },
    {
      id: ARNI_L1_IDS[1],
      label: t("nav.arni.meineArbeit"),
      icon: icons.meineArbeit ?? <NavIconAlltag />,
      baseHref: Routes.tasks.root,
      items: buildMeineArbeit(input),
    },
    {
      id: ARNI_L1_IDS[2],
      label: t("nav.arni.projekte"),
      icon: icons.projekte ?? <NavIconProjects />,
      baseHref: Routes.projects.root,
      items: buildProjekte(input),
    },
    {
      id: ARNI_L1_IDS[3],
      label: t("nav.arni.unternehmen"),
      icon: icons.unternehmen ?? <NavIconCompany />,
      // Default-L2 = Organigram (Projektliste nur unter Projekte, kein Sheet-Duplikat).
      baseHref: withUnternehmenNavCtx(Routes.org.chart),
      items: [...buildUnternehmenSheet(input), ...buildUnternehmenModules(input)],
    },
  ];

  return sections;
}
