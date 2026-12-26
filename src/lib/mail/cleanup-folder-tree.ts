/**
 * Baut aus der flachen Mail-Ordnerliste den Baum fuer das Aufräumen-Panel.
 * Verwaiste Eltern und Zyklen landen an der Wurzel, damit kein Ordner verschwindet.
 */
import type { MailFolder } from "@/lib/mail/types";

export type MailCleanupFolderNode = {
  folder: MailFolder;
  children: MailCleanupFolderNode[];
  depth: number;
};

function compareFolders(a: MailFolder, b: MailFolder): number {
  if (a.role === "inbox" && b.role !== "inbox") return -1;
  if (b.role === "inbox" && a.role !== "inbox") return 1;
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

function setDepth(node: MailCleanupFolderNode, depth: number): void {
  node.depth = depth;
  node.children.sort((a, b) => compareFolders(a.folder, b.folder));
  for (const child of node.children) setDepth(child, depth + 1);
}

function wouldCycle(childId: string, parentId: string, parentById: Map<string, string | null>): boolean {
  let current: string | null | undefined = parentId;
  const seen = new Set<string>();
  while (current) {
    if (current === childId) return true;
    if (seen.has(current)) return true;
    seen.add(current);
    current = parentById.get(current);
  }
  return false;
}

export function buildMailCleanupFolderTree(folders: MailFolder[]): MailCleanupFolderNode[] {
  const nodes = new Map<string, MailCleanupFolderNode>();
  const parentById = new Map<string, string | null>();

  for (const folder of folders) {
    parentById.set(folder.id, folder.parent_id);
    nodes.set(folder.id, { folder, children: [], depth: 0 });
  }

  const roots: MailCleanupFolderNode[] = [];
  const sorted = [...folders].sort(compareFolders);

  for (const folder of sorted) {
    const node = nodes.get(folder.id);
    if (!node) continue;
    const parentId = folder.parent_id;
    const parent = parentId ? nodes.get(parentId) : undefined;
    if (parent && parentId && !wouldCycle(folder.id, parentId, parentById)) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  for (const root of roots) setDepth(root, 0);

  return roots;
}

export function flattenVisibleCleanupFolders(
  roots: MailCleanupFolderNode[],
  collapsedIds: ReadonlySet<string>,
): MailCleanupFolderNode[] {
  const visible: MailCleanupFolderNode[] = [];

  const walk = (nodes: MailCleanupFolderNode[]) => {
    for (const node of nodes) {
      visible.push(node);
      if (collapsedIds.has(node.folder.id)) continue;
      walk(node.children);
    }
  };

  walk(roots);
  return visible;
}
