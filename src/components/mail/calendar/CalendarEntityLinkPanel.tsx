"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { NotebookPen } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createBrowserSupabase } from "@/lib/database/browser";
import { entityLinkKey, resolveEntityLinkDisplayLabel } from "@/lib/mail/entity-link-label";
import { Routes } from "@/lib/routes";
import { calendarEntityHref } from "@/lib/mail/calendar-entity-href";
import { Badge } from "@/components/ui/badge";
import { LinkPickerPopover } from "@/components/ui/link-picker-popover";

/**
 * Verknuepfungen fuer Kalender-Termine (Projekt, Kunde, Bautagebuch-Eintrag, …).
 * Schlanker als Mail-EntityLinkPanel: kein link_role / keine Suggestions.
 */

export type CalendarEntityLink = {
  id: string;
  entity_type: string;
  entity_id: string;
  entity_label?: string | null;
};

const LINKABLE_TYPES = [
  "project",
  "customer",
  "supplier",
  "lead",
  "task",
  "ticket",
  "project_site_log_entry",
] as const;

const ENTITY_LABEL_KEY: Record<string, string> = {
  customer: "mail.entity.customer",
  supplier: "mail.entity.supplier",
  lead: "mail.entity.lead",
  project: "mail.entity.project",
  task: "mail.entity.task",
  ticket: "mail.entity.ticket",
  project_site_log_entry: "mail.entity.siteLogEntry",
};

type SearchResult = { entity_id: string; label: string; number_value: string | null };

export function CalendarEntityLinkPanel({
  eventId,
  links,
  onChanged,
}: {
  eventId: string;
  links: CalendarEntityLink[];
  onChanged: (links: CalendarEntityLink[]) => void;
}) {
  const { t } = useI18n();
  const [labels, setLabels] = useState<Map<string, string>>(new Map());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [entityType, setEntityType] = useState<string>("project");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);

  const supabase = useMemo(() => createBrowserSupabase(), []);
  const typeOptions = useMemo(
    () => LINKABLE_TYPES.map((type) => ({ value: type, label: t(ENTITY_LABEL_KEY[type] ?? type) })),
    [t],
  );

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

  useEffect(() => {
    if (!pickerOpen) return;
    const timer = setTimeout(() => {
      void supabase
        .schema("mail")
        .rpc("search_link_targets", { p_entity_type: entityType, p_query: query, p_limit: 50 })
        .then(({ data }) => setResults((data as SearchResult[]) ?? []));
    }, 250);
    return () => clearTimeout(timer);
  }, [pickerOpen, entityType, query, supabase]);

  const refreshLinks = async () => {
    const res = await fetch(`/api/calendar/events/${eventId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { links?: CalendarEntityLink[] };
    onChanged(data.links ?? []);
  };

  const addLink = async (entityId: string) => {
    setBusy(true);
    try {
      await fetch("/api/calendar/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eventId, entityType, entityId }),
      });
      setPickerOpen(false);
      setQuery("");
      await refreshLinks();
    } finally {
      setBusy(false);
    }
  };

  const removeLink = async (linkId: string) => {
    setBusy(true);
    try {
      await fetch("/api/calendar/link", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eventId, linkId }),
      });
      await refreshLinks();
    } finally {
      setBusy(false);
    }
  };

  const entityLabel = (type: string) => (ENTITY_LABEL_KEY[type] ? t(ENTITY_LABEL_KEY[type]) : type);

  const projectLink = links.find((l) => l.entity_type === "project");
  const projectHref = projectLink
    ? Routes.projects.project(projectLink.entity_id)
    : null;

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-foreground">
        {t("mail.calendar.links")}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {links.map((link) => {
          const href = calendarEntityHref(link.entity_type, link.entity_id);
          const label = resolveEntityLinkDisplayLabel({
            entityType: link.entity_type,
            entityId: link.entity_id,
            entityLabel: link.entity_label,
            labelByKey: labels,
          });
          return (
            <Badge key={link.id} variant="secondary" className="gap-1 pr-1">
              <span className="text-[10px] uppercase opacity-70">{entityLabel(link.entity_type)}</span>
              {href ? (
                <Link href={href} className="underline-offset-2 hover:underline">
                  {label}
                </Link>
              ) : (
                label
              )}
              <button
                type="button"
                className="ml-0.5 rounded-full px-1 hover:bg-black/10"
                title={t("mail.links.unlink")}
                disabled={busy}
                onClick={() => void removeLink(link.id)}
              >
                ×
              </button>
            </Badge>
          );
        })}

        <LinkPickerPopover
          open={pickerOpen}
          onOpenChange={(next) => {
            setPickerOpen(next);
            if (!next) setQuery("");
          }}
          triggerLabel={`+ ${t("mail.links.add")}`}
          triggerDisabled={busy}
          typeAriaLabel={t("mail.links.title")}
          typeValue={entityType}
          onTypeChange={setEntityType}
          typeOptions={typeOptions}
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder={t("mail.links.searchPlaceholder")}
          results={results.map((result) => ({
            id: result.entity_id,
            label: result.label,
            secondary:
              result.number_value && result.number_value !== result.label ? result.number_value : null,
          }))}
          onSelectResult={(id) => void addLink(id)}
          emptyLabel={t("mail.links.noResults")}
        />
      </div>

      {projectHref ? (
        <a
          href={projectHref}
          className="inline-flex h-7 items-center gap-1.5 rounded-[min(var(--radius-md),12px)] border border-border bg-card px-3 text-[0.8rem] font-medium text-card-foreground hover:bg-muted"
        >
          <NotebookPen className="size-3.5" />
          {t("mail.calendar.openSiteLogHint")}
        </a>
      ) : (
        <p className="text-xs text-muted-foreground">{t("mail.calendar.linkProjectForSiteLog")}</p>
      )}
    </div>
  );
}
