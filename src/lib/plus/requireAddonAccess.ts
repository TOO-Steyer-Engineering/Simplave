/**
 * Früher: Freischaltung je Zusatzmodul (Marktplatz/Lizenz). Seit Open Source sind alle Module
 * für jeden Mandanten frei; Zugriff regeln Rollen und Rechte. Die Funktionen bleiben als
 * stabile Schnittstelle für bestehende Aufrufer.
 */

import type { createClient } from "@/lib/database/server";

export async function hasAddonAccess(
  _addonId: string,
  _supabase?: Awaited<ReturnType<typeof createClient>>,
): Promise<boolean> {
  return true;
}

export async function requireAddonAccess(_addonId: string, _redirectTo?: string): Promise<void> {
  return;
}
