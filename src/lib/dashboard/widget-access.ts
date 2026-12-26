import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";

/** Laufzeit-Kontext für die Widget-Zugriffsprüfung. */
export type WidgetAccessContext = {
  supabase: SupabaseClient;
  tenantId: string | null;
  userId: string | null;
};

/**
 * Zugriffsanforderung eines Widgets.
 * `permissions` = ANY-of; leeres Array = für alle Mandanten-Nutzer erlaubt.
 * `availability` = optionale zusätzliche Bedingung (z. B. „hat Employee-Datensatz",
 * „Addon aktiv"), die NACH dem Permission-Gate greift.
 */
export type WidgetAccessSpec = {
  permissions: string[];
  availability?: (ctx: WidgetAccessContext) => Promise<boolean> | boolean;
};

/** Zentrale Gate-Funktion für Metric-, Panel- und interaktive Widgets. */
export async function isWidgetAllowed(
  ctx: WidgetAccessContext,
  spec: WidgetAccessSpec
): Promise<boolean> {
  if (spec.permissions.length > 0) {
    if (!(await hasAnyPermission(ctx.supabase, spec.permissions))) return false;
  }
  if (spec.availability) {
    if (!(await spec.availability(ctx))) return false;
  }
  return true;
}

/** Filtert eine Liste von Widget-Definitionen auf die erlaubten Einträge. */
export async function filterAllowed<T extends WidgetAccessSpec>(
  ctx: WidgetAccessContext,
  items: T[]
): Promise<T[]> {
  const out: T[] = [];
  for (const item of items) {
    if (await isWidgetAllowed(ctx, { permissions: item.permissions, availability: item.availability })) {
      out.push(item);
    }
  }
  return out;
}
