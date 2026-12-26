import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { buildArniSidebarSections } from "@/lib/nav/build-arni-sidebar-sections";
import { ARNI_L1_IDS } from "@/lib/nav/arni-menu-ia";
import {
  flattenHubSubItemsToGroupLeaves,
  getActiveItemHrefInSection,
  getSectionContainingPath,
  isSidebarDialogItem,
  sidebarGroupLabelBreaks,
  sidebarItemStartsAfterGroup,
  chunkSidebarItemsByGroupLabel,
  type SidebarSection,
} from "@/lib/nav/sidebar-nav-utils";
import {
  compactHighlightHref,
  itemHasVisibleSubItems,
  sidebarParentClickExpandsOnly,
  sidebarTopSubItemsExpanded,
} from "@/lib/nav/owning-sidebar-parent";

function mockSection(id: string, hrefs: string[]): SidebarSection {
  return {
    id,
    label: id,
    items: hrefs.map((href) => ({ href, label: href })),
  };
}

describe("isSidebarDialogItem", () => {
  it("erkennt Mail, Belegscan, Zeiterfassung und interne Nachrichten", () => {
    expect(isSidebarDialogItem({ sidebarDialog: "mail" })).toBe(true);
    expect(isSidebarDialogItem({ sidebarDialog: "receiptScan" })).toBe(true);
    expect(isSidebarDialogItem({ sidebarDialog: "timetracking" })).toBe(true);
    expect(isSidebarDialogItem({ sidebarDialog: "internalAnnouncement" })).toBe(true);
    expect(isSidebarDialogItem({})).toBe(false);
  });
});

