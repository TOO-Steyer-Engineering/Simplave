"use client";

import type { ReactNode } from "react";

export type AttachmentViewerSectionProps = {
  title: string;
  children: ReactNode;
};

/**
 * Panel-Hülle für den Viewer-Block (unterhalb der Metadaten, oberhalb oder neben Aktionen).
 */
export function AttachmentViewerSection({ title, children }: AttachmentViewerSectionProps) {
  return (
    <div
      className="mt-3 border-t border-[var(--shell-border-subtle)] pt-3"
      data-testid="attachment-viewer-section"
    >
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">{title}</h3>
      <div className="mt-2">{children}</div>
    </div>
  );
}
