import type { AreaCreateKey } from "@/lib/shell/area-create-types";
import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";

const INVENTORY_WRITE = ["inventory.write", "inventory.manage"] as const;
const FINANCE_WRITE = ["finance.write", "finance.manage"] as const;
const CRM_WRITE = ["crm.write", "crm.manage"] as const;
const PROJECTS_WRITE = ["projects.write", "projects.manage"] as const;
const HR_WRITE = ["hr.write", "hr.manage"] as const;
const MAIL_WRITE = ["mail.write", "mail.manage"] as const;
const CALENDAR_WRITE = ["calendar.write", "mail.manage"] as const;
const NOTES_WRITE = ["notes.write", "notes.manage"] as const;
const FILES_WRITE = ["files.write", "files.manage"] as const;

export const AREA_CREATE_ACTIONS: readonly AreaCreateAction[] = [
  // Lager
  {
    id: "lager.article",
    areaKey: "lager",
    labelKey: "inventory.createArticle",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.warehouse",
    areaKey: "lager",
    labelKey: "inventory.createWarehouse",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.movement",
    areaKey: "lager",
    labelKey: "inventory.createMovement",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.reservation",
    areaKey: "lager",
    labelKey: "inventory.createReservation",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.count",
    areaKey: "lager",
    labelKey: "inventory.createCount",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.transfer",
    areaKey: "lager",
    labelKey: "inventory.transferStock",
    permissionAnyOf: INVENTORY_WRITE,
  },
  {
    id: "lager.asset",
    areaKey: "lager",
    labelKey: "dashboard.personnel.hrCore.assets.createAsset",
    permissionAnyOf: [...INVENTORY_WRITE, "hr.manage"],
  },
  // Aufgaben
  {
    id: "aufgaben.create",
    areaKey: "aufgaben",
    labelKey: "dashboard.tasks.createTitle",
    permissionAnyOf: [],
  },
  // CRM
  {
    id: "crm.lead",
    areaKey: "vertrieb",
    labelKey: "crm.leads.newLead",
    permissionAnyOf: CRM_WRITE,
  },
  // Partner
  {
    id: "partner.customer",
    areaKey: "partner",
    labelKey: "financeCustomers.newCustomer",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "partner.vendor",
    areaKey: "partner",
    labelKey: "financeVendors.newVendor",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "partner.contact",
    areaKey: "partner",
    labelKey: "financeContacts.newContact",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "partner.member",
    areaKey: "partner",
    labelKey: "projects.members.addMember",
    permissionAnyOf: ["projects.manage"],
  },
  // Vertrieb
  {
    id: "vertrieb.offer",
    areaKey: "vertrieb",
    labelKey: "financeOffers.newOffer",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "vertrieb.order",
    areaKey: "vertrieb",
    labelKey: "financeOrders.newOrder",
    permissionAnyOf: FINANCE_WRITE,
  },
  // Vertrieb-Belege (Hub-Tabs Lieferschein … Mahnung; Action-IDs bleiben finanzen.*)
  {
    id: "finanzen.deliveryNote",
    areaKey: "vertrieb",
    labelKey: "financeDeliveryNotes.newDeliveryNote",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.invoice",
    areaKey: "vertrieb",
    labelKey: "financeInvoices.newInvoice",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.creditNote",
    areaKey: "vertrieb",
    labelKey: "financeCreditNotes.newCreditNote",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.dunning",
    areaKey: "vertrieb",
    labelKey: "financeDunning.newDunning",
    permissionAnyOf: FINANCE_WRITE,
  },
  // Finanzen (Steuerung / Belege außerhalb Vertrieb-Hub)
  {
    id: "finanzen.proforma",
    areaKey: "finanzen",
    labelKey: "financeProformaInvoice.newProformaInvoice",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.receipt",
    areaKey: "finanzen",
    labelKey: "financeReceipt.newReceipt",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.expenseReceipt",
    areaKey: "finanzen",
    labelKey: "financeExpenseReceipt.newExpenseReceipt",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.paymentConfirmation",
    areaKey: "finanzen",
    labelKey: "financePaymentConfirmation.newPaymentConfirmation",
    permissionAnyOf: FINANCE_WRITE,
  },
  {
    id: "finanzen.accountsPayable",
    areaKey: "finanzen",
    labelKey: "financeAccountsPayable.newEntry",
    permissionAnyOf: FINANCE_WRITE,
  },
  // Projekte
  {
    id: "projekte.project",
    areaKey: "projekte",
    labelKey: "projects.hub.newProject",
    permissionAnyOf: PROJECTS_WRITE,
  },
  {
    id: "projekte.member",
    areaKey: "projekte",
    labelKey: "projects.members.addMember",
    permissionAnyOf: ["projects.manage"],
  },
  // Personal — alle Erstellen-Aktionen modulweit im Shell-Menü (nicht nur auf Payroll-Tabs)
  {
    id: "personal.employee",
    areaKey: "personal",
    labelKey: "employees.newEmployee",
    permissionAnyOf: HR_WRITE,
  },
  {
    id: "personal.payrollPeriod",
    areaKey: "personal",
    labelKey: "dashboard.personnel.hrCore.payroll.periodsSection.createPeriod",
    permissionAnyOf: HR_WRITE,
  },
  {
    id: "personal.payrollAllowance",
    areaKey: "personal",
    labelKey: "dashboard.personnel.hrCore.payroll.allowances.create",
    permissionAnyOf: HR_WRITE,
  },
  // Org
  {
    id: "org.department",
    areaKey: "org",
    labelKey: "orgChart.newDepartment",
    permissionAnyOf: HR_WRITE,
  },
  // Company
  {
    id: "company.location",
    areaKey: "company",
    labelKey: "org.newLocation",
    permissionAnyOf: [],
  },
  {
    id: "company.legalEntity",
    areaKey: "company",
    labelKey: "company.legalEntities.newEntity",
    permissionAnyOf: [],
  },
  {
    id: "company.costCenter",
    areaKey: "company",
    labelKey: "org.newCostCenter",
    permissionAnyOf: [],
  },
  {
    id: "company.bankAccount",
    areaKey: "company",
    labelKey: "company.banking.actions.create",
    permissionAnyOf: [],
  },
  // Collections
  {
    id: "collections.create",
    areaKey: "collections",
    labelKey: "collections.create",
    permissionAnyOf: ["collections.write", "collections.manage"],
  },
  // Wiki
  {
    id: "wiki.note",
    areaKey: "wiki",
    labelKey: "notes.newNote",
    permissionAnyOf: NOTES_WRITE,
  },
  {
    id: "wiki.folder",
    areaKey: "wiki",
    labelKey: "notes.tree.newFolder",
    permissionAnyOf: NOTES_WRITE,
  },
  // Dateien / Office
  {
    id: "dateien.upload",
    areaKey: "dateien",
    labelKey: "files.actions.upload",
    permissionAnyOf: FILES_WRITE,
  },
  {
    id: "dateien.folder",
    areaKey: "dateien",
    labelKey: "files.actions.newFolder",
    permissionAnyOf: FILES_WRITE,
  },
  {
    id: "dateien.word",
    areaKey: "dateien",
    labelKey: "files.actions.createDocument",
    permissionAnyOf: FILES_WRITE,
  },
  {
    id: "dateien.sheet",
    areaKey: "dateien",
    labelKey: "files.actions.createSpreadsheet",
    permissionAnyOf: FILES_WRITE,
  },
  {
    id: "dateien.slides",
    areaKey: "dateien",
    labelKey: "files.actions.createPresentation",
    permissionAnyOf: FILES_WRITE,
  },
  {
    id: "dateien.markdown",
    areaKey: "dateien",
    labelKey: "files.actions.createMarkdown",
    permissionAnyOf: FILES_WRITE,
  },
  // E-Mail
  {
    id: "mail.compose",
    areaKey: "mail",
    labelKey: "mail.compose",
    permissionAnyOf: MAIL_WRITE,
  },
  {
    id: "mail.event",
    areaKey: "mail",
    labelKey: "mail.calendar.newEvent",
    permissionAnyOf: CALENDAR_WRITE,
  },
  {
    id: "aufgaben.create",
    areaKey: "mail",
    labelKey: "dashboard.tasks.createTitle",
    permissionAnyOf: [],
  },
  // Kalender (Mail-Kalender + Planung): dieselben Alltag-Aktionen
  {
    id: "mail.compose",
    areaKey: "kalender",
    labelKey: "mail.compose",
    permissionAnyOf: MAIL_WRITE,
  },
  {
    id: "kalender.event",
    areaKey: "kalender",
    labelKey: "mail.calendar.newEvent",
    permissionAnyOf: CALENDAR_WRITE,
  },
  {
    id: "aufgaben.create",
    areaKey: "kalender",
    labelKey: "dashboard.tasks.createTitle",
    permissionAnyOf: [],
  },
];

