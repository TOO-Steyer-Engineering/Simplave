import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/database/server";
import { rankCandidates } from "./questions";
import { ANSWER_SKIP } from "./questions";
import type { ExtractedReceipt, ScanAnswers, ScanMatches, ScanResolved } from "./types";

function entityCodeNameLabel(row: { code: string | null; name: string | null }): string {
  return [row.code, row.name].filter(Boolean).join(" – ");
}

function withMatchCandidate(
  matches: ScanMatches,
  key: "projects" | "costCenters",
  id: string,
  label: string,
): ScanMatches {
  if (matches[key].some((c) => c.id === id)) return matches;
  return {
    ...matches,
    [key]: [{ id, label, score: 0 }, ...matches[key]],
  };
}

/** Fehlende Projekt-/Kostenstellen-Labels aus DB nachladen (Anzeige statt UUID). */
export async function hydrateScanAssignmentLabels(
  supabase: SupabaseClient,
  resolved: ScanResolved | null,
  matches: ScanMatches | null,
  answers?: ScanAnswers,
): Promise<{ resolved: ScanResolved | null; matches: ScanMatches | null }> {
  if (!matches) return { resolved, matches };

  const projectId =
    resolved?.projectId ??
    (answers?.project && answers.project !== ANSWER_SKIP ? answers.project : null);
  const costCenterId =
    resolved?.costCenterId ??
    (answers?.cost_center && answers.cost_center !== ANSWER_SKIP ? answers.cost_center : null);

  if (!projectId && !costCenterId) return { resolved, matches };

  let nextResolved = resolved;
  let nextMatches = matches;

  if (projectId) {
    let label =
      nextResolved?.projectLabel ??
      matches.projects.find((p) => p.id === projectId)?.label ??
      null;
    if (!label) {
      const { data } = await supabase
        .from("projects")
        .select("code, name")
        .eq("id", projectId)
        .maybeSingle();
      if (data) label = entityCodeNameLabel(data);
    }
    if (label) {
      if (nextResolved && (!nextResolved.projectLabel || nextResolved.projectId === projectId)) {
        nextResolved = {
          ...nextResolved,
          projectId: nextResolved.projectId ?? projectId,
          projectLabel: nextResolved.projectLabel ?? label,
        };
      }
      nextMatches = withMatchCandidate(nextMatches, "projects", projectId, label);
    }
  }

  if (costCenterId) {
    let label =
      nextResolved?.costCenterLabel ??
      matches.costCenters.find((c) => c.id === costCenterId)?.label ??
      null;
    if (!label) {
      const { data } = await supabase
        .from("cost_centers")
        .select("code, name")
        .eq("id", costCenterId)
        .maybeSingle();
      if (data) label = entityCodeNameLabel(data);
    }
    if (label) {
      if (nextResolved && (!nextResolved.costCenterLabel || nextResolved.costCenterId === costCenterId)) {
        nextResolved = {
          ...nextResolved,
          costCenterId: nextResolved.costCenterId ?? costCenterId,
          costCenterLabel: nextResolved.costCenterLabel ?? label,
        };
      }
      nextMatches = withMatchCandidate(nextMatches, "costCenters", costCenterId, label);
    }
  }

  return { resolved: nextResolved, matches: nextMatches };
}

/**
 * KI-Belegscan: Stammdaten-Matching. Lieferanten/Kunden/Projekte laufen über
 * den RLS-Session-Client (Finance-Rolle); Mitarbeiter über den Service-Client
 * (nur id + Name), da Finance-Benutzer nicht zwingend HR-Leserechte haben —
 * für die Personalzuordnung eines Belegs ist der Name ausreichend und
 * datensparsam.
 */
export async function buildScanMatches(
  supabase: SupabaseClient,
  tenantId: string,
  extracted: ExtractedReceipt
): Promise<ScanMatches> {
  const vendorQuery = extracted.vendorName.value;

  const [vendorsRes, customersRes, projectsRes, costCentersRes] = await Promise.all([
    supabase.schema("finance").from("vendors").select("id, name").limit(500),
    supabase.schema("finance").from("customers").select("id, name").limit(500),
    supabase.from("projects").select("id, code, name").eq("status", "ACTIVE").order("name").limit(100),
    supabase.from("cost_centers").select("id, code, name").order("name").limit(100),
  ]);

  let employees: { id: string; label: string }[] = [];
  try {
    const service = await createServiceRoleClient();
    const { data } = await service
      .from("hr_core_employees")
      .select("id, first_name, last_name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("last_name")
      .limit(200);
    employees = (data ?? []).map((e) => ({
      id: e.id as string,
      label: `${e.last_name}, ${e.first_name}`,
    }));
  } catch {
    employees = [];
  }

  const vendors = (vendorsRes.data ?? []).map((v) => ({ id: v.id as string, label: (v.name as string) ?? "" }));
  const customers = (customersRes.data ?? []).map((c) => ({ id: c.id as string, label: (c.name as string) ?? "" }));
  const projects = (projectsRes.data ?? []).map((p) => ({
    id: p.id as string,
    label: [p.code, p.name].filter(Boolean).join(" – "),
  }));
  const costCenters = (costCentersRes.data ?? []).map((cc) => ({
    id: cc.id as string,
    label: [cc.code, cc.name].filter(Boolean).join(" – "),
  }));

  // Projekt-/Personen-Hinweise aus den Modell-Notizen nutzen, sonst Auswahl anbieten.
  const hintText = extracted.notes ?? "";

  return {
    vendors: rankCandidates(vendorQuery, vendors),
    customers: rankCandidates(vendorQuery, customers),
    projects: hintText
      ? dedupeById([...rankCandidates(hintText, projects, 3), ...projects.slice(0, 8).map((p) => ({ ...p, score: 0 }))]).slice(0, 8)
      : projects.slice(0, 8).map((p) => ({ ...p, score: 0 })),
    employees: hintText
      ? dedupeById([...rankCandidates(hintText, employees, 3), ...employees.slice(0, 8).map((e) => ({ ...e, score: 0 }))]).slice(0, 8)
      : employees.slice(0, 8).map((e) => ({ ...e, score: 0 })),
    costCenters: costCenters.slice(0, 12).map((cc) => ({ ...cc, score: 0 })),
  };
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
