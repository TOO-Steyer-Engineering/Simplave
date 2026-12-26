import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import {
  followUpRequiresAiDrafting,
  type AtlasBriefingAction,
  type AtlasFollowUpContext,
} from "@/lib/ai/atlas-follow-up";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import {
  orderAndCapActions,
  selectProviders,
  type DomainActionProvider,
} from "@/lib/ai/domain-action-registry";
import {
  deliveryFromOrderRowsToActions,
  dunningRowsToFinanceActions,
  invoiceRowsToFinanceActions,
  offerRowsToFinanceActions,
  orderRowsToFinanceActions,
} from "@/lib/ai/atlas-finance-actions";
import { loadOfferActionRows, loadOrderActionRows } from "@/lib/ai/atlas-finance-actions.server";
import { loadDunningQueueRowsForContext } from "@/lib/ai/dunning-queue-briefing.server";
import { listOpenItems } from "@/lib/finance/open-items-service";
import { everydayCrmActions } from "@/lib/ai/atlas-crm-actions";
import { everydayInventoryActions } from "@/lib/ai/atlas-inventory-actions";
import { everydayProjectActions } from "@/lib/ai/atlas-project-actions";

export const MAX_TOTAL_BRIEFING_ACTIONS = 14;

/** Reihenfolge wie bisher: Mahnung → überfällige Rechnung → Angebot → Auftrag → Lieferschein. */
export const FINANCE_ACTION_PROVIDERS: DomainActionProvider[] = [
  {
    id: "dunning",
    domain: "dunning",
    priority: 10,
    load: async (supabase, tenantId) => {
      const rows = await loadDunningQueueRowsForContext(supabase, tenantId);
      return rows.length > 0 ? dunningRowsToFinanceActions(rows) : [];
    },
  },
  {
    id: "invoices",
    domain: "invoices",
    priority: 20,
    load: async (supabase, tenantId) => {
      const rows = await listOpenItems(supabase, tenantId, { limit: 50, overdueOnly: true });
      return rows.length > 0 ? invoiceRowsToFinanceActions(rows) : [];
    },
  },
  {
    id: "offers",
    domain: "offers",
    priority: 30,
    load: async (supabase, tenantId) => {
      const rows = await loadOfferActionRows(supabase, tenantId);
      return rows.length > 0 ? offerRowsToFinanceActions(rows) : [];
    },
  },
  {
    id: "orders",
    domain: "orders",
    priority: 40,
    load: async (supabase, tenantId) => {
      const rows = await loadOrderActionRows(supabase, tenantId);
      return rows.length > 0 ? orderRowsToFinanceActions(rows) : [];
    },
  },
  {
    id: "deliveries",
    domain: "deliveries",
    priority: 50,
    load: async (supabase, tenantId) => {
      // Bewusst dieselben offenen Aufträge wie der orders-Provider — aus offenen
      // Aufträgen entstehen Lieferscheine. `loadOrderActionRows` wird pro Briefing
      // dadurch zweimal aufgerufen; für AS1 akzeptiert, in AS2 via Memoisierung optimierbar.
      const rows = await loadOrderActionRows(supabase, tenantId);
      return rows.length > 0 ? deliveryFromOrderRowsToActions(rows) : [];
    },
  },
  {
    id: "credit_notes",
    domain: "credit_notes",
    priority: 60,
    includeInOverview: false,
    load: async () => [
      {
        id: "credit-note-create",
        label: "Gutschrift anlegen",
        followUp: {
          kind: "document_create",
          label: "Gutschrift anlegen",
          documentType: "credit_note",
        },
      },
    ],
  },
];