export const AREA_CREATE_GROUP_ORDER: readonly AreaCreateKey[] = [
  "crm",
  "vertrieb",
  "finanzen",
  "partner",
  "lager",
  "projekte",
  "personal",
  "org",
  "company",
  "aufgaben",
  "collections",
];

export const AREA_CREATE_GROUP_LABEL_KEY: Record<AreaCreateKey, string> = {
  aufgaben: "nav.arni.aufgaben",
  lager: "nav.arni.lager",
  crm: "nav.arni.crm",
  partner: "nav.arni.partner",
  vertrieb: "nav.arni.vertrieb",
  finanzen: "nav.arni.finanzen",
  personal: "nav.arni.personal",
  einsatz: "nav.arni.einsatz",
  projekte: "nav.arni.projekte",
  wiki: "nav.arni.wiki",
  dateien: "nav.arni.dateien",
  mail: "nav.arni.email",
  kalender: "nav.arni.kalender",
  org: "nav.arni.organigram",
  company: "nav.settingsCompany",
  collections: "nav.collections",
  automations: "automations.navLabel",
};

export type AreaCreateActionGroup = {
  areaKey: AreaCreateKey;
  labelKey: string;
  actions: AreaCreateAction[];
};

export function getAreaCreateActions(areaKey: AreaCreateKey): AreaCreateAction[] {
  return AREA_CREATE_ACTIONS.filter((action) => action.areaKey === areaKey);
}

