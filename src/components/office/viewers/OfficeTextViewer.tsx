"use client";

import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import type { OfficeKind } from "@/lib/office/formats";
import { OfficeZoomFrame } from "@/components/office/OfficeZoomToolbar";

type Props = {
  bytes: ArrayBuffer;
  kind: Extract<OfficeKind, "text" | "markdown">;
  zoomScale?: number;
};

export function OfficeTextViewer({ bytes, kind, zoomScale }: Props) {
  const text = useMemo(() => new TextDecoder().decode(bytes), [bytes]);

  const body =
    kind === "markdown" ? (
      <div className="h-full overflow-auto bg-[var(--shell-card-bg)] px-8 py-6">
        <div className="notes-editor-content mx-auto max-w-3xl text-sm text-[var(--shell-text-primary)]">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
            {text || " "}
          </ReactMarkdown>
        </div>
      </div>
    ) : (
      <div className="h-full overflow-auto bg-[var(--shell-card-bg)] p-4">
        <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap text-[var(--shell-text-primary)]">
          {text}
        </pre>
      </div>
    );

  if (zoomScale == null) return body;
  return <OfficeZoomFrame scale={zoomScale}>{body}</OfficeZoomFrame>;
}
