/**
 * Atlas Capability-Katalog — eine Quelle der Wahrheit für Finden/Erklären.
 * Abgeleitet aus Sidebar-Routen, Hub-Orders und Hidden-Nav.
 */

import {
  FINANCE_NAV_AUFTRAG_ORDER,
  FINANCE_NAV_STEUERUNG_ORDER,
} from "@/lib/finance/finance-core-nav";
import { HR_PAYROLL_NAV_ORDER } from "@/lib/hr/hr-payroll-nav";
import { INVENTORY_NAV_ORDER } from "@/lib/inventory/inventory-nav";
import {
  HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS,
  HIDE_CRM_CUSTOMERS_NAV,
  HIDE_PROJECT_COMPLIANCE_NAV,
  HIDE_PROJECT_PORTFOLIO_NAV,
  HIDE_SETTINGS_PLUS_NAV,
} from "@/lib/nav/hidden-sidebar-items";
import { PROJECT_REPORTS_NAV_TAB_ORDER } from "@/lib/projects/projects-reports-nav";
import { Routes } from "@/lib/routes";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";
export type AtlasNavCatalogView = {
  label: string;
  path: string;
  keywords: string[];
  hint: string;
};

export type AtlasCapabilityVerb = "navigate" | "explain" | "research" | "act";

export type AtlasSidebarSectionId =
  | "overview"
  | "alltag"
  | "crm"
  | "projects"
  | "partners"
  | "finance"
  | "inventory"
  | "hr"
  | "einsatz"
  | "documentsPlatform"
  | "settings";

export type AtlasCapability = {
  id: string;
  label: string;
  path: string;
  keywords: string[];
  hint: string;
  steps: string[];
  sidebarSectionId: AtlasSidebarSectionId;
  permissionKeys: string[];
  domain?: AtlasDomain;
  verbs: AtlasCapabilityVerb[];
  hidden?: boolean;
};

function cap(
  partial: Omit<AtlasCapability, "verbs"> & { verbs?: AtlasCapabilityVerb[] },
): AtlasCapability {
  return {
    verbs: partial.verbs ?? ["navigate", "explain"],
    ...partial,
  };
}

const SETTINGS_ONLY: AtlasCapabilityVerb[] = ["navigate", "explain"];

