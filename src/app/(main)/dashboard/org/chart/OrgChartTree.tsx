"use client";

import { cn } from "@/lib/utils";
import { OrgChartDepartmentBox } from "./OrgChartDepartmentBox";
import type { OrgChartDepartment, OrgTreeNode } from "./_lib/org-chart-types";

const connectorClass = "bg-[var(--shell-border-subtle)] dark:bg-[var(--shell-border-strong)]";

type SharedProps = {
  collapsedIds: Set<string>;
  canEdit: boolean;
  canOpenHr: boolean;
  departments: OrgChartDepartment[];
  onToggleCollapse: (id: string) => void;
  onEdit: (id: string) => void;
};

function TreeNode({ node, ...shared }: SharedProps & { node: OrgTreeNode }) {
  const collapsed = shared.collapsedIds.has(node.id);
  const showChildren = node.children.length > 0 && !collapsed;

  return (
    <div className="flex flex-col items-center">
      <OrgChartDepartmentBox
        node={node}
        collapsed={collapsed}
        canEdit={shared.canEdit}
        canOpenHr={shared.canOpenHr}
        departments={shared.departments}
        onToggleCollapse={shared.onToggleCollapse}
        onEdit={shared.onEdit}
      />
      {showChildren ? (
        <>
          <div className={cn("h-5 w-px", connectorClass)} aria-hidden />
          <ul className="flex items-start">
            {node.children.map((child, index) => (
              <li key={child.id} className="relative flex flex-col items-center px-3">
                {/* Horizontale Verbindungslinie: äußere Hälften des ersten/letzten Kinds bleiben leer. */}
                <div className="absolute inset-x-0 top-0 flex" aria-hidden>
                  <div className={cn("h-px flex-1", index > 0 && connectorClass)} />
                  <div
                    className={cn("h-px flex-1", index < node.children.length - 1 && connectorClass)}
                  />
                </div>
                <div className={cn("h-5 w-px", connectorClass)} aria-hidden />
                <TreeNode node={child} {...shared} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

export function OrgChartTree({ roots, ...shared }: SharedProps & { roots: OrgTreeNode[] }) {
  return (
    <div className="flex items-start gap-8 p-6">
      {roots.map((root) => (
        <TreeNode key={root.id} node={root} {...shared} />
      ))}
    </div>
  );
}