describe("SidebarNav", () => {
  const sections: SidebarSection[] = [
    mockSection("projects", [
      "/dashboard/projects",
      "/dashboard/projects/list",
      "/dashboard/projects/favorites",
    ]),
    mockSection("finance", [
      "/dashboard/finance",
      "/dashboard/finance/customers",
      "/dashboard/finance/invoices",
    ]),
    mockSection("settings", [
      "/settings",
      "/settings/app/locale",
      "/settings/company/overview",
    ]),
  ];

  describe("getSectionContainingPath (route-aware initial open)", () => {
    it("gibt die Sektion für exakte Route zurück", () => {
      expect(getSectionContainingPath(sections, "/dashboard/projects")).toBe("projects");
      expect(getSectionContainingPath(sections, "/dashboard/finance")).toBe("finance");
      expect(getSectionContainingPath(sections, "/settings")).toBe("settings");
    });

    it("überspringt die Favoriten-Sektion zugunsten des Originals", () => {
      const withFavorites: SidebarSection[] = [
        {
          id: "favorites",
          label: "Favoriten",
          items: [{ href: "/dashboard/crm/pipeline", label: "Pipeline" }],
        },
        {
          id: "crm",
          label: "CRM",
          items: [{ href: "/dashboard/crm/pipeline", label: "Pipeline" }],
        },
      ];
      expect(getSectionContainingPath(withFavorites, "/dashboard/crm/pipeline")).toBe("crm");
    });

    it("gibt die Sektion für Unterseiten zurück", () => {
      expect(getSectionContainingPath(sections, "/dashboard/projects/list")).toBe("projects");
      expect(getSectionContainingPath(sections, "/dashboard/projects/favorites")).toBe("projects");
      expect(getSectionContainingPath(sections, "/dashboard/finance/customers")).toBe("finance");
      expect(getSectionContainingPath(sections, "/dashboard/finance/invoices/123")).toBe("finance");
      expect(getSectionContainingPath(sections, "/settings/app/locale")).toBe("settings");
    });

    it("Organigramm-Route aktiviert die Projekte-Sektion", () => {
      const projectsSection: SidebarSection = {
        id: "projects",
        label: "Projekte",
        items: [
          { href: "/dashboard/projects", label: "Übersicht" },
          {
            href: "/dashboard/org/chart",
            label: "Organigramm",
            pathPrefix: "/dashboard/org/chart",
          },
        ],
      };
      expect(getSectionContainingPath([projectsSection], "/dashboard/org/chart")).toBe("projects");
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/org/chart")).toBe(
        "/dashboard/org/chart",
      );
    });

    it("gibt null für unbekannte Routen zurück", () => {
      expect(getSectionContainingPath(sections, "/")).toBeNull();
      expect(getSectionContainingPath(sections, "/unknown")).toBeNull();
      expect(getSectionContainingPath(sections, "/dashboard")).toBeNull();
    });

    it("prüft subItems falls vorhanden", () => {
      const sectionsWithSub: SidebarSection[] = [
        {
          id: "test",
          label: "Test",
          items: [
            {
              href: "/test/a",
              label: "A",
              subItems: [{ href: "/test/a/sub1", label: "Sub1" }],
            },
          ],
        },
      ];
      expect(getSectionContainingPath(sectionsWithSub, "/test/a/sub1")).toBe("test");
    });

    it("gibt die spezifischste Sektion zurück bei überlappenden Routen (SBF-02)", () => {
      const hrSection: SidebarSection = {
        id: "hr",
        label: "HR",
        items: [
          { href: "/dashboard/hr", label: "Übersicht" },
          { href: "/dashboard/hr/hr-core-employees", label: "Mitarbeiter" },
        ],
      };
      expect(getSectionContainingPath([hrSection], "/dashboard/hr")).toBe("hr");
      expect(getSectionContainingPath([hrSection], "/dashboard/hr/hr-core-employees")).toBe("hr");
    });

    it("pathPrefix: Child-/Hub-Routen aktivieren passenden Sidebar-Unterpunkt (VT-03)", () => {
      const settingsSection: SidebarSection = {
        id: "settings",
        label: "Einstellungen",
        items: [
          { href: "/settings/app/locale", label: "Allgemein", pathPrefix: "/settings/app" },
          { href: "/company/overview", label: "Unternehmen", pathPrefix: "/company" },
        ],
      };
      expect(getSectionContainingPath([settingsSection], "/company/overview")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/company/profile")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/company/legal-entities")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/settings/app/currency")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/unknown")).toBeNull();
    });

    it("pathPrefix als Array: /company und /settings/company aktivieren Unternehmen (VT-03)", () => {
      const settingsSection: SidebarSection = {
        id: "settings",
        label: "Einstellungen",
        items: [
          { href: "/company/overview", label: "Unternehmen", pathPrefix: ["/company", "/settings/company"] },
        ],
      };
      expect(getSectionContainingPath([settingsSection], "/company/overview")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/company/profile")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/settings/company/profile")).toBe("settings");
      expect(getSectionContainingPath([settingsSection], "/settings/company/addresses")).toBe("settings");
    });

    it("VT-06b: CRM-Sektion – korrekter Active-State für Hub und Detail", () => {
      const crmSection: SidebarSection = {
        id: "crm",
        label: "Sales",
        items: [
          { href: "/dashboard/crm", label: "Dashboard", pathPrefix: "/dashboard/crm", exact: true },
          { href: "/dashboard/crm/pipeline", label: "Pipeline" },
          { href: "/dashboard/crm/leads", label: "Leads", pathPrefix: "/dashboard/crm/leads" },
        ],
      };
      expect(getSectionContainingPath([crmSection], "/dashboard/crm/leads/abc")).toBe("crm");
      expect(getActiveItemHrefInSection(crmSection, "/dashboard/crm")).toBe("/dashboard/crm");
      expect(getActiveItemHrefInSection(crmSection, "/dashboard/crm/pipeline")).toBe("/dashboard/crm/pipeline");
      expect(getActiveItemHrefInSection(crmSection, "/dashboard/crm/leads/abc")).toBe("/dashboard/crm/leads");
    });

    it("VT-06: exact, child, hub, detail, unknown route – korrekter Active-State", () => {
      const projectsSection: SidebarSection = {
        id: "projects",
        label: "Projekte",
        items: [
          { href: "/dashboard/projects", label: "Übersicht", pathPrefix: "/dashboard/projects" },
          { href: "/dashboard/projects/list", label: "Projektliste" },
        ],
      };
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/projects")).toBe("/dashboard/projects");
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/projects/list")).toBe("/dashboard/projects/list");
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/projects/123")).toBe("/dashboard/projects");
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/projects/123/plan")).toBe("/dashboard/projects");
      expect(getActiveItemHrefInSection(projectsSection, "/unknown")).toBeNull();
    });

    it("exact: Dashboard-Hub-Root matcht nur exakt und beansprucht keine Unterrouten", () => {
      const withDashboard: SidebarSection[] = [
        {
          id: "dashboard",
          label: "Dashboard",
          items: [{ href: "/dashboard", label: "Übersicht", exact: true }],
        },
        ...sections,
      ];
      expect(getSectionContainingPath(withDashboard, "/dashboard")).toBe("dashboard");
      expect(getSectionContainingPath(withDashboard, "/dashboard/projects")).toBe("projects");
      expect(getSectionContainingPath(withDashboard, "/dashboard/finance")).toBe("finance");
      expect(getActiveItemHrefInSection(withDashboard[0], "/dashboard/projects")).toBeNull();
      expect(getActiveItemHrefInSection(withDashboard[0], "/dashboard")).toBe("/dashboard");
    });

    it("VT-06: Finance Detail-Route behält Übersicht oder Unterpunkt je nach Spezifität", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          { href: "/dashboard/finance", label: "Übersicht", exact: true },
          { href: "/dashboard/finance/customers", label: "Kunden" },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance")).toBe("/dashboard/finance");
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/steering")).toBeNull();
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/customers")).toBe("/dashboard/finance/customers");
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/customers/123")).toBe("/dashboard/finance/customers");
    });

    it("Finanzkern-Routen aktivieren Finanzkern, nicht Übersicht oder Vertrieb", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          { href: "/dashboard/finance", label: "Übersicht", exact: true },
          {
            href: "/dashboard/finance/steering",
            label: "Finanzkern",
            pathPrefix: ["/dashboard/finance/steering"],
          },
          {
            href: "/dashboard/finance/sales",
            label: "Vertrieb",
            pathPrefix: ["/dashboard/finance/sales", "/dashboard/finance/offers"],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/steering")).toBe(
        "/dashboard/finance/steering",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/offers")).toBe(
        "/dashboard/finance/sales",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance")).toBe("/dashboard/finance");
    });

    it("Partner-Routen aktivieren eigene Sektion zwischen Projekte und Finanzen", () => {
      const partnersSection: SidebarSection = {
        id: "partners",
        label: "Partner",
        pathPrefix: [
          "/dashboard/finance/partners",
          "/dashboard/finance/customers",
          "/dashboard/finance/finance-core-vendors",
        ],
        items: [
          {
            href: "/dashboard/finance/customers",
            label: "Kunden",
            pathPrefix: "/dashboard/finance/customers",
          },
          {
            href: "/dashboard/finance/finance-core-vendors",
            label: "Lieferanten",
            pathPrefix: "/dashboard/finance/finance-core-vendors",
          },
        ],
      };
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          { href: "/dashboard/finance", label: "Übersicht", exact: true },
          { href: "/dashboard/finance/invoices", label: "Rechnungen" },
        ],
      };
      const allSections = [partnersSection, financeSection];

      expect(getSectionContainingPath(allSections, "/dashboard/finance/customers")).toBe("partners");
      expect(getSectionContainingPath(allSections, "/dashboard/finance/customers/123")).toBe("partners");
      expect(getSectionContainingPath(allSections, "/dashboard/finance/finance-core-vendors")).toBe("partners");
      expect(getSectionContainingPath(allSections, "/dashboard/finance/partners")).toBe("partners");
      expect(getSectionContainingPath(allSections, "/dashboard/finance/invoices")).toBe("finance");
      expect(getActiveItemHrefInSection(partnersSection, "/dashboard/finance/customers")).toBe(
        "/dashboard/finance/customers",
      );
      expect(getActiveItemHrefInSection(partnersSection, "/dashboard/finance/partners")).toBeNull();
    });

    it("Finanzkern-Unterpunkte aktivieren den jeweiligen verschachtelten subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/steering",
            label: "Steuerung & Planung",
            pathPrefix: ["/dashboard/finance/steering", "/dashboard/finance/expected-cash-flows"],
            subItems: [
              {
                href: "/dashboard/finance/steering",
                label: "Finanzkern",
                pathPrefix: ["/dashboard/finance/steering", "/dashboard/finance/expected-cash-flows"],
                subItems: [
                  { href: "/dashboard/finance/steering", label: "Finanz-Steuerung" },
                  { href: "/dashboard/finance/expected-cash-flows", label: "Expected Cash" },
                ],
              },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/expected-cash-flows")).toBe(
        "/dashboard/finance/expected-cash-flows",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/steering")).toBe(
        "/dashboard/finance/steering",
      );
    });

    it("Accordion: nur eine manuell geöffnete Untergruppe — expand ersetzt die vorherige", () => {
      // Verhalten wird in SidebarNav per Set([href]) umgesetzt; hier nur Active-State bei Wechsel.
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/sales",
            label: "Vertrieb",
            pathPrefix: ["/dashboard/finance/sales", "/dashboard/finance/finance-core-offers"],
            subItems: [{ href: "/dashboard/finance/finance-core-offers", label: "Angebote" }],
          },
          {
            href: "/dashboard/finance/plan-budget",
            label: "Plan / Budget",
            pathPrefix: ["/dashboard/finance/plan-budget"],
            subItems: [{ href: "/dashboard/finance/plan-budget", label: "Plan" }],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/plan-budget")).toBe(
        "/dashboard/finance/plan-budget",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-offers")).toBe(
        "/dashboard/finance/finance-core-offers",
      );
    });

    it("Finanzoperationen-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/receivables-reporting",
            label: "Finanzoperationen",
            pathPrefix: [
              "/dashboard/finance/receivables-reporting",
              "/dashboard/finance/open-items",
            ],
            subItems: [
              { href: "/dashboard/finance/receivables-reporting", label: "Debitoren" },
              { href: "/dashboard/finance/open-items", label: "Offene Posten" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/open-items")).toBe(
        "/dashboard/finance/open-items",
      );
    });

    it("Projektberichte-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const projectsSection: SidebarSection = {
        id: "projects",
        label: "Projekte",
        items: [
          {
            href: "/dashboard/projects/reports",
            label: "Projektberichte",
            pathPrefix: [
              "/dashboard/projects/reports",
              "/dashboard/projects/reports/status",
            ],
            subItems: [
              { href: "/dashboard/projects/reports/status", label: "Statusberichte" },
              { href: "/dashboard/projects/reports/milestones", label: "Meilensteine" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(projectsSection, "/dashboard/projects/reports/status")).toBe(
        "/dashboard/projects/reports/status",
      );
    });

    it("Kontrolle-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/control",
            label: "Kontrolle & Register",
            pathPrefix: ["/dashboard/finance/control", "/dashboard/finance/document-registry"],
            subItems: [
              { href: "/dashboard/finance/document-registry", label: "Dokumentregister" },
              { href: "/dashboard/finance/finance-core-audit", label: "Audit" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/document-registry")).toBe(
        "/dashboard/finance/document-registry",
      );
    });

    it("Belege-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/documents",
            label: "Belege & Dokumente",
            pathPrefix: [
              "/dashboard/finance/documents",
              "/dashboard/finance/finance-core-delivery-notes",
            ],
            subItems: [
              { href: "/dashboard/finance/finance-core-delivery-notes", label: "Lieferscheine" },
              { href: "/dashboard/finance/finance-core-receipts", label: "Quittungen" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-receipts")).toBe(
        "/dashboard/finance/finance-core-receipts",
      );
    });

    it("Vertrieb-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/sales",
            label: "Vertrieb",
            pathPrefix: ["/dashboard/finance/sales", "/dashboard/finance/finance-core-offers"],
            subItems: [
              { href: "/dashboard/finance/finance-core-offers", label: "Angebote" },
              { href: "/dashboard/finance/finance-core-invoices", label: "Rechnungen" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-offers")).toBe(
        "/dashboard/finance/finance-core-offers",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-offers/abc")).toBe(
        "/dashboard/finance/finance-core-offers",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-invoices")).toBe(
        "/dashboard/finance/finance-core-invoices",
      );
      expect(getSectionContainingPath([financeSection], "/dashboard/finance/finance-core-offers")).toBe("finance");
    });

    it("Plan/Budget-Unterpunkte aktivieren den jeweiligen subItem-Eintrag", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          {
            href: "/dashboard/finance/plan-budget",
            label: "Plan / Budget",
            pathPrefix: [
              "/dashboard/finance/plan-budget",
              "/dashboard/finance/budget-vs-actual",
              "/dashboard/finance/actual-families-comparison",
            ],
            subItems: [
              { href: "/dashboard/finance/plan-budget", label: "Plan / Budget" },
              { href: "/dashboard/finance/budget-vs-actual", label: "Budget vs. Ist" },
              { href: "/dashboard/finance/actual-families-comparison", label: "Ist-Familien" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/plan-budget")).toBe(
        "/dashboard/finance/plan-budget",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/budget-vs-actual")).toBe(
        "/dashboard/finance/budget-vs-actual",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/actual-families-comparison")).toBe(
        "/dashboard/finance/actual-families-comparison",
      );
      expect(getSectionContainingPath([financeSection], "/dashboard/finance/budget-vs-actual")).toBe("finance");
    });

    it("flacher Auftrag/Steuerung-Baum aktiviert das Blatt, nicht eine Gruppe", () => {
      const financeSection: SidebarSection = {
        id: "finance",
        label: "Finanzen",
        items: [
          { href: "/dashboard/finance/belegscan", label: "Belegscan", sidebarDialog: "receiptScan" },
          {
            href: "/dashboard/finance/finance-core-offers",
            label: "Angebote",
            groupLabel: "Auftrag",
          },
          {
            href: "/dashboard/finance/finance-core-invoices",
            label: "Rechnungen",
            groupLabel: "Auftrag",
            pathPrefix: [
              "/dashboard/finance/finance-core-invoices",
              "/dashboard/finance/invoices",
            ],
          },
          {
            href: "/dashboard/finance",
            label: "Übersicht",
            groupLabel: "Steuerung",
            exact: true,
          },
          {
            href: "/dashboard/finance/steering",
            label: "Umsatz → Gewinn",
            groupLabel: "Steuerung",
          },
        ],
      };
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/finance-core-offers")).toBe(
        "/dashboard/finance/finance-core-offers",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/steering")).toBe(
        "/dashboard/finance/steering",
      );
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance")).toBe("/dashboard/finance");
      expect(getActiveItemHrefInSection(financeSection, "/dashboard/finance/invoices/abc")).toBe(
        "/dashboard/finance/finance-core-invoices",
      );
    });

    it("aktiviert Einsatz-Blätter unter Planung und Self-Service, nicht die Gruppe", () => {
      const einsatzSection: SidebarSection = {
        id: "einsatz",
        label: "Einsatz",
        items: [
          {
            href: "/dashboard/planning/my",
            label: "Meine Planung",
            groupLabel: "Planung",
            pathPrefix: ["/dashboard/planning/my"],
          },
          {
            href: "/dashboard/planning/calendar",
            label: "Gesamtkalender",
            groupLabel: "Planung",
            pathPrefix: ["/dashboard/planning/calendar"],
          },
          {
            href: "/dashboard/manager",
            label: "Manager",
            groupLabel: "Self-Service",
            pathPrefix: "/dashboard/manager",
          },
          {
            href: "/dashboard/self-service",
            label: "Self-Service",
            groupLabel: "Self-Service",
            pathPrefix: "/dashboard/self-service",
          },
          {
            href: "/dashboard/self-service/timetracking",
            label: "Zeiterfassung",
            groupLabel: "Self-Service",
            pathPrefix: "/dashboard/self-service/timetracking",
          },
        ],
      };
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/planning/my")).toBe(
        "/dashboard/planning/my",
      );
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/planning/calendar")).toBe(
        "/dashboard/planning/calendar",
      );
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/manager")).toBe("/dashboard/manager");
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/self-service/timetracking")).toBe(
        "/dashboard/self-service/timetracking",
      );
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/self-service/leave")).toBe(
        "/dashboard/self-service",
      );
      expect(getActiveItemHrefInSection(einsatzSection, "/dashboard/self-service/assets")).toBe(
        "/dashboard/self-service",
      );
      expect(getSectionContainingPath([einsatzSection], "/dashboard/planning/calendar")).toBe("einsatz");
    });

    it("aktiviert Zugriffs-Unterpunkte statt der Benutzerliste", () => {
      const settingsSection: SidebarSection = {
        id: "settings",
        label: "Einstellungen",
        items: [
          {
            href: "/settings/access",
            label: "Zugriffsverwaltung",
            pathPrefix: [
              "/settings/access",
              "/settings/access/roles",
              "/settings/access/task-assignment",
            ],
            subItems: [
              { href: "/settings/access/roles", label: "Rollen verwalten" },
              { href: "/settings/access/task-assignment", label: "Aufgaben-Zuweisung" },
            ],
          },
        ],
      };
      expect(getActiveItemHrefInSection(settingsSection, "/settings/access")).toBe(
        "/settings/access",
      );
      expect(getActiveItemHrefInSection(settingsSection, "/settings/access/roles")).toBe(
        "/settings/access/roles",
      );
      expect(getActiveItemHrefInSection(settingsSection, "/settings/access/task-assignment")).toBe(
        "/settings/access/task-assignment",
      );
    });

    it("aktiviert Automationen-Blätter getrennt (Workflows, Läufe, Expertenmodus)", () => {
      const automationsSection: SidebarSection = {
        id: "automations",
        label: "Automationen",
        items: [
          {
            href: "/settings/integrations/automations",
            label: "Workflows",
            exact: true,
          },
          {
            href: "/settings/integrations/automations/runs",
            label: "Läufe",
            pathPrefix: "/settings/integrations/automations/runs",
          },
          {
            href: "/settings/integrations/automations/expert",
            label: "Expertenmodus",
            pathPrefix: "/settings/integrations/automations/expert",
          },
        ],
      };
      expect(getActiveItemHrefInSection(automationsSection, "/settings/integrations/automations")).toBe(
        "/settings/integrations/automations",
      );
      expect(
        getActiveItemHrefInSection(automationsSection, "/settings/integrations/automations/runs"),
      ).toBe("/settings/integrations/automations/runs");
      expect(
        getActiveItemHrefInSection(automationsSection, "/settings/integrations/automations/expert"),
      ).toBe("/settings/integrations/automations/expert");
      expect(getSectionContainingPath([automationsSection], "/settings/integrations/automations/runs")).toBe(
        "automations",
      );
    });
  });
});

