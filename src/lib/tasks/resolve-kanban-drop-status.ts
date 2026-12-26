export function resolveKanbanDropStatus(
  overId: string | null | undefined,
  tasks: { id: string; status: string }[],
  catalogKeys: readonly string[],
  containerId?: string | null,
): string | null {
  const keys = new Set(catalogKeys);
  if (overId && keys.has(overId)) return overId;
  if (overId) {
    const hit = tasks.find((task) => task.id === overId);
    if (hit && keys.has(hit.status)) return hit.status;
  }
  if (containerId && keys.has(containerId)) return containerId;
  return null;
}