const LANDING_CREATE_IDS = [
  "aufgaben.create",
  "mail.compose",
  "mail.event",
  "projekte.project",
  "crm.lead",
] as const;

/** Heute/Leitstand: Alltags-Themen ohne Bereichs-Präfix. */
export function getLandingCreateActions(): AreaCreateAction[] {
  const seen = new Set<string>();
  const out: AreaCreateAction[] = [];
  for (const id of LANDING_CREATE_IDS) {
    const action = AREA_CREATE_ACTIONS.find((entry) => entry.id === id);
    if (!action || seen.has(action.id)) continue;
    seen.add(action.id);
    out.push(action);
  }
  return out;
}

export function groupAreaCreateActions(
  actions: readonly AreaCreateAction[],
): AreaCreateActionGroup[] {
  const byKey = new Map<AreaCreateKey, AreaCreateAction[]>();
  for (const action of actions) {
    const list = byKey.get(action.areaKey) ?? [];
    list.push(action);
    byKey.set(action.areaKey, list);
  }
  const groups: AreaCreateActionGroup[] = [];
  for (const areaKey of AREA_CREATE_GROUP_ORDER) {
    const grouped = byKey.get(areaKey);
    if (!grouped?.length) continue;
    groups.push({
      areaKey,
      labelKey: AREA_CREATE_GROUP_LABEL_KEY[areaKey],
      actions: grouped,
    });
    byKey.delete(areaKey);
  }
  for (const [areaKey, grouped] of byKey) {
    groups.push({
      areaKey,
      labelKey: AREA_CREATE_GROUP_LABEL_KEY[areaKey],
      actions: grouped,
    });
  }
  return groups;
}

export function collectAreaCreatePermissionKeys(): string[] {
  const keys = new Set<string>();
  for (const action of AREA_CREATE_ACTIONS) {
    for (const key of action.permissionAnyOf) {
      keys.add(key);
    }
  }
  return [...keys].sort();
}
