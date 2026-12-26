import "server-only";

import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import type { DunningIntent } from "@/lib/ai/dunning-intent";
import { getAtlasShortcut, shortcutToClassifiedIntent } from "@/lib/ai/atlas-shortcuts";
import type { AtlasClassifiedIntent } from "@/lib/ai/atlas-intent-types";
import { resolveAtlasIntent, shouldCancelDocumentTask } from "@/lib/ai/atlas-intent-resolve.server";
import {
  lookupAtlasContactsFromMessage,
  buildAtlasContactDirectoryBriefing,
  buildAtlasAutomationsSection,
} from "@/lib/ai/atlas-contact-search.server";
import {
  ATLAS_CAPABILITIES,
  filterCapabilitiesByPermissions,
  formatWhatCanAtlasDo,
  isCapabilityListQuery,
  searchAtlasCapabilities,
  visibleCapabilities,
} from "@/lib/ai/atlas-capability-catalog";
import { detectAtlasAnalyticsIntent, formatAnalyticsAnswer } from "@/lib/ai/atlas-analytics";
import { atlasDialogCreateToAction, detectAtlasDialogCreate } from "@/lib/ai/atlas-dialog-create";
import { countAtlasAnalytics } from "@/lib/ai/atlas-analytics.server";
import {
  entityResolveToActions,
  extractNamedEntityQuery,
  formatEntityResolveBriefing,
} from "@/lib/ai/atlas-entity-lookup";
import {
  resolveDocumentByTitle,
  resolveInvoiceByNumber,
  resolveLeadByName,
  resolveNoteByTitle,
  resolveProjectByName,
} from "@/lib/ai/resolvers/entity-resolvers";
import { Routes } from "@/lib/routes";
import { selectAtlasTools } from "@/lib/ai/atlas-tools";
import {
  formatNavigationBriefing,
  navigationEntriesToActions,
  searchAtlasNavigation,
} from "@/lib/ai/atlas-navigation-catalog";
import {
  domainForPathname,
  formatPageContextBlock,
  refineResearchDomainsForPage,
  type AtlasPageContext,
} from "@/lib/ai/atlas-page-context";
import { formatContactContextBlock } from "@/lib/ai/atlas-contact-search";
import { getAtlasBriefing, buildAtlasChatContext } from "@/lib/ai/atlas-briefing.server";
import { notifyAtlasResearchDone } from "@/lib/notifications/notify-atlas-research";
import {
  extractTitleSearchQuery,
  formatTitleSearchBriefing,
  isTitleSearchQuery,
  rankTitleHits,
} from "@/lib/ai/atlas-title-search";
import { detectDunningIntent } from "@/lib/ai/dunning-intent";
import {
  appendFollowUpPrompt,
  followUpRejectionMessage,
  followUpToSyntheticMessage,
  isAtlasAffirmation,
  isAtlasRejection,
  parseNumberedBriefingItems,
  resolveNumberedFollowUp,
  resolvePendingFollowUp,
  type AtlasBriefingAction,
  type AtlasFollowUpContext,
} from "@/lib/ai/atlas-follow-up";

