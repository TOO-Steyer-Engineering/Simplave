const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPlanningProjectUuid(value: string): boolean {
  return UUID_RE.test((value || "").trim());
}

export function resolvePlanningSelectedProject(args: {
  projectIdParam: string;
  accessibleProjectIds: readonly string[];
  fallbackProjectId: string | undefined;
}): { selectedProjectId: string; hasNoProject: boolean } {
  const projectIdParam = args.projectIdParam === "undefined" ? "" : args.projectIdParam.trim();
  const paramAccessible =
    isPlanningProjectUuid(projectIdParam) && args.accessibleProjectIds.includes(projectIdParam);
  const selectedProjectId = paramAccessible ? projectIdParam : args.fallbackProjectId ?? "";
  return { selectedProjectId, hasNoProject: !selectedProjectId };
}

/** Leerer oder ungültiger Kontext wird als null an die Kalender-RPC gegeben. */
export function toPlanningRpcProjectId(selectedProjectId: string): string | null {
  return isPlanningProjectUuid(selectedProjectId) ? selectedProjectId : null;
}

/**
 * Projekt-Detail-Kalender: nur Einträge dieses Projekts.
 * Abwesenheit/Krank (project_id null) und fremde Projekte bleiben draußen.
 */
export function filterPlanningEntriesForProjectScope<T extends { project_id?: string | null }>(
  entries: readonly T[],
  projectId: string,
): T[] {
  if (!isPlanningProjectUuid(projectId)) return [...entries];
  return entries.filter((e) => e.project_id === projectId);
}

/**
 * Projekt-Detail-Kalender: nur Zeilen von Projektmitgliedern.
 * Die RPC liefert bei Mode ALL alle aktiven Personen inkl. is_member-Flag.
 */
export function filterPlanningPeopleForProjectScope<T extends { is_member: boolean }>(
  people: readonly T[],
  projectId: string,
): T[] {
  if (!isPlanningProjectUuid(projectId)) return [...people];
  return people.filter((p) => p.is_member);
}