describe("flattenHubSubItemsToGroupLeaves", () => {
  it("wandelt Hub-subItems in flache Blätter mit groupLabel um und verwirft den Hub-href", () => {
    const leaves = flattenHubSubItemsToGroupLeaves({
      href: "/dashboard/projects/reports",
      label: "Projektberichte",
      pathPrefix: ["/dashboard/projects/reports"],
      subItems: [
        { href: "/dashboard/projects/reports/status", label: "Statusberichte" },
        { href: "/dashboard/projects/reports/milestones", label: "Meilensteine" },
      ],
    });
    expect(leaves.map((item) => item.href)).toEqual([
      "/dashboard/projects/reports/status",
      "/dashboard/projects/reports/milestones",
    ]);
    expect(leaves.every((item) => item.groupLabel === "Projektberichte")).toBe(true);
    expect(leaves.every((item) => item.subItems === undefined)).toBe(true);
    expect(leaves.some((item) => item.href === "/dashboard/projects/reports")).toBe(false);
  });

  it("lässt Einträge ohne subItems unverändert", () => {
    const item = { href: "/dashboard", label: "Übersicht", exact: true as const };
    expect(flattenHubSubItemsToGroupLeaves(item)).toEqual([item]);
  });

  it("flacht Payroll wie Projektberichte ab, ohne Hub-Öffner", () => {
    const payroll = flattenHubSubItemsToGroupLeaves({
      href: "/dashboard/hr/payroll",
      label: "Payroll",
      subItems: [
        { href: "/dashboard/hr/payroll/periods", label: "Perioden" },
        { href: "/dashboard/hr/payroll/export", label: "Export" },
      ],
    });
    expect(payroll.every((item) => item.groupLabel === "Payroll" && !item.subItems)).toBe(true);
    expect(payroll.some((item) => item.href === "/dashboard/hr/payroll")).toBe(false);
  });
});

