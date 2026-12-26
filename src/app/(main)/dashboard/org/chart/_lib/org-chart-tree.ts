import {
  ORG_CHART_NO_DEPARTMENT_ID,
  type OrgChartDepartment,
  type OrgChartPerson,
  type OrgTreeNode,
} from "./org-chart-types";

/**
 * Baut den Abteilungsbaum. Pure Funktion, zyklussicher:
 * - Roots = Abteilungen ohne (oder mit unbekanntem) Parent.
 * - Abteilungen, die nur über einen Zyklus erreichbar wären, werden als
 *   zusätzliche Roots aufgenommen (stabil nach Name sortiert).
 * - Aktive Mitarbeiter ohne (gültige) Abteilung landen im Pseudo-Knoten
 *   „Ohne Abteilung" (id = ORG_CHART_NO_DEPARTMENT_ID, Label setzt die UI).
 */
export function buildOrgTree(
  departments: OrgChartDepartment[],
  people: OrgChartPerson[],
): OrgTreeNode[] {
  const departmentIds = new Set(departments.map((d) => d.id));
  const personById = new Map(people.map((p) => [p.id, p]));

  const peopleByDepartment = new Map<string, OrgChartPerson[]>();
  const withoutDepartment: OrgChartPerson[] = [];
  for (const person of people) {
    if (person.departmentId && departmentIds.has(person.departmentId)) {
      const list = peopleByDepartment.get(person.departmentId) ?? [];
      list.push(person);
      peopleByDepartment.set(person.departmentId, list);
    } else {
      withoutDepartment.push(person);
    }
  }

  const nodeById = new Map<string, OrgTreeNode>();
  for (const dept of departments) {
    const head = dept.headEmployeeId ? (personById.get(dept.headEmployeeId) ?? null) : null;
    const members = (peopleByDepartment.get(dept.id) ?? []).filter((p) => p.id !== head?.id);
    nodeById.set(dept.id, {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      isVirtual: false,
      head,
      members,
      children: [],
    });
  }

  const childrenByParent = new Map<string, OrgChartDepartment[]>();
  const rootDepartments: OrgChartDepartment[] = [];
  for (const dept of departments) {
    const parentId = dept.parentDepartmentId;
    if (parentId && departmentIds.has(parentId) && parentId !== dept.id) {
      const list = childrenByParent.get(parentId) ?? [];
      list.push(dept);
      childrenByParent.set(parentId, list);
    } else {
      rootDepartments.push(dept);
    }
  }

  const visited = new Set<string>();
  const attachChildren = (dept: OrgChartDepartment): OrgTreeNode => {
    visited.add(dept.id);
    const node = nodeById.get(dept.id)!;
    node.children = (childrenByParent.get(dept.id) ?? [])
      .filter((child) => !visited.has(child.id))
      .map(attachChildren);
    return node;
  };

  const roots = rootDepartments.map(attachChildren);

  // Nur über Zyklen erreichbare Abteilungen als zusätzliche Roots aufnehmen.
  for (const dept of departments) {
    if (!visited.has(dept.id)) roots.push(attachChildren(dept));
  }

  if (withoutDepartment.length > 0) {
    roots.push({
      id: ORG_CHART_NO_DEPARTMENT_ID,
      name: "",
      code: null,
      isVirtual: true,
      head: null,
      members: withoutDepartment,
      children: [],
    });
  }

  return roots;
}

/**
 * Reduziert den Baum auf ein Projekt: nur Personen mit Zuordnung zum Projekt
 * bleiben sichtbar; Abteilungen bleiben erhalten, wenn sie (nach Filterung)
 * Personen enthalten oder auf dem Vorfahrenpfad einer solchen Abteilung liegen.
 */
export function pruneTreeForProject(nodes: OrgTreeNode[], projectId: string): OrgTreeNode[] {
  const matches = (person: OrgChartPerson) =>
    person.projects.some((p) => p.projectId === projectId);

  const pruneNode = (node: OrgTreeNode): OrgTreeNode | null => {
    const children = node.children
      .map(pruneNode)
      .filter((child): child is OrgTreeNode => child !== null);
    const head = node.head && matches(node.head) ? node.head : null;
    const members = node.members.filter(matches);
    if (!head && members.length === 0 && children.length === 0) return null;
    return { ...node, head, members, children };
  };

  return nodes.map(pruneNode).filter((node): node is OrgTreeNode => node !== null);
}

/**
 * Ansprechpartner-Ansicht: jede Abteilungs-Box zeigt nur noch ihre Leitung.
 * Der Pseudo-Knoten „Ohne Abteilung" entfällt (er hat keine Leitung).
 */
export function reduceToContacts(nodes: OrgTreeNode[]): OrgTreeNode[] {
  return nodes
    .filter((node) => !node.isVirtual)
    .map((node) => ({
      ...node,
      members: [],
      children: reduceToContacts(node.children),
    }));
}

export type DepartmentSelectOption = {
  id: string;
  name: string;
  depth: number;
};

/**
 * Abteilungen in Baumreihenfolge für Selects/Menus.
 * `depth` steuert Einrückung (Parent-Select, Zuordnungs-Dropdown).
 */
export function listDepartmentsForSelect(
  departments: OrgChartDepartment[],
): DepartmentSelectOption[] {
  const roots = buildOrgTree(departments, []);
  const options: DepartmentSelectOption[] = [];
  const walk = (nodes: OrgTreeNode[], depth: number) => {
    for (const node of nodes) {
      if (node.isVirtual) continue;
      options.push({ id: node.id, name: node.name, depth });
      walk(node.children, depth + 1);
    }
  };
  walk(roots, 0);
  return options;
}

/** Ids aller Nachfahren einer Abteilung (für den Parent-Select im Dialog). */
export function collectDescendantIds(
  departments: OrgChartDepartment[],
  departmentId: string,
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const dept of departments) {
    if (!dept.parentDepartmentId) continue;
    const list = childrenByParent.get(dept.parentDepartmentId) ?? [];
    list.push(dept.id);
    childrenByParent.set(dept.parentDepartmentId, list);
  }
  const result = new Set<string>();
  const queue = [departmentId];
  while (queue.length > 0) {
    const current = queue.pop()!;
    for (const childId of childrenByParent.get(current) ?? []) {
      if (result.has(childId)) continue;
      result.add(childId);
      queue.push(childId);
    }
  }
  return result;
}