export type { AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";

export type DocumentSendIntent = {
  customerId: string;
  customerName?: string;
  documentType: "invoice" | "offer" | "order";
  documentId: string;
  documentNumber?: string;
};

export type AtlasTurnResult =
  | {
      ok: true;
      mode: "direct";
      text: string;
      followUp?: AtlasFollowUpContext | null;
      atlasActions?: AtlasBriefingAction[];
      cancelDocumentTask?: boolean;
      intentKind?: AtlasClassifiedIntent["kind"];
      notificationSourceId?: string;
    }
  | { ok: true; mode: "dunning"; intent: DunningIntent; cancelDocumentTask?: boolean }
  | { ok: true; mode: "document_send"; intent: DocumentSendIntent; cancelDocumentTask?: boolean }
  | { ok: true; mode: "document_create"; syntheticMessage?: string; cancelDocumentTask?: boolean }
  | { ok: true; mode: "llm"; contextHint: string | null; cancelDocumentTask?: boolean }
  | { ok: false; error: string };

export type ProcessAtlasTurnOptions = {
  pendingFollowUp?: AtlasFollowUpContext | null;
  lastAssistantText?: string;
  activeDocumentTask?: boolean;
  shortcutId?: string;
  pageContext?: AtlasPageContext | null;
  lastEntityLabel?: string | null;
};

async function resolveTenantId(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string | null> {
  try {
    const { data } = await supabase.rpc("current_tenant_id");
    if (typeof data === "string" && data.trim()) return data;
  } catch {
    /* ignore */
  }
  return resolveEffectiveTenantId();
}

/**
 * Zentraler Atlas-Router: jede Nachricht bekommt einen Antwortpfad.
 * - direct: deterministische Recherche (Kontakte, Briefing, Navigation)
 * - dunning / document_create: bestehende Spezial-Workflows im Widget
 * - llm: Chat mit angereichertem Kontext (nie ohne Datenbasis)
 */
export async function processAtlasTurn(
  message: string,
  options?: ProcessAtlasTurnOptions,
): Promise<AtlasTurnResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const pageBlock = options?.pageContext ? formatPageContextBlock(options.pageContext) : null;

  if (isCapabilityListQuery(message)) {
    const granted = await loadGrantedCapabilityKeys(supabase);
    const allowed = filterCapabilitiesByPermissions(visibleCapabilities(), granted);
    return {
      ok: true,
      mode: "direct",
      text: [formatWhatCanAtlasDo(allowed), pageBlock].filter(Boolean).join("\n\n---\n\n"),
      atlasActions: navigationEntriesToActions(
        allowed
          .slice(0, 6)
          .map((c) => ({ label: c.label, path: c.path, keywords: c.keywords, hint: c.hint })),
      ),
    };
  }

  const followUp = resolvePendingFollowUp(
    options?.pendingFollowUp,
    options?.lastAssistantText,
  );

  if (followUp && isAtlasRejection(message)) {
    return { ok: true, mode: "direct", text: followUpRejectionMessage(), followUp: null };
  }

  if (followUp && isAtlasAffirmation(message)) {
    if (followUp.kind === "dunning_create" && followUp.customerName) {
      return {
        ok: true,
        mode: "dunning",
        intent: {
          kind: "create",
          customerName: followUp.customerName,
          customerId: followUp.customerId,
          level: followUp.dunningLevel,
        },
      };
    }
    if (
      followUp.kind === "document_send" &&
      followUp.customerId &&
      followUp.documentId &&
      (followUp.documentType === "invoice" ||
        followUp.documentType === "offer" ||
        followUp.documentType === "order")
    ) {
      return {
        ok: true,
        mode: "document_send",
        intent: {
          customerId: followUp.customerId,
          customerName: followUp.customerName,
          documentType: followUp.documentType,
          documentId: followUp.documentId,
          documentNumber: followUp.documentNumber,
        },
      };
    }
    const synthetic = followUpToSyntheticMessage(followUp);
    if (synthetic) {
      return { ok: true, mode: "document_create", syntheticMessage: synthetic };
    }
  }

  const numberedFollowUp = resolveNumberedFollowUp(message, options?.lastAssistantText);
  if (numberedFollowUp?.kind === "dunning_create" && numberedFollowUp.customerName) {
    return {
      ok: true,
      mode: "dunning",
      intent: {
        kind: "create",
        customerName: numberedFollowUp.customerName,
        level: numberedFollowUp.dunningLevel,
      },
      cancelDocumentTask: shouldCancelDocumentTask(
        { kind: "dunning_create", domains: ["dunning"], confidence: 1, source: "heuristic" },
        Boolean(options?.activeDocumentTask),
        message,
      ),
    };
  }

  const dunningIntent = detectDunningIntent(message);
  if (dunningIntent?.kind === "create") {
    const briefingItems = options?.lastAssistantText
      ? parseNumberedBriefingItems(options.lastAssistantText)
      : [];
    const customerName =
      dunningIntent.customerName ??
      briefingItems.find((item) =>
        message.toLowerCase().includes(item.customerName.toLowerCase().slice(0, 12)),
      )?.customerName;
    if (customerName) {
      const level =
        dunningIntent.level ??
        briefingItems.find(
          (item) => item.customerName.toLowerCase() === customerName.toLowerCase(),
        )?.dunningLevel;
      return {
        ok: true,
        mode: "dunning",
        intent: { kind: "create", customerName, level },
        cancelDocumentTask: shouldCancelDocumentTask(
          { kind: "dunning_create", domains: ["dunning"], confidence: 1, source: "heuristic" },
          Boolean(options?.activeDocumentTask),
          message,
        ),
      };
    }
  }

  const shortcut = options?.shortcutId ? getAtlasShortcut(options.shortcutId) : undefined;
  let intent = shortcut
    ? {
        ...shortcutToClassifiedIntent(shortcut),
        documentType: shortcut.documentType,
      }
    : await resolveAtlasIntent(message, {
        activeDocumentTask: options?.activeDocumentTask,
      });
  const pageDomain = options?.pageContext
    ? domainForPathname(options.pageContext.pathname)
    : undefined;
  if (intent.kind === "research") {
    intent = {
      ...intent,
      domains: refineResearchDomainsForPage(intent.domains, pageDomain),
    };
  }
  const cancelDocumentTask = shortcut
    ? Boolean(options?.activeDocumentTask)
    : shouldCancelDocumentTask(intent, Boolean(options?.activeDocumentTask), message);

  if (intent.kind === "dunning_create") {
    const dunningIntent = detectDunningIntent(message);
    const level = intent.dunningLevel ?? dunningIntent?.level;
    const customerName = intent.customerName ?? dunningIntent?.customerName;
    if (customerName) {
      return {
        ok: true,
        mode: "dunning",
        intent: { kind: "create", customerName, level },
        cancelDocumentTask,
      };
    }
    if (dunningIntent?.kind === "create") {
      return { ok: true, mode: "dunning", intent: dunningIntent, cancelDocumentTask };
    }
  }

  if (intent.kind === "document_create") {
    const synthetic = buildDocumentSyntheticMessage(intent, message);
    return { ok: true, mode: "document_create", syntheticMessage: synthetic, cancelDocumentTask };
  }

  if (intent.kind === "contact_lookup") {
    const lookupMessage = intent.contactQuery ? `Kontakt von ${intent.contactQuery}` : message;
    const lookup = await lookupAtlasContactsFromMessage(supabase, tenantId, lookupMessage);
    if (lookup) {
      return { ok: true, mode: "direct", text: lookup.briefing, cancelDocumentTask };
    }
  }

  if (intent.kind === "contact_directory") {
    const briefing = await buildAtlasContactDirectoryBriefing(supabase, tenantId);
    return { ok: true, mode: "direct", text: briefing, cancelDocumentTask };
  }

  const tools = selectAtlasTools(message);
  const analyticsIntent = detectAtlasAnalyticsIntent(message);
  if (analyticsIntent && (tools.some((t) => t.id === "analytics") || analyticsIntent)) {
    const count = await countAtlasAnalytics(supabase, tenantId, analyticsIntent.kind);
    if (count !== null) {
      return {
        ok: true,
        mode: "direct",
        text: [formatAnalyticsAnswer(analyticsIntent.kind, count), pageBlock].filter(Boolean).join("\n\n---\n\n"),
        cancelDocumentTask,
      };
    }
  }

  const named = extractNamedEntityQuery(message);
  if (named) {
    const resolved =
      named.kind === "lead"
        ? await resolveLeadByName(supabase, named.query)
        : named.kind === "note"
          ? await resolveNoteByTitle(supabase, named.query)
          : named.kind === "invoice"
            ? await resolveInvoiceByNumber(supabase, tenantId, undefined, named.query)
            : named.kind === "file"
              ? await resolveDocumentByTitle(supabase, named.query)
              : await resolveProjectByName(supabase, tenantId, named.query);
    if (resolved.status !== "skipped") {
      return {
        ok: true,
        mode: "direct",
        text: [formatEntityResolveBriefing(named.kind, named.query, resolved), pageBlock]
          .filter(Boolean)
          .join("\n\n---\n\n"),
        atlasActions: entityResolveToActions(named.kind, resolved),
        cancelDocumentTask,
      };
    }
  }

  const dialogCreate = detectAtlasDialogCreate(message);
  if (dialogCreate) {
    return {
      ok: true,
      mode: "direct",
      text: [
        `Ich öffne „${dialogCreate.label}“. Bitte prüfen und selbst speichern — ich lege nichts automatisch an.`,
        pageBlock,
      ]
        .filter(Boolean)
        .join("\n\n---\n\n"),
      atlasActions: [atlasDialogCreateToAction(dialogCreate)],
      cancelDocumentTask,
    };
  }

  if (intent.kind === "navigation") {
    const query = intent.navigationQuery ?? message;
    const howTo = /(wie\s+(lege|erstelle|finde|öffne|oeffne)|how\s+(do|can)\s+i)/i.test(message);
    const entries = searchAtlasNavigation(query, 5);
    const helpCaps = howTo ? searchAtlasCapabilities(query, 2) : [];
    const autoSection =
      /(automation|workflow|n8n|node)/i.test(message) ? await buildAtlasAutomationsSection() : null;
    const helpText = helpCaps
      .map((c) => [`**${c.label}**`, c.hint, ...c.steps.map((step, i) => `${i + 1}. ${step}`)].join("\n"))
      .join("\n\n");
    const navText = [helpText, formatNavigationBriefing(entries), pageBlock, autoSection]
      .filter(Boolean)
      .join("\n\n---\n\n");
    return {
      ok: true,
      mode: "direct",
      text: navText,
      atlasActions: navigationEntriesToActions(entries),
      cancelDocumentTask,
    };
  }

  if (isTitleSearchQuery(message)) {
    const query = extractTitleSearchQuery(message) || message;
    const { data: notes } = await supabase
      .schema("notes")
      .from("notes")
      .select("id, title")
      .order("updated_at", { ascending: false })
      .limit(20);
    const { data: mails } = await supabase
      .schema("mail")
      .from("email_messages")
      .select("id, subject")
      .eq("is_draft", false)
      .order("received_at", { ascending: false })
      .limit(20);
    const { data: docs } = await supabase
      .schema("core")
      .from("documents")
      .select("id, title")
      .order("created_at", { ascending: false })
      .limit(20);
    const hits = rankTitleHits(query, [
      ...((notes ?? []) as { id: string; title: string | null }[]).map((n) => ({
        source: "notes" as const,
        id: n.id,
        title: n.title ?? "",
      })),
      ...((mails ?? []) as { id: string; subject: string | null }[]).map((m) => ({
        source: "mail" as const,
        id: m.id,
        title: m.subject ?? "",
      })),
      ...((docs ?? []) as { id: string; title: string | null }[]).map((d) => ({
        source: "files" as const,
        id: d.id,
        title: d.title ?? "",
      })),
    ]);
    return {
      ok: true,
      mode: "direct",
      text: [formatTitleSearchBriefing(query, hits), pageBlock].filter(Boolean).join("\n\n---\n\n"),
      atlasActions: hits.slice(0, 5).map((hit) => ({
        id: `title:${hit.source}:${hit.id}`,
        label: hit.title || hit.source,
        followUp: {
          kind: "navigate",
          label: hit.title || hit.source,
          path:
            hit.source === "notes"
              ? Routes.notes.note(hit.id)
              : hit.source === "mail"
                ? Routes.mail.root
                : Routes.documentsPlatform.document(hit.id),
        },
      })),
      cancelDocumentTask,
    };
  }

  if (intent.kind === "research") {
    const briefing = await getAtlasBriefing({ domains: intent.domains });
    if (briefing.ok) {
      let text = briefing.briefing;
      if (/(automation|workflow)/i.test(message)) {
        const auto = await buildAtlasAutomationsSection();
        text = `${text}\n\n---\n\n${auto}`;
      }
      const notificationSourceId = crypto.randomUUID();
      try {
        await notifyAtlasResearchDone(supabase, {
          tenantId,
          userId: user.id,
          sourceId: notificationSourceId,
        });
      } catch {
        /* Glocke darf die Antwort nicht blockieren */
      }
      return {
        ok: true,
        mode: "direct",
        text: [text, pageBlock].filter(Boolean).join("\n\n---\n\n"),
        followUp: briefing.followUp,
        atlasActions: briefing.atlasActions,
        cancelDocumentTask,
        intentKind: "research",
        notificationSourceId,
      };
    }
    return { ok: false, error: briefing.error };
  }

  const context = await buildAtlasChatContext(supabase, tenantId, message);
  const extras = [pageBlock, options?.lastEntityLabel ? `LETZTE ENTITÄT: ${options.lastEntityLabel}` : null]
    .filter(Boolean)
    .join("\n\n");
  return {
    ok: true,
    mode: "llm",
    contextHint: [context, extras].filter(Boolean).join("\n\n"),
    cancelDocumentTask,
  };
}

async function loadGrantedCapabilityKeys(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<Set<string>> {
  const keys = [...new Set(ATLAS_CAPABILITIES.flatMap((c) => c.permissionKeys))];
  const granted = new Set<string>();
  await Promise.all(
    keys.map(async (key) => {
      if (await hasPermission(supabase, key)) granted.add(key);
    }),
  );
  return granted;
}

function buildDocumentSyntheticMessage(intent: AtlasClassifiedIntent, message: string): string {
  if (!intent.documentType) return message;
  const withCustomer: Record<string, string> = {
    offer: "Erstelle Angebot für",
    invoice: "Erstelle Rechnung für",
    order: "Erstelle Auftrag für",
    credit_note: "Erstelle Gutschrift für",
  };
  const withoutCustomer: Record<string, string> = {
    offer: "Erstelle Angebot",
    invoice: "Erstelle Rechnung",
    order: "Erstelle Auftrag",
    credit_note: "Erstelle Gutschrift",
  };
  if (intent.customerName) {
    const verb = withCustomer[intent.documentType];
    return verb ? `${verb} ${intent.customerName}` : message;
  }
  return withoutCustomer[intent.documentType] ?? message;
}

/** Erweiterter Kontext für /api/ai/chat (Kontakte + Automatisierung bei Bedarf). */
export async function buildFullAtlasChatContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  userText: string,
): Promise<string | null> {
  const parts: string[] = [];
  const base = await buildAtlasChatContext(supabase, tenantId, userText);
  if (base) parts.push(base);

  const lookup = await lookupAtlasContactsFromMessage(supabase, tenantId, userText);
  if (lookup?.hits.length) {
    parts.push(formatContactContextBlock(lookup.hits));
  }

  if (/(automation|workflow|n8n|node-?red)/i.test(userText)) {
    parts.push(await buildAtlasAutomationsSection());
  }

  const nav = searchAtlasNavigation(userText, 3);
  if (nav.length > 0 && /(einstellung|setting|wo|wie)/i.test(userText)) {
    parts.push(
      "NAVIGATION:\n" + nav.map((n) => `- ${n.label}: ${n.path} — ${n.hint}`).join("\n"),
    );
  }

  if (parts.length === 0) {
    parts.push(
      "FIRMEN-ASSISTENT: Atlas kann Finanzen, Projekte, Kontakte, Personal, Lager, Mail, Aufgaben, Automatisierungen und Einstellungen recherchieren. Bitte konkret nachfragen.",
    );
  }

  return parts.join("\n\n");
}