describe("settings sidebar clusters", () => {
  it("führt Einstellungen als einzelnes L2 unter Unternehmen nach Automationen (Company-Overview), nicht als L1-Settings-Cluster", () => {
    const builderSrc = readFileSync(
      new URL("../../../lib/nav/build-arni-sidebar-sections.tsx", import.meta.url),
      "utf8",
    );
    expect(builderSrc).toContain("Routes.company.overview");
    expect(builderSrc).toContain('t("nav.arni.einstellungen")');
    expect(builderSrc).not.toContain('t("nav.arni.admin")');
    expect(builderSrc).not.toContain("SETTINGS_NAV_APP_ORDER.map");
    expect(builderSrc).not.toContain("SETTINGS_NAV_COMPANY_ORDER.map");
    expect(builderSrc).not.toContain("SETTINGS_NAV_SEQUENCES_ORDER.map");
  });

  it("hält Allgemein auf Design aktiv, Mail-Signatur nicht", () => {
    const settingsSection: SidebarSection = {
      id: "settings",
      label: "Einstellungen",
      items: [
        {
          href: "/settings/app/locale",
          label: "Allgemein",
          pathPrefix: [
            "/settings/app/locale",
            "/settings/app/design",
            "/settings/app/notifications",
            "/settings/app/security",
          ],
        },
      ],
    };
    expect(getActiveItemHrefInSection(settingsSection, "/settings/app/design")).toBe(
      "/settings/app/locale",
    );
    expect(getActiveItemHrefInSection(settingsSection, "/settings/app/security")).toBe(
      "/settings/app/locale",
    );
    expect(getActiveItemHrefInSection(settingsSection, "/settings/app/mail-signature")).toBeNull();
  });
});

