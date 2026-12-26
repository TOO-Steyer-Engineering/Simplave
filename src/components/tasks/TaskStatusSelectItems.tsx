"use client";

import { SelectItem } from "@/components/ui/select";
import {
  displayTaskStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";

type Props = {
  statuses: readonly TenantTaskStatusCatalogRow[];
  counts?: Record<string, number>;
  t: (key: string) => string;
};

export function TaskStatusSelectItems({ statuses, counts, t }: Props) {
  return statuses.map((row) => {
    const label = displayTaskStatusLabel(row.statusKey, statuses, t);
    const count = counts?.[row.statusKey] ?? 0;
    return (
      <SelectItem
        key={row.statusKey}
        value={row.statusKey}
        trailing={
          counts ? (
            <span className="tabular-nums text-xs text-muted-foreground">{count}</span>
          ) : undefined
        }
      >
        {label}
      </SelectItem>
    );
  });
}
