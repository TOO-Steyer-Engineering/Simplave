"use client";

import { useEffect, useState } from "react";
import { resolveOfficeKind } from "@/lib/office/formats";
import {
  OFFICE_MAX_BYTES,
  isAllowedOfficeContentUrl,
  isSafeExternalOfficeFetchUrl,
} from "@/lib/office/content-url";
import { OfficeDocumentSurface } from "./OfficeDocumentSurface";

type Props = {
  contentUrl?: string | null;
  attachmentId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  openLabel: string;
  loadingLabel: string;
  errorLabel: string;
};

function resolveInlineFetchUrl(attachmentId: string | null | undefined, contentUrl: string | null | undefined): string | null {
  if (attachmentId) return `/api/documents/attachments/${attachmentId}/file`;
  if (contentUrl && isAllowedOfficeContentUrl(contentUrl)) return contentUrl;
  if (contentUrl && isSafeExternalOfficeFetchUrl(contentUrl)) return contentUrl;
  return null;
}

export function OfficeInlineViewer({
  contentUrl,
  attachmentId,
  fileName,
  mimeType,
  loadingLabel,
  errorLabel,
}: Props) {
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [resolvedName, setResolvedName] = useState(fileName || "document");
  const [resolvedMime, setResolvedMime] = useState(mimeType || "application/octet-stream");
  const [error, setError] = useState<string | null>(null);

  const fetchUrl = resolveInlineFetchUrl(attachmentId, contentUrl);

  useEffect(() => {
    let cancelled = false;
    if (!fetchUrl) {
      setError(errorLabel);
      return;
    }
    (async () => {
      try {
        const sameOrigin = isAllowedOfficeContentUrl(fetchUrl);
        const res = await fetch(fetchUrl, { credentials: sameOrigin ? "include" : "omit" });
        if (!res.ok) throw new Error(String(res.status));
        const length = Number(res.headers.get("content-length") ?? "0");
        if (Number.isFinite(length) && length > OFFICE_MAX_BYTES) throw new Error("too-large");
        const buf = await res.arrayBuffer();
        if (buf.byteLength > OFFICE_MAX_BYTES) throw new Error("too-large");
        if (cancelled) return;
        setBytes(buf);
        setResolvedMime(mimeType || res.headers.get("content-type") || "application/octet-stream");
        setResolvedName(fileName || "document");
      } catch {
        if (!cancelled) setError(errorLabel);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchUrl, errorLabel, fileName, mimeType]);

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--shell-border-subtle)]">
      {error ? (
        <p className="p-3 text-xs text-[var(--shell-text-secondary)]">{error}</p>
      ) : !bytes ? (
        <p className="p-3 text-xs text-[var(--shell-text-secondary)]">{loadingLabel}</p>
      ) : (
        <div className="h-[min(70vh,420px)]">
          <OfficeDocumentSurface
            kind={resolveOfficeKind({ mimeType: resolvedMime, fileName: resolvedName })}
            bytes={bytes}
            fileName={resolvedName}
            mimeType={resolvedMime}
            compact
          />
        </div>
      )}
    </div>
  );
}