describe("personnel sidebar leftover payroll neighbors", () => {
  it("does not list HR-Dokumente, Berichte, or Audit-Log as sidebar items", () => {
    const builderSrc = readFileSync(
      new URL("../../../lib/nav/build-arni-sidebar-sections.tsx", import.meta.url),
      "utf8",
    );
    expect(builderSrc).not.toContain("Routes.hr.documents");
    expect(builderSrc).not.toContain('t("nav.hrDocuments")');
    expect(builderSrc).not.toContain("Routes.hr.reports");
    expect(builderSrc).not.toContain("Routes.hr.audit");
  });
});

describe("employee-gated time tracking nav", () => {
  it("filtert Zeiterfassung in der Sidebar über das Mitarbeiterprofil", () => {
    const layoutSrc = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
    expect(layoutSrc).toContain("filterSidebarForEmployeeProfile");
    expect(layoutSrc).toContain("buildArniSidebarSections");
  });
});

describe("sidebarItemStartsAfterGroup", () => {
  it("erkennt das erste Blatt nach einer groupLabel-Gruppe", () => {
    const items = [
      { href: "/dashboard/hr" },
      { href: "/dashboard/hr/employees" },
      { href: "/dashboard/hr/payroll/periods", groupLabel: "Payroll" },
      { href: "/dashboard/hr/payroll/export", groupLabel: "Payroll" },
      { href: "/dashboard/hr/hr-core-employees" },
    ];
    expect(sidebarItemStartsAfterGroup(items, 4)).toBe(true);
    expect(sidebarItemStartsAfterGroup(items, 3)).toBe(false);
    expect(sidebarItemStartsAfterGroup(items, 2)).toBe(false);

    const chunks = chunkSidebarItemsByGroupLabel(items);
    expect(chunks.map((chunk) => chunk.kind)).toEqual(["loose", "group", "loose"]);
    expect(chunks[1]).toMatchObject({ kind: "group", label: "Payroll" });
  });
});

