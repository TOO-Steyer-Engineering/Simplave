export type FilePreviewTarget = {
  fileName: string;
  sizeBytes?: number;
  previewHref: string;
  downloadHref: string;
  /** Optional: Modul-Seite (z. B. Dateiablage) statt nur Download. */
  openPageHref?: string;
};

export function triggerNativeFileDownload(href: string): void {
  const a = document.createElement("a");
  a.href = href;
  a.setAttribute("download", "");
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
