"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/useT";
import { OfficeZoomFrame } from "@/components/office/OfficeZoomToolbar";

type Props = {
  bytes: ArrayBuffer;
  zoomScale?: number;
};

export function OfficeDocxViewer({ bytes, zoomScale }: Props) {
  const t = useT();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    let cancelled = false;
    (async () => {
      try {
        const { renderAsync } = await import("docx-preview");
        if (cancelled || !hostRef.current) return;
        await renderAsync(bytes.slice(0), hostRef.current, undefined, {
          className: "office-docx-surface",
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
        });
        const rendered = hostRef.current;
        if (rendered) {
          rendered.querySelectorAll("script, iframe, object, embed, form, link, meta").forEach((el) => el.remove());
          rendered.querySelectorAll("*").forEach((el) => {
            for (const attr of Array.from(el.attributes)) {
              if (attr.name.startsWith("on") || attr.name === "srcdoc") {
                el.removeAttribute(attr.name);
              }
            }
          });
        }
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, t]);

  if (error) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{error}</p>;
  }

  return (
    <OfficeZoomFrame scale={zoomScale}>
      <div className="flex min-h-full justify-center bg-[var(--shell-muted-bg)] px-4 py-6">
        <div ref={hostRef} className="office-docx-host w-fit max-w-full" />
      </div>
    </OfficeZoomFrame>
  );
}
