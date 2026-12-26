/**
 * Support Search Registry – strukturierte Suche (kein RAG/LLM).
 * Nutzt ausschließlich diese interne Registry. Keine Doku/Changelog-Quellen.
 * Alle Texte über i18n keys (support.registry.<id>.*).
 * Spec: tools/self-implementation_helpdesk-code-input.json
 */

export type SupportSearchSource = { type: "route"; value: string } | { type: "section"; value: string };

export interface SupportSearchAnswer {
  id: string;
  intent: string;
  title_i18n_key?: string;
  shortAnswerKey: string;
  pathStepsKeys: string[];
  notesKeys?: string[];
  deep_link: string;
  sources: SupportSearchSource[];
}

export interface SupportSearchRegistryEntry {
  id: string;
  keywords: string[];
  intent: string;
  answer_template: SupportSearchAnswer;
}

export const support_search_registry: SupportSearchRegistryEntry[] = [
  {
    id: "sr_vat_id_where",
    keywords: ["umsatzsteuer", "ust", "ustnr", "vat", "vat id", "uid", "mwst"],
    intent: "where_is_setting",
    answer_template: {
      id: "sr_vat_id_where",
      intent: "where_is_setting",
      title_i18n_key: "support.helper.answer.vat_id.title",
      shortAnswerKey: "support.registry.sr_vat_id_where.short_answer",
      pathStepsKeys: [
        "support.registry.sr_vat_id_where.path_steps_0",
        "support.registry.sr_vat_id_where.path_steps_1",
        "support.registry.sr_vat_id_where.path_steps_2",
      ],
      deep_link: "/company/legal-entities",
      sources: [
        { type: "route", value: "/company/legal-entities" },
        { type: "section", value: "legal_entity_tax_ids" },
      ],
    },
  },
  {
    id: "sr_commercial_register_where",
    keywords: [
      "handelsregister",
      "hrb",
      "registergericht",
      "firmenbuch",
      "firmenbuchnummer",
    ],
    intent: "where_is_setting",
    answer_template: {
      id: "sr_commercial_register_where",
      intent: "where_is_setting",
      shortAnswerKey: "support.registry.sr_commercial_register_where.short_answer",
      pathStepsKeys: [
        "support.registry.sr_commercial_register_where.path_steps_0",
        "support.registry.sr_commercial_register_where.path_steps_1",
        "support.registry.sr_commercial_register_where.path_steps_2",
      ],
      deep_link: "/company/legal-entities",
      sources: [
        { type: "route", value: "/company/legal-entities" },
        { type: "section", value: "legal_entity_identity" },
      ],
    },
  },
  {
    id: "sr_banking_where",
    keywords: [
      "bank",
      "iban",
      "bic",
      "bankverbindung",
      "kontodaten",
      "sepa",
      "gläubiger",
      "creditor",
    ],
    intent: "where_is_setting",
    answer_template: {
      id: "sr_banking_where",
      intent: "where_is_setting",
      shortAnswerKey: "support.registry.sr_banking_where.short_answer",
      pathStepsKeys: [
        "support.registry.sr_banking_where.path_steps_0",
        "support.registry.sr_banking_where.path_steps_1",
        "support.registry.sr_banking_where.path_steps_2",
      ],
      deep_link: "/company/banking",
      sources: [
        { type: "route", value: "/company/banking" },
        { type: "section", value: "bank_accounts" },
      ],
    },
  },
  {
    id: "sr_letterhead_where",
    keywords: [
      "briefpapier",
      "letterhead",
      "kopfzeile",
      "fußzeile",
      "logo",
      "farben",
      "branding",
    ],
    intent: "where_is_setting",
    answer_template: {
      id: "sr_letterhead_where",
      intent: "where_is_setting",
      shortAnswerKey: "support.registry.sr_letterhead_where.short_answer",
      pathStepsKeys: [
        "support.registry.sr_letterhead_where.path_steps_0",
        "support.registry.sr_letterhead_where.path_steps_1",
        "support.registry.sr_letterhead_where.path_steps_2",
      ],
      notesKeys: [
        "support.registry.sr_letterhead_where.notes_0",
        "support.registry.sr_letterhead_where.notes_1",
      ],
      deep_link: "/company/branding",
      sources: [
        { type: "route", value: "/company/branding" },
        { type: "route", value: "/settings/templates/library" },
      ],
    },
  },
  {
    id: "sr_email_settings_where",
    keywords: [
      "mail",
      "email",
      "smtp",
      "imap",
      "bcc",
      "reply-to",
      "reply to",
      "sync",
      "outbound",
      "inbound",
      "logging",
    ],
    intent: "where_is_setting",
    answer_template: {
      id: "sr_email_settings_where",
      intent: "where_is_setting",
      shortAnswerKey: "support.registry.sr_email_settings_where.short_answer",
      pathStepsKeys: [
        "support.registry.sr_email_settings_where.path_steps_0",
        "support.registry.sr_email_settings_where.path_steps_1",
      ],
      deep_link: "/settings/integrations/email",
      sources: [{ type: "route", value: "/settings/integrations/email" }],
    },
  },
];

function normalizeQuery(q: string): string[] {
  return q
    .toLowerCase()
    .trim()
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s+/)
    .filter(Boolean);
}

export function searchSupportRegistry(query: string): SupportSearchAnswer[] {
  const tokens = normalizeQuery(query);
  if (tokens.length === 0) return [];

  const results: SupportSearchAnswer[] = [];
  for (const entry of support_search_registry) {
    const matched = entry.keywords.some((kw) =>
      tokens.some((t) => t.includes(kw) || kw.includes(t))
    );
    if (matched) {
      results.push(entry.answer_template);
    }
  }
  return results;
}
