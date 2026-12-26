import type { ReactNode } from "react";
import type { Style } from "@/lib/pdf-primitives";

/** Shared props for @pdfcn-style wrappers (children + style). */
export interface PDFComponentProps {
  children?: ReactNode;
  style?: Style;
}
