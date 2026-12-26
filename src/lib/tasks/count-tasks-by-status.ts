import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";

export function countTasksByStatus(
  tasks: readonly { status: string }[],
  catalog: readonly Pick<TenantTaskStatusCatalogRow, "statusKey">[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of catalog) {
    counts[row.statusKey] = 0;
  }
  for (const task of tasks) {
    counts[task.status] = (counts[task.status] ?? 0) + 1;
  }
  return counts;
}

export function formatOptionLabelWithCount(label: string, count: number): string {
  return `${label} (${count})`;
}

export function withFilterCounts<T extends { value: string; label: string }>(
  options: readonly T[],
  counts: Record<string, number>,
  total: number,
): Array<T & { count: number }> {
  return options.map((opt) => ({
    ...opt,
    count: opt.value === "" ? total : (counts[opt.value] ?? 0),
  }));
}