describe("sidebarGroupLabelBreaks", () => {
  it("liefert Gruppenwechsel ohne Belegscan und ohne href der Überschrift", () => {
    const items = [
      { href: "/dashboard/finance/belegscan" },
      { href: "/dashboard/finance/finance-core-offers", groupLabel: "Auftrag" },
      { href: "/dashboard/finance/finance-core-orders", groupLabel: "Auftrag" },
      { href: "/dashboard/finance", groupLabel: "Steuerung" },
      { href: "/dashboard/finance/steering", groupLabel: "Steuerung" },
    ];
    expect(sidebarGroupLabelBreaks(items)).toEqual([
      { index: 1, label: "Auftrag" },
      { index: 3, label: "Steuerung" },
    ]);
  });
});

describe("compact sidebar highlight", () => {
  it("zeigt subItems auch in compact (eingerückt) und hebt das Eltern-Item", () => {
    const item = {
      href: "/settings",
      label: "Einstellungen",
      subItems: [
        { href: "/settings/app/locale", label: "Allgemein" },
        { href: "/company/legal", label: "Rechtliches" },
      ],
    };
    const section: SidebarSection = { id: "s", label: "S", items: [item] };
    expect(itemHasVisibleSubItems(item, false)).toBe(true);
    expect(itemHasVisibleSubItems(item, true)).toBe(true);
    expect(compactHighlightHref(section, "/company/legal", getActiveItemHrefInSection)).toBe(
      "/settings",
    );
  });
});


