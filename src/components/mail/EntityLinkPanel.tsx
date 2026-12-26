"use client";

import { useEffect, useMemo, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createBrowserSupabase } from "@/lib/database/browser";
import { entityLinkKey, resolveEntityLinkDisplayLabel } from "@/lib/mail/entity-link-label";
import type { RichLinkTarget } from "@/lib/mail/link-targets";
import type { MailEntityLink } from "@/lib/mail/types";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

import { MailLinkChip } from "./MailLinkChip";
import { MAIL_LINK_ENTITY_LABEL_KEY, MailLinkPicker } from "./MailLinkPicker";

/**
 * Verknuepfungs-Panel: aktive Links und Vorschlaege (Auto-Linking) als Chips mit Info-Karte;
 * „Verknüpfen mit…“ (MailLinkPicker) mit Reitern, Details und Filter nach dem verknuepften Kunden.
 */

const DETAIL_TYPES = new Set(["customer", "order", "offer", "invoice", "project"]);

export function EntityLinkPanel({
  messageId,
  links,
  onChanged,
  className,
}: {
  messageId: string;
  links: MailEntityLink[];
  onChanged: (links: MailEntityLink[]) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const [labels, setLabels] = useState<Map<string, string>>(new Map());
  const [details, setDetails] = useState<Map<string, RichLinkTarget>>(new Map());

  const supabase = useMemo(() => createBrowserSupabase(), []);

  useEffect(() => {
    if (links.length === 0) {
      setLabels(new Map());
      return;
    }
    if (links.every((link) => Boolean(link.entity_label?.trim()))) return;
    const payload = links.map((l) => ({ entity_type: l.entity_type, entity_id: l.entity_id }));
    void supabase
      .schema("mail")
      .rpc("resolve_link_labels", { p_links: payload })
      .then(({ data, error }) => {
        if (error || !data) return;
        const map = new Map<string, string>();
        for (const row of (data as Array<{ entity_type: string; entity_id: string; label: string }>) ?? []) {
          if (!row?.label) continue;
          map.set(entityLinkKey(row.entity_type, String(row.entity_id)), row.label);
        }
        setLabels(map);
      });
  }, [links, supabase]);

  // Eckdaten der verknüpften Kunden/Belege/Projekte für Chips und Info-Karte.
  useEffect(() => {
    const byType = new Map<string, string[]>();
    for (const link of links) {
      if (!DETAIL_TYPES.has(link.entity_type)) continue;
      byType.set(link.entity_type, [...(byType.get(link.entity_type) ?? []), link.entity_id]);
    }
    if (byType.size === 0) {
      setDetails(new Map());
      return;
    }
    let cancelled = false;
    void Promise.all(
      [...byType].map(async ([entityType, ids]) => {
        const { data } = await supabase.schema("mail").rpc("search_link_targets_rich", {
          p_entity_type: entityType,
          p_query: "",
          p_limit: 100,
          p_ids: ids,
        });
        return ((data as RichLinkTarget[] | null) ?? []).map((row) => [entityLinkKey(entityType, row.entity_id), row] as const);
      }),
    ).then((parts) => {
      if (!cancelled) setDetails(new Map(parts.flat()));
    });
    return () => {
      cancelled = true;
    };
  }, [links, supabase]);

  const refreshLinks = async () => {
    const res = await fetch(`/api/mail/messages/${messageId}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { links: MailEntityLink[] };
      onChanged(data.links);
    }
  };

  const addLink = async (entityType: string, entityId: string) => {
    const hasPrimary = links.some((l) => l.link_role === "primary" && !l.is_suggestion);
    const res = await fetch("/api/mail/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        messageId,
        entityType,
        entityId,
        linkRole: hasPrimary ? "secondary" : "primary",
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { copyWarning?: boolean };
      if (data.copyWarning) {
        appToast.error(t("mail.copyToProjectFailed"));
      }
    }
    await refreshLinks();
  };

  const removeLink = async (linkId: string) => {
    await fetch("/api/mail/link", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messageId, linkId }),
    });
    await refreshLinks();
  };

  const entityLabel = (type: string) =>
    MAIL_LINK_ENTITY_LABEL_KEY[type] ? t(MAIL_LINK_ENTITY_LABEL_KEY[type]) : type;

  const activeLinks = links.filter((link) => !link.is_suggestion);
  const linkedKeys = new Set(activeLinks.map((link) => `${link.entity_type}:${link.entity_id}`));
  const customerLink = activeLinks.find((link) => link.entity_type === "customer") ?? null;
  const customerDetail = customerLink ? details.get(entityLinkKey("customer", customerLink.entity_id)) : undefined;
  const linkedCustomer = customerLink
    ? {
        id: customerLink.entity_id,
        name:
          customerDetail?.label ??
          resolveEntityLinkDisplayLabel({
            entityType: "customer",
            entityId: customerLink.entity_id,
            entityLabel: customerLink.entity_label,
            labelByKey: labels,
          }),
        number: customerDetail?.number_value ?? null,
      }
    : null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {links.map((link) => (
        <MailLinkChip
          key={link.id}
          entityType={link.entity_type}
          entityId={link.entity_id}
          typeLabel={entityLabel(link.entity_type)}
          label={resolveEntityLinkDisplayLabel({
            entityType: link.entity_type,
            entityId: link.entity_id,
            entityLabel: link.entity_label,
            labelByKey: labels,
          })}
          detail={details.get(entityLinkKey(link.entity_type, link.entity_id)) ?? null}
          variant={link.is_suggestion ? "outline" : link.link_role === "primary" ? "default" : "secondary"}
          suggestion={link.is_suggestion}
          onUnlink={() => void removeLink(link.id)}
        />
      ))}

      <MailLinkPicker
        messageId={messageId}
        linkedKeys={linkedKeys}
        linkedCustomer={linkedCustomer}
        onSelect={addLink}
      />
    </div>
  );
}