export const ATLAS_CAPABILITIES: AtlasCapability[] = [
  cap({
    id: "overview",
    label: "Übersicht",
    path: Routes.dashboard,
    keywords: ["dashboard", "start", "übersicht", "uebersicht", "home"],
    hint: "Startseite mit Kennzahlen und Widgets.",
    steps: ["Öffnen Sie Übersicht in der Seitenleiste.", "Widgets per Drag anordnen.", "Klicken Sie eine Kachel für das Modul."],
    sidebarSectionId: "overview",
    permissionKeys: [],
  }),
  cap({
    id: "mail",
    label: "Mail",
    path: Routes.mail.root,
    keywords: ["mail", "posteingang", "e-mail lesen", "nachrichten", "postfach"],
    hint: "Internes E-Mail-Modul.",
    steps: ["Öffnen Sie Mail unter Alltag.", "Wählen Sie das Konto links.", "Eine Nachricht öffnen oder neue Mail schreiben."],
    sidebarSectionId: "alltag",
    permissionKeys: [],
    domain: "mail",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "mail-calendar",
    label: "Kalender",
    path: Routes.mail.calendar,
    keywords: ["kalender", "termin", "termine", "calendar"],
    hint: "Termine aus dem Mail-Kalender.",
    steps: ["Öffnen Sie Kalender unter Alltag.", "Blättern Sie zur gewünschten Woche.", "Klicken Sie einen Slot, um einen Termin anzulegen."],
    sidebarSectionId: "alltag",
    permissionKeys: [],
    domain: "calendar",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "internal-announcements",
    label: "Globale Benachrichtigungen",
    path: Routes.hr.notifications,
    keywords: ["rundschreiben", "interne nachricht", "globale benachrichtigung", "ankündigung"],
    hint: "Rundschreiben an Kollegen. Sie erscheinen in der Glocke.",
    steps: [
      "Klicken Sie Globale Benachrichtigungen unter Alltag — es öffnet sich ein Dialog.",
      "Betreff und Empfänger wählen.",
      "Senden — die Kollegen sehen es in der Glocke.",
    ],
    sidebarSectionId: "alltag",
    permissionKeys: ["notifications.write"],
    verbs: ["navigate", "explain", "act"],
  }),
  cap({
    id: "tasks",
    label: "Aufgaben",
    path: Routes.tasks.root,
    keywords: ["aufgabe", "aufgaben", "task", "todo"],
    hint: "Aufgaben und To-dos im System.",
    steps: ["Öffnen Sie Aufgaben unter Alltag.", "Mit Plus eine Aufgabe anlegen.", "Fälligkeit und Zuweisung setzen, dann speichern."],
    sidebarSectionId: "alltag",
    permissionKeys: [],
    domain: "tasks",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "notes",
    label: "Notizbuch",
    path: Routes.notes.root,
    keywords: ["notiz", "notizen", "notizbuch", "note", "notes", "wissen"],
    hint: "Persönliche Notizen und geteiltes Firmenwissen.",
    steps: ["Öffnen Sie Notizen unter Alltag.", "Ordner links wählen oder neu anlegen.", "Eine Notiz schreiben und optional einer Entität zuordnen."],
    sidebarSectionId: "alltag",
    permissionKeys: ["notes.read"],
    domain: "notes",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "files",
    label: "Dateiablage",
    path: Routes.files.root,
    keywords: [
      "datei",
      "dateien",
      "dateiablage",
      "datei hochladen",
      "ordner",
      "laufwerk",
      "freigabe",
      "geteilt",
      "meine freigaben",
    ],
    hint: "Persönliche und unternehmensweite Dateiablage.",
    steps: ["Öffnen Sie Dateiablage unter Alltag.", "Bereich (Unternehmen, Persönlich, Freigaben) wählen.", "Datei ablegen oder eine Freigabe prüfen."],
    sidebarSectionId: "alltag",
    permissionKeys: ["files.read"],
    domain: "files",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "office",
    label: "Text & Tabellen",
    path: Routes.office.root,
    keywords: ["office", "word", "excel", "powerpoint", "ppt", "text und tabellen", "text & tabellen"],
    hint: "Word, Excel, PowerPoint und PDF erstellen und bearbeiten.",
    steps: ["Öffnen Sie Text & Tabellen unter Alltag.", "Dokumenttyp wählen.", "Im Editor speichern — Datei landet in der Ablage."],
    sidebarSectionId: "alltag",
    permissionKeys: [],
  }),
  cap({
    id: "timetracking",
    label: "Zeiterfassung",
    path: Routes.selfService.timetracking,
    keywords: ["zeiterfassung", "stempeluhr", "timetracking", "arbeitszeit", "stempeln"],
    hint: "Stempeluhr und Arbeitszeiten aus dem Self-Service.",
    steps: ["Öffnen Sie Zeiterfassung unter Alltag.", "Kommen/Gehen stempeln.", "Einträge bei Bedarf korrigieren."],
    sidebarSectionId: "alltag",
    permissionKeys: [],
  }),
  cap({
    id: "crm-dashboard",
    label: "CRM — Übersicht",
    path: Routes.crm.dashboard,
    keywords: ["crm", "crm übersicht", "vertriebscockpit"],
    hint: "CRM-Kennzahlen und Pipeline-Überblick.",
    steps: ["Öffnen Sie CRM in der Seitenleiste.", "Pipeline und offene Leads prüfen.", "Über die Unterpunkte Leads oder Opportunities öffnen."],
    sidebarSectionId: "crm",
    permissionKeys: [],
    domain: "crm",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "crm-pipeline",
    label: "CRM — Pipeline",
    path: Routes.crm.pipeline,
    keywords: ["pipeline", "verkaufspipeline", "funnel"],
    hint: "Verkaufschancen nach Stufe.",
    steps: ["Öffnen Sie Pipeline unter CRM.", "Karten zwischen Stufen ziehen.", "Eine Karte öffnen, um die Opportunity zu bearbeiten."],
    sidebarSectionId: "crm",
    permissionKeys: [],
    domain: "crm",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "crm-leads",
    label: "CRM — Leads",
    path: Routes.crm.leads,
    keywords: ["lead", "leads", "anfrage", "interessent"],
    hint: "Neue Interessenten erfassen und qualifizieren.",
    steps: ["Öffnen Sie Leads unter CRM.", "Plus klicken und Firma/Kontakt eintragen.", "Qualifizieren und bei Bedarf in eine Opportunity wandeln."],
    sidebarSectionId: "crm",
    permissionKeys: [],
    domain: "crm",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "crm-opportunities",
    label: "CRM — Opportunities",
    path: Routes.crm.opportunities,
    keywords: ["opportunity", "opportunities", "verkaufschance", "chance"],
    hint: "Verkaufschancen mit Stufe und Wert.",
    steps: ["Öffnen Sie Opportunities unter CRM.", "Eine Chance öffnen oder neu anlegen.", "Stufe, Wert und nächsten Schritt pflegen."],
    sidebarSectionId: "crm",
    permissionKeys: [],
    domain: "crm",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "crm-customers",
    label: "Kunden",
    path: Routes.finance.customers,
    keywords: ["kundenakte", "kunden", "crm"],
    hint: "Kundenstammdaten unter Partner → Kunden. Der Leadprozess liegt in Vertrieb (Pipeline).",
    steps: ["Öffnen Sie Partner → Kunden.", "Leads werden in Vertrieb → Pipeline zum Kunden umgewandelt."],
    sidebarSectionId: "crm",
    permissionKeys: [],
    hidden: HIDE_CRM_CUSTOMERS_NAV,
  }),
  cap({
    id: "projects-overview",
    label: "Projekte — Übersicht",
    path: Routes.projects.root,
    keywords: ["projekt", "projekte", "baustelle"],
    hint: "Projektübersicht und laufende Vorhaben.",
    steps: ["Öffnen Sie Projekte in der Seitenleiste.", "Ein Projekt anklicken.", "Plan, Arbeit und Meilensteine im Projekt pflegen."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    domain: "projects",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "projects-list",
    label: "Projektliste",
    path: Routes.projects.list,
    keywords: ["projektliste", "alle projekte"],
    hint: "Vollständige Projektliste.",
    steps: ["Öffnen Sie Projektliste unter Projekte.", "Filtern nach Status oder Kunde.", "Ein Projekt öffnen oder neu anlegen."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    domain: "projects",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "org-chart",
    label: "Organigramm",
    path: Routes.org.chart,
    keywords: ["organigramm", "org chart", "organisation"],
    hint: "Organisationsstruktur zum Projektbezug.",
    steps: ["Öffnen Sie Organigramm unter Projekte.", "Knoten aufklappen.", "Eine Person oder Einheit auswählen."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
  }),
  cap({
    id: "site-logs",
    label: "Bautagebuch",
    path: Routes.projects.siteLogs,
    keywords: ["bautagebuch", "baustellenbericht", "site log"],
    hint: "Bautagebücher und Baustellenberichte.",
    steps: ["Öffnen Sie Bautagebuch unter Projekte.", "Projekt und Tag wählen.", "Eintrag schreiben und speichern."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    domain: "projects",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "project-members",
    label: "Projektmitglieder",
    path: Routes.projects.members,
    keywords: ["projektmitglieder", "projekt team"],
    hint: "Mitglieder und Rollen in Projekten.",
    steps: ["Öffnen Sie Projektmitglieder unter Projekte.", "Projekt wählen.", "Personen zuweisen oder entfernen."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
  }),
  cap({
    id: "project-reports-status",
    label: "Projektberichte — Status",
    path: Routes.projects.reportsStatus,
    keywords: ["projektstatus", "projektbericht"],
    hint: "Statusbericht über das Projektportfolio.",
    steps: ["Öffnen Sie Berichte unter Projekte.", "Status wählen.", "Filter setzen und den Bericht lesen."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
  }),
  cap({
    id: "project-reports-milestones",
    label: "Projektberichte — Meilensteine",
    path: Routes.projects.reportsMilestones,
    keywords: ["meilensteinbericht"],
    hint: "Meilensteinstand über Projekte.",
    steps: ["Öffnen Sie Berichte → Meilensteine.", "Überfällige Einträge prüfen.", "Ins Projekt springen und den Meilenstein abhaken."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    domain: "projects",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "project-reports-kpi",
    label: "Projektberichte — KPI-Cockpit",
    path: Routes.projects.reportsKpi,
    keywords: ["kpi cockpit", "projekt kpi"],
    hint: "Bericht noch nicht produktreif.",
    steps: ["Der Bericht ist in der Sidebar ausgeblendet.", "Nutzen Sie Status und Meilensteine."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    hidden: HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS.has(Routes.projects.reportsKpi),
  }),
  cap({
    id: "project-reports-heatmaps",
    label: "Projektberichte — Heatmaps",
    path: Routes.projects.reportsHeatmaps,
    keywords: ["heatmap", "heatmaps"],
    hint: "Bericht noch nicht produktreif.",
    steps: ["Der Bericht ist in der Sidebar ausgeblendet."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    hidden: HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS.has(Routes.projects.reportsHeatmaps),
  }),
  cap({
    id: "project-reports-snapshots",
    label: "Projektberichte — Snapshots",
    path: Routes.projects.reportsSnapshots,
    keywords: ["snapshot", "snapshots"],
    hint: "Bericht noch nicht produktreif.",
    steps: ["Der Bericht ist in der Sidebar ausgeblendet."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    hidden: HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS.has(Routes.projects.reportsSnapshots),
  }),
  cap({
    id: "project-portfolio",
    label: "Portfolio & Governance",
    path: Routes.projects.portfolio,
    keywords: ["portfolio", "governance"],
    hint: "Modul später wieder aufgreifen.",
    steps: ["In der Sidebar ausgeblendet."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    hidden: HIDE_PROJECT_PORTFOLIO_NAV,
  }),
  cap({
    id: "project-compliance",
    label: "Compliance (Reise & Workforce)",
    path: Routes.projects.compliance,
    keywords: ["compliance", "visa", "a1"],
    hint: "Modul später wieder aufgreifen.",
    steps: ["In der Sidebar ausgeblendet."],
    sidebarSectionId: "projects",
    permissionKeys: ["projects.manage"],
    hidden: HIDE_PROJECT_COMPLIANCE_NAV,
  }),
  cap({
    id: "partners",
    label: "Partner — Übersicht",
    path: Routes.finance.partners,
    keywords: ["partner", "partnerübersicht"],
    hint: "Kunden, Lieferanten und Kontakte.",
    steps: ["Öffnen Sie Partner in der Seitenleiste.", "Kunden, Lieferanten oder Kontaktbuch wählen.", "Einen Datensatz öffnen oder anlegen."],
    sidebarSectionId: "partners",
    permissionKeys: ["finance.manage"],
  }),
  cap({
    id: "customers",
    label: "Kunden",
    path: Routes.finance.customers,
    keywords: ["kunde", "kunden", "debitor", "kundenstamm"],
    hint: "Kundenstammdaten.",
    steps: ["Öffnen Sie Partner → Kunden.", "Suchen oder neu anlegen.", "Kontakte und Zahlungsdaten pflegen."],
    sidebarSectionId: "partners",
    permissionKeys: ["finance.manage"],
  }),
  cap({
    id: "vendors",
    label: "Lieferanten",
    path: Routes.finance.vendors,
    keywords: ["lieferant", "lieferanten", "kreditor"],
    hint: "Lieferantenstammdaten.",
    steps: ["Öffnen Sie Partner → Lieferanten.", "Lieferant suchen oder anlegen.", "Rechnungsadresse und Bank prüfen."],
    sidebarSectionId: "partners",
    permissionKeys: ["finance.manage"],
    domain: "procurement",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "contacts",
    label: "Kontaktbuch",
    path: Routes.finance.contacts,
    keywords: ["kontaktbuch", "adressbuch", "kontakte extern", "telefonbuch"],
    hint: "Kunden-, Lieferanten- und freie Kontakte.",
    steps: ["Öffnen Sie Partner → Kontaktbuch.", "Nach Name suchen.", "Telefon und E-Mail im Datensatz pflegen."],
    sidebarSectionId: "partners",
    permissionKeys: ["finance.manage"],
  }),
  cap({
    id: "receipt-scan",
    label: "Belegscan",
    path: Routes.finance.receiptScan,
    keywords: ["belegscan", "beleg scannen", "ocr", "beleg hochladen", "dokument zusammenfassen", "pdf zusammenfassen"],
    hint: "Belege scannen und Felder prüfen.",
    steps: ["Öffnen Sie Belegscan unter Finanzen.", "Foto oder PDF ablegen.", "Erkannte Felder prüfen und den Beleg übernehmen."],
    sidebarSectionId: "finance",
    permissionKeys: ["finance.manage"],
    domain: "receipt_scan",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  ...FINANCE_NAV_AUFTRAG_ORDER.map((path) => financeAuftragCap(path)),
  ...FINANCE_NAV_STEUERUNG_ORDER.map((path) => financeSteuerungCap(path)),
  cap({
    id: "inventory",
    label: "Lager & Bestand",
    path: Routes.inventory.root,
    keywords: ["lager", "inventory", "ware"],
    hint: "Lagerübersicht, Bestände und Bewegungen.",
    steps: ["Öffnen Sie Lager in der Seitenleiste.", "Bestand oder Artikel wählen.", "Eine Bewegung nur nach Prüfung buchen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "inventory-articles",
    label: "Lager — Artikel",
    path: Routes.inventory.articles,
    keywords: ["artikel", "artikelstamm", "lagerartikel"],
    hint: "Artikelstammdaten.",
    steps: ["Öffnen Sie Lager → Artikel.", "Artikel suchen oder anlegen.", "Einheiten und Lagerorte pflegen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "inventory-assets",
    label: "Lager — Anlagen",
    path: Routes.inventory.assets,
    keywords: ["anlagen", "inventar"],
    hint: "Anlagen und Inventar.",
    steps: ["Öffnen Sie Lager → Anlagen.", "Anlage wählen.", "Standort und Zuordnung prüfen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "inventory-stock",
    label: "Lager — Bestand",
    path: Routes.inventory.stock,
    keywords: ["lagerbestand", "bestandsliste"],
    hint: "Aktuelle Bestände.",
    steps: ["Öffnen Sie Lager → Bestand.", "Nach Artikel oder Lagerort filtern.", "Unterbestand prüfen und Bewegung planen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "inventory-movements",
    label: "Lager — Bewegungen",
    path: Routes.inventory.movements,
    keywords: ["lagerbewegung", "warenbewegung"],
    hint: "Zu- und Abgänge.",
    steps: ["Öffnen Sie Lager → Bewegungen.", "Zugang oder Abgang wählen.", "Menge prüfen und buchen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research", "act"],
  }),
  cap({
    id: "inventory-transfers",
    label: "Lager — Umlagerungen",
    path: Routes.inventory.transfers,
    keywords: ["umlagerung", "transfer"],
    hint: "Bestand zwischen Orten verschieben.",
    steps: ["Öffnen Sie Lager → Umlagerungen.", "Quelle und Ziel wählen.", "Menge bestätigen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "inventory-reservations",
    label: "Lager — Reservierungen",
    path: Routes.inventory.reservations,
    keywords: ["reservierung", "reservierungen"],
    hint: "Reservierte Bestände.",
    steps: ["Öffnen Sie Lager → Reservierungen.", "Offene Reservierung prüfen.", "Freigeben oder anpassen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "inventory-counts",
    label: "Lager — Inventur",
    path: Routes.inventory.counts,
    keywords: ["inventur", "zählung"],
    hint: "Inventurzählungen.",
    steps: ["Öffnen Sie Lager → Inventur.", "Zählung starten.", "Differenzen prüfen und abschließen."],
    sidebarSectionId: "inventory",
    permissionKeys: [],
    domain: "inventory",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "hr",
    label: "Personal — Übersicht",
    path: Routes.hr.root,
    keywords: ["personal", "hr übersicht"],
    hint: "Personalmodul.",
    steps: ["Öffnen Sie Personal in der Seitenleiste.", "Mitarbeitende oder Lohn wählen.", "Nur Daten ändern, die Sie verantworten."],
    sidebarSectionId: "hr",
    permissionKeys: ["hr.manage"],
    domain: "hr",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "hr-employees",
    label: "Mitarbeitende",
    path: Routes.hr.employees,
    keywords: ["mitarbeiter liste", "personalverwaltung", "hr stamm", "kollegen liste", "mitarbeiter", "personalakten", "hr dokumente"],
    hint: "Stammdaten aller Mitarbeitenden.",
    steps: ["Öffnen Sie Personal → Mitarbeitende.", "Person suchen.", "Stammdaten nur mit HR-Recht ändern."],
    sidebarSectionId: "hr",
    permissionKeys: ["hr.manage"],
    domain: "hr",
    verbs: ["navigate", "explain", "research"],
  }),
  ...HR_PAYROLL_NAV_ORDER.map((path) =>
    cap({
      id: `hr-payroll-${path.split("/").pop()}`,
      label: `Lohn — ${path.split("/").pop()}`,
      path,
      keywords: ["lohn", "gehalt", "payroll", path.split("/").pop() ?? ""],
      hint: "Lohnabrechnung.",
      steps: ["Öffnen Sie Personal → Lohn.", "Die gewünschte Lohnseite wählen.", "Nur nach Prüfung exportieren."],
      sidebarSectionId: "hr",
      permissionKeys: ["hr.manage"],
      domain: "hr",
    }),
  ),
  cap({
    id: "hr-reports",
    label: "Personal — Berichte",
    path: Routes.hr.reports,
    keywords: ["hr berichte", "personalbericht"],
    hint: "HR-Berichte.",
    steps: ["Öffnen Sie Personal → Berichte.", "Bericht wählen.", "Zeitraum setzen."],
    sidebarSectionId: "hr",
    permissionKeys: ["hr.manage"],
  }),
  cap({
    id: "hr-audit",
    label: "Personal — Audit",
    path: Routes.hr.audit,
    keywords: ["hr audit", "personalaudit"],
    hint: "Nachvollziehbarkeit im Personalmodul.",
    steps: ["Öffnen Sie Personal → Audit.", "Filter setzen.", "Einen Eintrag öffnen."],
    sidebarSectionId: "hr",
    permissionKeys: ["hr.manage"],
  }),
  cap({
    id: "planning-my",
    label: "Meine Planung",
    path: Routes.planning.my,
    keywords: ["meine planung", "einsatzplan"],
    hint: "Eigene Einsatzplanung.",
    steps: ["Öffnen Sie Einsatz → Meine Planung.", "Woche prüfen.", "Abwesenheiten im Self-Service beantragen."],
    sidebarSectionId: "einsatz",
    permissionKeys: [],
    domain: "calendar",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "planning-calendar",
    label: "Gesamtkalender",
    path: Routes.planning.calendar,
    keywords: ["gesamtkalender", "einsatzkalender", "planung"],
    hint: "Teamweiter Einsatzkalender.",
    steps: ["Öffnen Sie Einsatz → Gesamtkalender.", "Person oder Team filtern.", "Einsätze nur mit Planungsrecht ändern."],
    sidebarSectionId: "einsatz",
    permissionKeys: [],
    domain: "calendar",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "manager",
    label: "Manager",
    path: Routes.manager,
    keywords: ["manager", "genehmigung", "freigabe anträge"],
    hint: "Anträge und Freigaben für Führungskräfte.",
    steps: ["Öffnen Sie Einsatz → Manager.", "Offene Anträge prüfen.", "Genehmigen oder ablehnen."],
    sidebarSectionId: "einsatz",
    permissionKeys: [],
  }),
  cap({
    id: "self-service",
    label: "Self-Service",
    path: Routes.selfService.root,
    keywords: ["self-service", "selbstbedienung", "urlaubsantrag"],
    hint: "Eigene Anträge und Daten.",
    steps: ["Öffnen Sie Einsatz → Self-Service.", "Urlaub, Qualifikation oder Zeit wählen.", "Antrag stellen und absenden."],
    sidebarSectionId: "einsatz",
    permissionKeys: [],
  }),
  cap({
    id: "documents-platform",
    label: "Dokumente",
    path: Routes.documentsPlatform.root,
    keywords: ["dokumente", "dokumentenplattform", "ablage", "hochladen"],
    hint: "Zentrale Dokumentenablage der Plattform.",
    steps: ["Öffnen Sie Dokumente in der Seitenleiste.", "Suchen oder Ordner wählen.", "Dokument öffnen oder hochladen."],
    sidebarSectionId: "documentsPlatform",
    permissionKeys: ["documents.platform.read"],
    domain: "documents",
    verbs: ["navigate", "explain", "research"],
  }),
  cap({
    id: "settings-overview",
    label: "Einstellungen — Übersicht",
    path: Routes.settings.overview,
    keywords: ["einstellung", "einstellungen", "settings", "konfiguration"],
    hint: "Zentrale Übersicht aller Einstellungsbereiche.",
    steps: ["Öffnen Sie Einstellungen unten in der Seitenleiste.", "Den gewünschten Bereich wählen.", "Änderungen speichern — Atlas ändert Einstellungen nicht selbst."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-locale",
    label: "Sprache & Formate",
    path: Routes.settings.app.locale,
    keywords: ["sprache", "locale", "format", "datum", "zeitzone", "i18n"],
    hint: "Sprache, Datums- und Zahlenformate pro Mandant.",
    steps: ["Einstellungen → Sprache & Formate öffnen.", "Sprache und Formate wählen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-design",
    label: "Design & Erscheinungsbild",
    path: Routes.settings.app.design,
    keywords: ["design", "theme", "farbe", "erscheinungsbild", "dark mode"],
    hint: "Farben, Logo und UI-Thema.",
    steps: ["Einstellungen → Design öffnen.", "Farben oder Thema anpassen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-notifications",
    label: "Benachrichtigungen",
    path: Routes.settings.app.notifications,
    keywords: ["benachrichtigung", "notification", "push", "e-mail alarm"],
    hint: "Benachrichtigungskanäle und -regeln.",
    steps: ["Einstellungen → Benachrichtigungen öffnen.", "Kanäle aktivieren.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-security",
    label: "Sicherheit & Zugriff",
    path: Routes.settings.app.security,
    keywords: ["sicherheit", "security", "passwort", "2fa", "mfa"],
    hint: "Sicherheitsrichtlinien der Anwendung.",
    steps: ["Einstellungen → Sicherheit öffnen.", "MFA und Richtlinien prüfen.", "Änderungen speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-access",
    label: "Zugriffsverwaltung (Benutzer & Rollen)",
    path: Routes.settings.access,
    keywords: ["benutzer", "rolle", "berechtigung", "zugriff", "recht", "admin", "einladen"],
    hint: "Benutzer, Rollen und Berechtigungen verwalten.",
    steps: ["Einstellungen → Zugriff öffnen.", "Benutzer oder Rolle wählen.", "Rechte setzen — Atlas ändert Rechte nicht selbst."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "company-profile",
    label: "Firmenprofil",
    path: Routes.company.profile,
    keywords: ["firma", "unternehmen", "profil", "firmenname", "impressum daten"],
    hint: "Stammdaten des Unternehmens.",
    steps: ["Firmenprofil öffnen.", "Adresse und Rechtsform prüfen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "company-branding",
    label: "Branding",
    path: Routes.company.branding,
    keywords: ["branding", "logo", "briefpapier", "marke"],
    hint: "Logo, Farben und Briefpapier.",
    steps: ["Branding öffnen.", "Logo hochladen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "company-banking",
    label: "Bankverbindungen",
    path: Routes.company.banking,
    keywords: ["bank", "iban", "konto", "bankverbindung"],
    hint: "Bankkonten für Zahlungen und Rechnungen.",
    steps: ["Bankverbindungen öffnen.", "IBAN prüfen oder ergänzen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "finance-sequences",
    label: "Finanz — Nummernkreise",
    path: Routes.settings.modules.finance.sequences,
    keywords: ["nummernkreis", "rechnungsnummer", "angebotsnummer", "sequenz"],
    hint: "Automatische Nummern für Angebote, Rechnungen, Aufträge.",
    steps: ["Einstellungen → Finanzen → Nummernkreise öffnen.", "Dokumenttyp wählen.", "Kreis prüfen — Atlas ändert Nummernkreise nicht."],
    sidebarSectionId: "settings",
    permissionKeys: ["finance.manage"],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "finance-payment-terms",
    label: "Finanz — Zahlungsziele",
    path: Routes.settings.modules.finance.paymentTerms,
    keywords: ["zahlungsziel", "skonto", "fälligkeit", "payment term"],
    hint: "Standard-Zahlungsbedingungen für Rechnungen.",
    steps: ["Einstellungen → Finanzen → Zahlungsziele öffnen.", "Ziel wählen oder anlegen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: ["finance.manage"],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "email-integration",
    label: "E-Mail-Integration",
    path: Routes.settings.integrations.email,
    keywords: ["e-mail einrichtung", "smtp", "imap", "mail konto", "postfach"],
    hint: "Internes Mail-Modul und Konten verbinden.",
    steps: ["Einstellungen → E-Mail-Integration öffnen.", "Konto verbinden.", "Test senden."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "automations",
    label: "Automatisierungen & Workflows",
    path: Routes.settings.integrations.automations,
    keywords: ["automation", "automatisierung", "workflow", "n8n", "node-red", "node red", "easy workflow", "trigger"],
    hint: "Easy Workflows und Node-RED-Expertenmodus.",
    steps: ["Einstellungen → Automatisierungen öffnen.", "Einen Workflow wählen.", "Läufe unter Automationen — Läufe prüfen."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "automations-runs",
    label: "Automationen — Läufe",
    path: Routes.settings.integrations.automationsRuns,
    keywords: ["automation läufe", "workflow runs", "engine starten", "node-red status"],
    hint: "Workflow-Läufe und Steuerung der Automations-Engine.",
    steps: ["Einstellungen → Automationen — Läufe öffnen.", "Status der Engine prüfen.", "Einen Lauf öffnen."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "automations-expert",
    label: "Automationen — Expertenmodus",
    path: Routes.settings.integrations.automationsExpert,
    keywords: ["node-red editor", "expertenmodus", "flow editor"],
    hint: "Node-RED-Editor für erweiterte Workflows.",
    steps: ["Einstellungen → Expertenmodus öffnen.", "Nur mit Admin-Recht den Editor starten.", "Flows speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "settings-ai",
    label: "KI / Atlas aktivieren",
    path: Routes.settings.dataHosting.ai,
    keywords: ["ki", "atlas", "ollama", "llm", "ai aktiv", "copilot"],
    hint: "Lokales KI-Modell und Mandanten-Freigabe für Atlas.",
    steps: ["Einstellungen → Datenhosting → KI öffnen.", "Modell und Endpoint prüfen.", "Mandant auf Entwurf freischalten."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "data-hosting",
    label: "Datenhosting & Installation",
    path: Routes.settings.dataHosting.status,
    keywords: ["datenbank", "docker", "hosting", "installation", "self-hosted"],
    hint: "Status des Datenbank-Stacks und der Installation.",
    steps: ["Einstellungen → Datenhosting öffnen.", "Status prüfen.", "Bei Fehlern die Installationsseite öffnen."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
  cap({
    id: "mail-signature",
    label: "E-Mail-Signatur",
    path: Routes.mail.signature,
    keywords: ["signatur", "unterschrift", "email signatur", "mail signature", "grußformel"],
    hint: "Firmenvorlage und persönliche Signaturfelder.",
    steps: ["Mail → Signatur oder Einstellungen öffnen.", "Vorlage und Felder prüfen.", "Speichern."],
    sidebarSectionId: "settings",
    permissionKeys: [],
    verbs: SETTINGS_ONLY,
  }),
];

function financeAuftragCap(path: string): AtlasCapability {
  const map: Record<string, Omit<AtlasCapability, "path" | "sidebarSectionId" | "permissionKeys">> = {
    [Routes.finance.offers]: {
      id: "offers",
      label: "Angebote",
      keywords: ["angebot", "angebote", "offerte", "quote"],
      hint: "Angebote erstellen und versenden.",
      steps: ["Finanzen → Angebote öffnen.", "Angebot anlegen oder öffnen.", "Per Mail vorbereiten — Versand erst nach Ihrer Prüfung."],
      domain: "offers",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.orders]: {
      id: "orders",
      label: "Aufträge",
      keywords: ["auftrag", "aufträge", "auftraege", "bestellung"],
      hint: "Kundenaufträge.",
      steps: ["Finanzen → Aufträge öffnen.", "Auftrag anlegen oder aus Angebot erzeugen.", "Bestätigung per Mail vorbereiten."],
      domain: "orders",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.deliveryNotes]: {
      id: "deliveries",
      label: "Lieferscheine",
      keywords: ["lieferschein", "lieferung"],
      hint: "Lieferscheine aus Aufträgen.",
      steps: ["Finanzen → Lieferscheine öffnen.", "Aus einem offenen Auftrag erzeugen.", "Speichern — Versand ist ein eigener Schritt."],
      domain: "deliveries",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.invoicesCore]: {
      id: "invoices",
      label: "Rechnungen",
      keywords: ["rechnung", "rechnungen", "invoice"],
      hint: "Ausgangsrechnungen.",
      steps: ["Finanzen → Rechnungen öffnen.", "Rechnung anlegen oder öffnen.", "Versand und Mahnung nur nach Prüfung."],
      domain: "invoices",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.creditNotes]: {
      id: "credit-notes",
      label: "Gutschriften",
      keywords: ["gutschrift", "gutschriften", "storno"],
      hint: "Gutschriften zu Rechnungen.",
      steps: ["Finanzen → Gutschriften öffnen.", "Gutschrift anlegen.", "Betrag prüfen und speichern."],
      domain: "credit_notes",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.dunning]: {
      id: "dunning",
      label: "Mahnungen",
      keywords: ["mahnung dokument", "mahnwesen", "mahnung", "mahnungen"],
      hint: "Mahnwesen und Zahlungserinnerungen.",
      steps: ["Finanzen → Mahnungen öffnen.", "Kunde und Stufe wählen.", "Entwurf prüfen — Versand erst nach Ihrer Freigabe."],
      domain: "dunning",
      verbs: ["navigate", "explain", "research", "act"],
    },
    [Routes.finance.openItems]: {
      id: "open-items",
      label: "Offene Posten",
      keywords: ["offene posten", "forderung", "debitoren"],
      hint: "Debitoren und offene Rechnungen.",
      steps: ["Finanzen → Offene Posten öffnen.", "Überfällige Posten filtern.", "Mahnung über Atlas oder die Liste vorbereiten."],
      domain: "invoices",
      verbs: ["navigate", "explain", "research", "act"],
    },
  };
  const extra = map[path];
  return cap({
    ...(extra ?? {
      id: path,
      label: path,
      keywords: [],
      hint: path,
      steps: ["Seite in Finanzen öffnen.", "Datensatz wählen.", "Änderung speichern."],
    }),
    path,
    sidebarSectionId: "finance",
    permissionKeys: ["finance.manage"],
  });
}

function financeSteuerungCap(path: string): AtlasCapability {
  const map: Record<string, Omit<AtlasCapability, "path" | "sidebarSectionId" | "permissionKeys">> = {
    [Routes.finance.root]: {
      id: "finance-overview",
      label: "Finanzübersicht",
      keywords: ["finanzübersicht", "finance hub"],
      hint: "Einstieg ins Finanzmodul.",
      steps: ["Finanzen in der Seitenleiste öffnen.", "Auftrag oder Steuerung wählen.", "Eine Belegliste öffnen."],
      domain: "overview",
      verbs: ["navigate", "explain", "research"],
    },
    [Routes.finance.steering]: {
      id: "finance-steering",
      label: "Umsatz → Gewinn",
      keywords: [
        "steering",
        "kennzahl",
        "kpi finanz",
        "cash",
        "liquidität",
        "umsatz",
        "gewinn",
        "umsatz zu gewinn",
        "finanz-steuerung",
      ],
      hint: "Finanz-Cockpit und Kennzahlen.",
      steps: ["Finanzen → Umsatz → Gewinn öffnen.", "Abschnitt Analyse, Cash, Bestand oder Bewegung wählen.", "Filter setzen."],
      verbs: ["navigate", "explain", "research"],
    },
    [Routes.finance.planBudget]: {
      id: "plan-budget",
      label: "Plan / Budget",
      keywords: ["budget", "plan budget", "finanzplan"],
      hint: "Plan- und Budgetzeilen.",
      steps: ["Finanzen → Plan / Budget öffnen.", "Periode wählen.", "Planwerte pflegen."],
      verbs: ["navigate", "explain"],
    },
    [Routes.finance.payments]: {
      id: "payments",
      label: "Zahlungen",
      keywords: ["zahlung", "zahlungen", "zahllauf"],
      hint: "Zahlungsausführung.",
      steps: ["Finanzen → Zahlungen öffnen.", "Lauf oder Zahlung wählen.", "Nur nach Prüfung ausführen."],
      domain: "procurement",
      verbs: ["navigate", "explain", "research"],
    },
    [Routes.finance.accountsPayable]: {
      id: "accounts-payable",
      label: "Verbindlichkeiten",
      keywords: ["verbindlichkeit", "verbindlichkeiten", "eingangsrechnung", "accounts payable"],
      hint: "Offene Kreditorenposten.",
      steps: ["Finanzen → Verbindlichkeiten öffnen.", "Fällige Posten prüfen.", "Zahlung vorbereiten — nicht automatisch ausführen."],
      domain: "procurement",
      verbs: ["navigate", "explain", "research"],
    },
    [Routes.finance.datevExport]: {
      id: "datev-export",
      label: "DATEV-Export",
      keywords: ["datev", "buchungsstapel", "extf", "fibu", "datev export"],
      hint: "Belege als DATEV-Buchungsstapel (EXTF) exportieren.",
      steps: [
        "Finanzen → DATEV-Export öffnen.",
        "Zeitraum und Belegarten wählen.",
        "EXTF und Kontrollbericht herunterladen — Import in der Kanzlei nur nach Prüfung.",
      ],
      domain: "invoices",
      verbs: ["navigate", "explain"],
    },
  };
  const extra = map[path];
  return cap({
    ...(extra ?? {
      id: path,
      label: path,
      keywords: [],
      hint: path,
      steps: ["Seite in Finanzen öffnen.", "Zahlen prüfen.", "Keine automatische Buchung."],
    }),
    path,
    sidebarSectionId: "finance",
    permissionKeys: ["finance.manage"],
  });
}

export function visibleSidebarCapabilityPaths(): string[] {
  const paths = new Set<string>([
    Routes.dashboard,
    Routes.mail.root,
    Routes.mail.calendar,
    Routes.hr.notifications,
    Routes.tasks.root,
    Routes.notes.root,
    Routes.files.root,
    Routes.office.root,
    Routes.selfService.timetracking,
    Routes.crm.dashboard,
    Routes.crm.pipeline,
    Routes.crm.leads,
    Routes.crm.opportunities,
    Routes.projects.root,
    Routes.projects.list,
    Routes.org.chart,
    Routes.projects.siteLogs,
    Routes.projects.members,
    ...PROJECT_REPORTS_NAV_TAB_ORDER.filter((href) => !HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS.has(href)),
    Routes.finance.partners,
    Routes.finance.customers,
    Routes.finance.vendors,
    Routes.finance.contacts,
    Routes.finance.receiptScan,
    ...FINANCE_NAV_AUFTRAG_ORDER,
    ...FINANCE_NAV_STEUERUNG_ORDER,
    Routes.inventory.root,
    ...INVENTORY_NAV_ORDER,
    Routes.hr.root,
    Routes.hr.employees,
    ...HR_PAYROLL_NAV_ORDER,
    Routes.planning.my,
    Routes.planning.calendar,
    Routes.manager,
    Routes.selfService.root,
    Routes.documentsPlatform.root,
    Routes.settings.overview,
    Routes.settings.app.locale,
    Routes.settings.app.design,
    Routes.settings.app.notifications,
    Routes.settings.app.security,
    Routes.settings.access,
    Routes.company.profile,
    Routes.company.branding,
    Routes.company.banking,
    Routes.settings.modules.finance.sequences,
    Routes.settings.modules.finance.paymentTerms,
    Routes.settings.integrations.email,
    Routes.settings.integrations.automations,
    Routes.settings.integrations.automationsRuns,
    Routes.settings.integrations.automationsExpert,
    Routes.settings.dataHosting.ai,
    Routes.settings.dataHosting.status,
    Routes.mail.signature,
  ]);
  return [...paths];
}

export function visibleCapabilities(): AtlasCapability[] {
  return ATLAS_CAPABILITIES.filter((c) => !c.hidden);
}

export function searchAtlasCapabilities(query: string, limit = 5): AtlasCapability[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const scored = visibleCapabilities()
    .map((entry) => {
      let score = 0;
      for (const kw of entry.keywords) {
        if (q.includes(kw.toLowerCase())) score += kw.length;
      }
      if (q.includes(entry.label.toLowerCase().slice(0, 12))) score += 3;
      return { entry, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.entry);
}

export function capabilitiesToNavCatalog(): AtlasNavCatalogView[] {
  return visibleCapabilities().map((c) => ({
    label: c.label,
    path: c.path,
    keywords: c.keywords,
    hint: c.hint,
  }));
}

export function filterCapabilitiesByPermissions(
  capabilities: AtlasCapability[],
  granted: Set<string>,
): AtlasCapability[] {
  return capabilities.filter(
    (c) => !c.hidden && (c.permissionKeys.length === 0 || c.permissionKeys.some((key) => granted.has(key))),
  );
}

const CAPABILITY_LIST_RE =
  /^(was\s+kannst\s+du(?:\s+alles)?|was\s+kann\s+atlas|was\s+kannst\s+du\s+tun|what\s+can\s+you\s+do)\??$/i;

export function isCapabilityListQuery(message: string): boolean {
  return CAPABILITY_LIST_RE.test(message.trim());
}

export function formatWhatCanAtlasDo(capabilities: AtlasCapability[]): string {
  const bySection = new Map<string, AtlasCapability[]>();
  for (const capItem of capabilities.filter((c) => !c.hidden)) {
    const list = bySection.get(capItem.sidebarSectionId) ?? [];
    list.push(capItem);
    bySection.set(capItem.sidebarSectionId, list);
  }
  const lines = ["Ich bin Atlas. Das kann ich in Simplave für Sie tun:", ""];
  for (const [section, items] of bySection) {
    lines.push(`**${section}**`);
    for (const item of items.slice(0, 4)) {
      lines.push(`- ${item.label}: ${item.hint}`);
    }
    lines.push("");
  }
  lines.push("Einstellungen ändere ich nicht selbst — ich zeige den Weg. Handlungen enden immer mit Ihrer Bestätigung.");
  return lines.join("\n");
}

export function formatCapabilityHelp(capability: AtlasCapability): string {
  const steps = capability.steps.slice(0, 4).map((step, i) => `${i + 1}. ${step}`);
  return [`**${capability.label}**`, capability.hint, "", ...steps].join("\n");
}
