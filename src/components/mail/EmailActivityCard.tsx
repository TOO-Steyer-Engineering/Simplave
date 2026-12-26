import Link from "next/link";

import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

/**
 * Wiederverwendbare E-Mail-Aktivitaet fuer Detailseiten (Projekt, Kunde, Ticket …):
 * zeigt die letzten verknuepften Nachrichten eines Geschaeftsobjekts.
 * Server Component — rendert nichts, wenn der Nutzer kein mail.read hat
 * oder keine Verknuepfungen existieren.
 */
export async function EmailActivityCard({
  entityType,
  entityId,
  limit = 5,
}: {
  entityType: string;
  entityId: string;
  limit?: number;
}) {
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["mail.read", "mail.write", "mail.manage"]))) {
    return null;
  }
  const { t } = await getServerTranslator();

  const { data: links } = await supabase
    .schema("mail")
    .from("email_entity_links")
    .select("message_id, created_at")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("is_suggestion", false)
    .is("unlinked_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  const messageIds = (links ?? []).map((l) => l.message_id);
  if (messageIds.length === 0) return null;

  const { data: messages } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, subject, from_address, from_name, direction, received_at, sent_at, snippet")
    .in("id", messageIds)
    .order("sort_at", { ascending: false });

  if (!messages || messages.length === 0) return null;

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium">{t("mail.activity.title")}</h3>
        <Link href={Routes.mail.root} className="text-xs text-muted-foreground hover:text-foreground">
          {t("mail.activity.openMail")}
        </Link>
      </div>
      <ul className="divide-y">
        {messages.map((message) => {
          const date = message.received_at ?? message.sent_at;
          return (
            <li key={message.id} className="py-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm">{message.subject || "—"}</span>
                {date ? (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(date).toLocaleDateString()}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {message.direction === "outbound" ? "→ " : "← "}
                {message.from_name ?? message.from_address}
                {message.snippet ? ` · ${message.snippet}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
