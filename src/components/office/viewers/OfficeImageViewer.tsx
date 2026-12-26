"use client";

import { useEffect, useState } from "react";
import { OfficeZoomFrame } from "@/components/office/OfficeZoomToolbar";

type Props = {
  bytes: ArrayBuffer;
  mimeType: string;
  fileName: string;
  zoomScale?: number;
};

export function OfficeImageViewer({ bytes, mimeType, fileName, zoomScale }: Props) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const blob = new Blob([bytes], { type: mimeType || "image/*" });
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [bytes, mimeType]);

  if (!url) return null;

  return (
    <OfficeZoomFrame scale={zoomScale}>
      <div className="flex items-center justify-center bg-[var(--shell-muted-bg)] p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={fileName} className="max-h-full max-w-full rounded-md shadow-sm ring-1 ring-black/5" />
      </div>
    </OfficeZoomFrame>
  );
}