describe("arni sidebar smoke", () => {
  it("buildArniSidebarSections liefert Dashboard plus drei Accordion-L1-Section-IDs", () => {
    const sections = buildArniSidebarSections({ t: (k) => k });
    expect(sections).toHaveLength(4);
    expect(sections.map((s) => s.id)).toEqual([...ARNI_L1_IDS]);
  });
});

describe("sales sidebar section (V2)", () => {
  it("legt Vertrieb und Finanzen als L2 unter Unternehmen (Arni Dashboard + 3 Accordion-L1)", () => {
    const builderSrc = readFileSync(
      new URL("../../../lib/nav/build-arni-sidebar-sections.tsx", import.meta.url),
      "utf8",
    );
    const layoutSrc = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
    expect(layoutSrc).toContain("buildArniSidebarSections");
    expect(builderSrc).toContain('case "vertrieb"');
    expect(builderSrc).toContain('case "finanzen"');
    expect(builderSrc).toContain("Routes.finance.sales");
    expect(builderSrc).toContain("Routes.finance.root");
    const vertriebIdx = builderSrc.indexOf('case "vertrieb"');
    const finanzenIdx = builderSrc.indexOf('case "finanzen"');
    expect(vertriebIdx).toBeGreaterThan(-1);
    expect(finanzenIdx).toBeGreaterThan(vertriebIdx);
  });

  it("Aktiv-State: Angebote gehören zu Vertrieb, Steuerung zu Finanzen", () => {
    const salesSection: SidebarSection = {
      id: "sales",
      label: "Vertrieb",
      items: [
        {
          href: "/dashboard/finance/finance-core-offers",
          label: "Angebote",
          pathPrefix: "/dashboard/finance/finance-core-offers",
        },
        {
          href: "/dashboard/finance/finance-core-invoices",
          label: "Rechnungen",
          pathPrefix: [
            "/dashboard/finance/finance-core-invoices",
            "/dashboard/finance/invoices",
          ],
        },
      ],
    };
    const financeSection: SidebarSection = {
      id: "finance",
      label: "Finanzen",
      items: [
        { href: "/dashboard/finance", label: "Übersicht", exact: true },
        { href: "/dashboard/finance/steering", label: "Umsatz → Gewinn" },
      ],
    };
    const sections = [salesSection, financeSection];
    expect(getSectionContainingPath(sections, "/dashboard/finance/finance-core-offers")).toBe("sales");
    expect(getSectionContainingPath(sections, "/dashboard/finance/invoices/abc")).toBe("sales");
    expect(getSectionContainingPath(sections, "/dashboard/finance/steering")).toBe("finance");
    expect(getSectionContainingPath(sections, "/dashboard/finance")).toBe("finance");
  });

  it("Arni: Leadprozess und Belege liegen unter L1 unternehmen (Vertrieb)", () => {
    const arniSections = buildArniSidebarSections({
      t: (k) => k,
      canSeeCrm: true,
      canFinance: true,
    });
    expect(arniSections.map((s) => s.id)).toEqual([
      "dashboard",
      "meine-arbeit",
      "projekte",
      "unternehmen",
    ]);
    const unternehmen = arniSections.find((s) => s.id === "unternehmen")!;
    expect(getSectionContainingPath(arniSections, "/dashboard")).toBe("dashboard");
    expect(getSectionContainingPath(arniSections, "/dashboard/tasks")).toBe("meine-arbeit");
    expect(getSectionContainingPath(arniSections, "/dashboard/crm/pipeline")).toBe("unternehmen");
    expect(getSectionContainingPath(arniSections, "/dashboard/finance/sales")).toBe("unternehmen");
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/crm/leads/abc")).toBe(
      "/dashboard/finance/sales",
    );
  });

  it("Arni: ctx=unternehmen bevorzugt L1 unternehmen bei geteilten Pfaden", () => {
    const arniSections: SidebarSection[] = [
      {
        id: "dashboard",
        label: "Dashboard",
        items: [{ href: "/dashboard", label: "Dashboard", exact: true }],
      },
      {
        id: "meine-arbeit",
        label: "Meine Arbeit",
        items: [
          { href: "/dashboard/tasks", label: "Aufgaben", pathPrefix: "/dashboard/tasks" },
        ],
      },
      mockSection("projekte", ["/dashboard/projects"]),
      {
        id: "unternehmen",
        label: "Unternehmen",
        baseHref: "/dashboard/org/chart?ctx=unternehmen",
        items: [
          {
            href: "/dashboard/org/chart?ctx=unternehmen",
            label: "Organigram",
            pathPrefix: "/dashboard/org/chart",
          },
          {
            href: "/dashboard/tasks?ctx=unternehmen",
            label: "Aufgaben",
            pathPrefix: "/dashboard/tasks",
          },
          { href: "/company/overview", label: "Admin", pathPrefix: ["/company", "/settings"] },
        ],
      },
    ];

    expect(getSectionContainingPath(arniSections, "/dashboard")).toBe("dashboard");
    expect(getSectionContainingPath(arniSections, "/dashboard/tasks")).toBe("meine-arbeit");
    expect(
      getSectionContainingPath(arniSections, "/dashboard/tasks", "ctx=unternehmen"),
    ).toBe("unternehmen");
    expect(getSectionContainingPath(arniSections, "/company/overview")).toBe("unternehmen");

    expect(getActiveItemHrefInSection(arniSections[0]!, "/dashboard")).toBe("/dashboard");
    expect(getActiveItemHrefInSection(arniSections[1]!, "/dashboard", "ctx=unternehmen")).toBeNull();
    expect(
      getActiveItemHrefInSection(arniSections[3]!, "/dashboard/tasks", "ctx=unternehmen"),
    ).toBe("/dashboard/tasks?ctx=unternehmen");
    expect(getActiveItemHrefInSection(arniSections[3]!, "/company/overview")).toBe(
      "/company/overview",
    );
  });

  it("Arni Unternehmen: Partner-Routen aktivieren Partner, nicht Finanzen", () => {
    const sections = buildArniSidebarSections({
      t: (k) => k,
      canFinance: true,
      canSeeCrm: true,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/partners")).toBe(
      "/dashboard/finance/partners",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/customers")).toBe(
      "/dashboard/finance/partners",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/sales")).toBe(
      "/dashboard/finance/sales",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance")).toBe(
      "/dashboard/finance",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/steering")).toBe(
      "/dashboard/finance",
    );
  });

  it("Arni Unternehmen: Vertrieb-Routen aktivieren Vertrieb, nicht Finanzen", () => {
    const sections = buildArniSidebarSections({
      t: (k) => k,
      canFinance: true,
    });
    const unternehmen = sections.find((s) => s.id === "unternehmen")!;
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/sales")).toBe(
      "/dashboard/finance/sales",
    );
    expect(
      getActiveItemHrefInSection(unternehmen, "/dashboard/finance/finance-core-offers"),
    ).toBe("/dashboard/finance/sales");
    expect(
      getActiveItemHrefInSection(unternehmen, "/dashboard/finance/finance-core-orders"),
    ).toBe("/dashboard/finance/sales");
    expect(
      getActiveItemHrefInSection(unternehmen, "/dashboard/finance/finance-core-invoices"),
    ).toBe("/dashboard/finance/sales");
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/invoices")).toBe(
      "/dashboard/finance/sales",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance/open-items")).toBe(
      "/dashboard/finance/sales",
    );
    expect(getActiveItemHrefInSection(unternehmen, "/dashboard/finance")).toBe(
      "/dashboard/finance",
    );
  });
});

describe("always-visible sidebar subItems", () => {
  const access = {
    href: "/settings/access",
    label: "Zugriffsverwaltung",
    alwaysShowSubItems: true,
    subItems: [
      { href: "/settings/access/roles", label: "Rollen verwalten" },
      { href: "/settings/access/task-assignment", label: "Aufgaben-Zuweisung" },
    ],
  };
  const collapsible = {
    href: "/hub",
    label: "Hub",
    subItems: [{ href: "/hub/a", label: "A" }],
  };

  it("zeigt Zugriffs-Unterpunkte auch ohne Expand-State", () => {
    expect(sidebarTopSubItemsExpanded(access, null)).toBe(true);
    expect(sidebarParentClickExpandsOnly(access, false)).toBe(false);
  });

  it("lässt einklappbare Hubs beim ersten Klick nur aufklappen", () => {
    expect(sidebarTopSubItemsExpanded(collapsible, null)).toBe(false);
    expect(sidebarParentClickExpandsOnly(collapsible, false)).toBe(true);
    expect(sidebarParentClickExpandsOnly(collapsible, true)).toBe(false);
    expect(sidebarTopSubItemsExpanded(collapsible, "/hub")).toBe(true);
  });
});

