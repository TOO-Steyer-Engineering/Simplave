/**
 * Gemeinsame Panel-Hülle für Documents-nahe Blöcke (Rahmen, Titel, Kinder).
 */

import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type AttachmentSurfaceSectionProps = {
  title: string;
  /** Für aria-labelledby / Sprungmarken (optional). */
  titleId?: string;
  children: ReactNode;
};

export function AttachmentSurfaceSection({ title, titleId, children }: AttachmentSurfaceSectionProps) {
  return (
    <Card size="sm" aria-labelledby={titleId}>
      <CardHeader className="border-b pb-3">
        <CardTitle id={titleId}>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
