"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/useT";
import { OfficeZoomFrame } from "@/components/office/OfficeZoomToolbar";

type Slide = { title: string; lines: string[] };

type Props = {
  bytes: ArrayBuffer;
  zoomScale?: number;
};

export function OfficePptxViewer({ bytes, zoomScale }: Props) {
  const t = useT();
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const JSZip = (await import("jszip")).default;
        const zip = await JSZip.loadAsync(bytes);
        const names = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
          .sort((a, b) => slideIndex(a) - slideIndex(b));
        const parsed: Slide[] = [];
        for (const name of names) {
          const xml = await zip.files[name].async("string");
          const texts = [...xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXml(m[1] ?? ""));
          parsed.push({
            title: texts[0] || t("office.slideLabel", { n: parsed.length + 1 }),
            lines: texts.slice(1),
          });
        }
        if (!cancelled) setSlides(parsed.length > 0 ? parsed : [{ title: t("office.untitled"), lines: [] }]);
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
  if (!slides) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{t("office.loading")}</p>;
  }

  return (
    <OfficeZoomFrame scale={zoomScale}>
    <div className="bg-[var(--shell-muted-bg)] p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {slides.map((slide, index) => (
          <article
            key={index}
            className="aspect-video rounded-xl border border-[var(--shell-border-subtle)] bg-white p-8 shadow-sm"
          >
            <p className="mb-3 text-[10px] tracking-wide text-[var(--shell-text-muted)] uppercase">
              {t("office.slideLabel", { n: index + 1 })}
            </p>
            <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">{slide.title}</h2>
            {slide.lines.length > 0 ? (
              <ul className="mt-4 space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                {slide.lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
      </div>
    </div>
    </OfficeZoomFrame>
  );
}

function slideIndex(path: string): number {
  const match = path.match(/slide(\d+)\.xml$/i);
  return match ? Number(match[1]) : 0;
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
