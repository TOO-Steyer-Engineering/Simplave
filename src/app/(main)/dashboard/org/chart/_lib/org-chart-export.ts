"use client";

import type { OrgChartPerson, OrgTreeNode } from "./org-chart-types";

/**
 * PNG-Export ohne Zusatzbibliothek: aus dem angezeigten Baum wird ein
 * eigenständiges SVG gebaut (feste, theme-unabhängige Farben, Initialen
 * statt Fotos — Cross-Origin-Bilder würden das Canvas "tainten") und
 * clientseitig über Canvas als PNG heruntergeladen.
 */

const BOX_WIDTH = 240;
const BOX_PADDING = 12;
const HEADER_HEIGHT = 24;
const ROW_GAP = 6;
const GAP_X = 24;
const GAP_Y = 48;
const AVATAR_RADIUS = 10;

const COLORS = {
  background: "#ffffff",
  boxFill: "#ffffff",
  boxStroke: "#d4d4d4",
  headFill: "#f5f5f5",
  connector: "#a3a3a3",
  textPrimary: "#171717",
  textSecondary: "#737373",
  avatarFill: "#e5e5e5",
  avatarText: "#404040",
} as const;

export type OrgChartSvgLabels = {
  head: string;
  withoutDepartment: string;
};

type LayoutNode = {
  node: OrgTreeNode;
  x: number;
  y: number;
  boxHeight: number;
  children: LayoutNode[];
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(value: string, maxChars: number): string {
  return value.length > maxChars ? `${value.slice(0, maxChars - 1)}…` : value;
}

function personSubline(person: OrgChartPerson): string | null {
  const codes = person.projects.map((p) => p.code?.trim() || p.name).filter(Boolean);
  const parts = [person.jobTitle?.trim(), codes.length > 0 ? codes.join(", ") : null].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

function personRowHeight(person: OrgChartPerson): number {
  return personSubline(person) ? 34 : 24;
}

function boxHeight(node: OrgTreeNode): number {
  let height = BOX_PADDING + HEADER_HEIGHT;
  if (node.head) height += personRowHeight(node.head) + ROW_GAP + 8;
  for (const member of node.members) height += personRowHeight(member) + ROW_GAP;
  return height + BOX_PADDING - (node.head || node.members.length > 0 ? ROW_GAP : 0);
}

function subtreeWidth(node: OrgTreeNode): number {
  if (node.children.length === 0) return BOX_WIDTH;
  const childrenWidth =
    node.children.reduce((sum, child) => sum + subtreeWidth(child), 0) +
    GAP_X * (node.children.length - 1);
  return Math.max(BOX_WIDTH, childrenWidth);
}

function buildLayout(
  nodes: OrgTreeNode[],
  levelHeights: number[],
  level: number,
  startX: number,
): LayoutNode[] {
  let cursorX = startX;
  const result: LayoutNode[] = [];
  for (const node of nodes) {
    const width = subtreeWidth(node);
    const children = buildLayout(node.children, levelHeights, level + 1, cursorX);
    const centerX =
      children.length > 0
        ? (children[0].x + children[children.length - 1].x) / 2
        : cursorX + width / 2 - BOX_WIDTH / 2;
    const y = levelHeights.slice(0, level).reduce((sum, h) => sum + h + GAP_Y, 0);
    result.push({
      node,
      x: children.length > 0 ? centerX : cursorX + (width - BOX_WIDTH) / 2,
      y,
      boxHeight: boxHeight(node),
      children,
    });
    cursorX += width + GAP_X;
  }
  return result;
}

function collectLevelHeights(nodes: OrgTreeNode[], level: number, heights: number[]): void {
  for (const node of nodes) {
    heights[level] = Math.max(heights[level] ?? 0, boxHeight(node));
    collectLevelHeights(node.children, level + 1, heights);
  }
}

function renderPersonRow(
  person: OrgChartPerson,
  x: number,
  y: number,
  roleLabel: string | null,
): { svg: string; height: number } {
  const subline = personSubline(person);
  const initials = `${person.firstName.charAt(0)}${person.lastName.charAt(0)}`.toUpperCase();
  const textX = x + AVATAR_RADIUS * 2 + 8;
  const maxNameChars = roleLabel ? 20 : 26;
  const name = truncate(`${person.firstName} ${person.lastName}`, maxNameChars);
  const parts: string[] = [];
  parts.push(
    `<circle cx="${x + AVATAR_RADIUS}" cy="${y + AVATAR_RADIUS + 1}" r="${AVATAR_RADIUS}" fill="${COLORS.avatarFill}"/>`,
    `<text x="${x + AVATAR_RADIUS}" y="${y + AVATAR_RADIUS + 4}" text-anchor="middle" font-size="8.5" fill="${COLORS.avatarText}">${escapeXml(initials)}</text>`,
    `<text x="${textX}" y="${y + 12}" font-size="11.5" font-weight="500" fill="${COLORS.textPrimary}">${escapeXml(name)}${
      roleLabel
        ? `<tspan font-size="9.5" font-weight="400" fill="${COLORS.textSecondary}"> · ${escapeXml(roleLabel)}</tspan>`
        : ""
    }</text>`,
  );
  if (subline) {
    parts.push(
      `<text x="${textX}" y="${y + 26}" font-size="10" fill="${COLORS.textSecondary}">${escapeXml(truncate(subline, 34))}</text>`,
    );
  }
  return { svg: parts.join(""), height: personRowHeight(person) };
}

function renderNode(layout: LayoutNode, labels: OrgChartSvgLabels): string {
  const { node, x, y } = layout;
  const parts: string[] = [];
  const dashed = node.isVirtual ? ` stroke-dasharray="4 3"` : "";
  parts.push(
    `<rect x="${x}" y="${y}" width="${BOX_WIDTH}" height="${layout.boxHeight}" rx="10" fill="${COLORS.boxFill}" stroke="${COLORS.boxStroke}"${dashed}/>`,
  );

  const title = node.isVirtual ? labels.withoutDepartment : node.name;
  const titleWithCode = node.code ? `${title} (${node.code})` : title;
  parts.push(
    `<text x="${x + BOX_PADDING}" y="${y + BOX_PADDING + 12}" font-size="12.5" font-weight="600" fill="${COLORS.textPrimary}">${escapeXml(truncate(titleWithCode, 30))}</text>`,
  );

  let rowY = y + BOX_PADDING + HEADER_HEIGHT;
  if (node.head) {
    const rowHeight = personRowHeight(node.head) + 8;
    parts.push(
      `<rect x="${x + 6}" y="${rowY - 2}" width="${BOX_WIDTH - 12}" height="${rowHeight}" rx="6" fill="${COLORS.headFill}"/>`,
    );
    const row = renderPersonRow(node.head, x + BOX_PADDING, rowY + 2, labels.head);
    parts.push(row.svg);
    rowY += rowHeight + ROW_GAP;
  }
  for (const member of node.members) {
    const row = renderPersonRow(member, x + BOX_PADDING, rowY, null);
    parts.push(row.svg);
    rowY += row.height + ROW_GAP;
  }

  // Verbinder zu Kindern (Ellbogen: senkrecht → waagerecht → senkrecht).
  if (layout.children.length > 0) {
    const parentBottomX = x + BOX_WIDTH / 2;
    const parentBottomY = y + layout.boxHeight;
    const midY = layout.children[0].y - GAP_Y / 2;
    for (const child of layout.children) {
      const childTopX = child.x + BOX_WIDTH / 2;
      parts.push(
        `<path d="M ${parentBottomX} ${parentBottomY} V ${midY} H ${childTopX} V ${child.y}" fill="none" stroke="${COLORS.connector}" stroke-width="1"/>`,
      );
    }
  }

  for (const child of layout.children) {
    parts.push(renderNode(child, labels));
  }
  return parts.join("");
}

export function buildOrgChartSvg(
  roots: OrgTreeNode[],
  labels: OrgChartSvgLabels,
): { svg: string; width: number; height: number } {
  const levelHeights: number[] = [];
  collectLevelHeights(roots, 0, levelHeights);

  const margin = 24;
  const layouts = buildLayout(roots, levelHeights, 0, margin);

  const width =
    roots.reduce((sum, root) => sum + subtreeWidth(root), 0) +
    GAP_X * Math.max(0, roots.length - 1) +
    margin * 2;
  const height =
    levelHeights.reduce((sum, h) => sum + h, 0) +
    GAP_Y * Math.max(0, levelHeights.length - 1) +
    margin * 2;

  const body = layouts.map((layout) => renderNode(layout, labels)).join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif">` +
    `<rect width="${width}" height="${height}" fill="${COLORS.background}"/>` +
    `<g transform="translate(0, ${margin})">${body}</g>` +
    `</svg>`;
  return { svg, width, height };
}

export async function exportOrgChartPng(
  built: { svg: string; width: number; height: number },
  filename: string,
): Promise<void> {
  const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("SVG konnte nicht gerendert werden"));
      img.src = url;
    });

    // 2× für Schärfe, gedeckelt auf Canvas-Limits.
    const scale = Math.min(2, 8000 / built.width, 8000 / built.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(built.width * scale);
    canvas.height = Math.round(built.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas nicht verfügbar");
    ctx.scale(scale, scale);
    ctx.drawImage(image, 0, 0, built.width, built.height);

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = filename;
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