export const EVERYDAY_ACTION_PROVIDERS: DomainActionProvider[] = [
  {
    id: "projects",
    domain: "projects",
    priority: 70,
    includeInOverview: false,
    load: async (supabase) => {
      if (!(await hasPermission(supabase, PERMISSION_KEYS.PROJECTS_MANAGE))) return [];
      return everydayProjectActions();
    },
  },
  {
    id: "crm",
    domain: "crm",
    priority: 80,
    includeInOverview: false,
    load: async () => everydayCrmActions(),
  },
  {
    id: "tasks",
    domain: "tasks",
    priority: 90,
    includeInOverview: false,
    load: async () => [
      {
        id: "task-create",
        label: "Aufgabe anlegen",
        followUp: { kind: "open_dialog", label: "Aufgabe anlegen", dialogId: "task_create" },
      },
    ],
  },
  {
    id: "notes",
    domain: "notes",
    priority: 100,
    includeInOverview: false,
    load: async (supabase) => {
      if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE))) return [];
      return [
        {
          id: "note-create",
          label: "Notiz anlegen",
          followUp: { kind: "open_dialog", label: "Notiz anlegen", dialogId: "note_create" },
        },
      ];
    },
  },
  {
    id: "mail",
    domain: "mail",
    priority: 110,
    includeInOverview: false,
    load: async () => [
      {
        id: "mail-compose",
        label: "E-Mail schreiben",
        followUp: { kind: "open_dialog", label: "E-Mail schreiben", dialogId: "mail_compose" },
      },
    ],
  },
  {
    id: "inventory",
    domain: "inventory",
    priority: 120,
    includeInOverview: false,
    load: async () => everydayInventoryActions(),
  },
  {
    id: "receipt_scan",
    domain: "receipt_scan",
    priority: 130,
    includeInOverview: false,
    load: async (supabase) => {
      if (!(await hasPermission(supabase, PERMISSION_KEYS.FINANCE_MANAGE))) return [];
      return [
        {
          id: "receipt-scan-open",
          label: "Beleg scannen",
          followUp: { kind: "open_dialog", label: "Beleg scannen", dialogId: "receipt_scan_open" },
        },
      ];
    },
  },
  {
    id: "documents_summarize",
    domain: "documents",
    priority: 140,
    includeInOverview: false,
    load: async (supabase) => {
      if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) return [];
      return [
        {
          id: "document-summarize-open",
          label: "Dokument zusammenfassen",
          followUp: {
            kind: "open_dialog",
            label: "Dokument zusammenfassen",
            dialogId: "document_summarize_open",
          },
        },
      ];
    },
  },
];

export const ATLAS_ACTION_PROVIDERS: DomainActionProvider[] = [
  ...FINANCE_ACTION_PROVIDERS,
  ...EVERYDAY_ACTION_PROVIDERS,
];

/**
 * Generischer Ersatz für `loadFinanceBriefingActions`: iteriert die Registry der
 * für die Domänen aktiven Provider und liefert geordnete, gekappte Aktionen.
 *
 * Jeder Provider läuft isoliert in try/catch: Ein defekter Provider (z. B. DB-Fehler
 * in einer einzelnen Domäne) darf nicht das gesamte Briefing reißen — er liefert
 * dann `[]` und der Fehler wird geloggt, die übrigen Provider liefern normal weiter.
 *
 * `options.aiDraftingEnabled: false` (Mandant explizit auf ai_assist_mode='forbidden')
 * blendet alle Aktionen aus, die serverseitig am Entwurfs-Gate scheitern würden —
 * sonst bietet Atlas einen Button an, der zwingend mit „ai_disabled_for_tenant"
 * endet. Reine UI-Deep-Links (open_dialog) bleiben erhalten.
 */
export async function loadBriefingActions(
  supabase: SupabaseClient,
  tenantId: string,
  domains: AtlasDomain[],
  providers: DomainActionProvider[] = ATLAS_ACTION_PROVIDERS,
  options: { aiDraftingEnabled?: boolean } = {},
): Promise<{ actions: AtlasBriefingAction[]; primaryFollowUp: AtlasFollowUpContext | null }> {
  const active = selectProviders(providers, domains);
  const groups = await Promise.all(
    active.map(async (p) => {
      try {
        return await p.load(supabase, tenantId);
      } catch (err) {
        console.error("[atlas] provider failed", p.id, err);
        return [];
      }
    }),
  );

  // Vor orderAndCapActions filtern, damit auch primaryFollowUp konsistent ist.
  const effective =
    options.aiDraftingEnabled === false
      ? groups.map((group) => group.filter((a) => !followUpRequiresAiDrafting(a.followUp.kind)))
      : groups;

  return orderAndCapActions(effective, MAX_TOTAL_BRIEFING_ACTIONS);
}
