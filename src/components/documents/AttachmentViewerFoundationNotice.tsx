/**
 * Zweite Documents-Fläche ohne AttachmentViewModel: Hinweis auf die kanonische Viewer-Stelle (Detailseite „Aktuelle Datei“).
 * Nutzt dieselbe Foundation-Logik nur als Kontext, keine Vorschau-UI ohne Daten.
 */

export type AttachmentViewerFoundationNoticeProps = {
  text: string;
};

export function AttachmentViewerFoundationNotice({ text }: AttachmentViewerFoundationNoticeProps) {
  return (
    <p
      className="mt-3 border-t border-dashed border-[var(--shell-border-subtle)] pt-3 text-xs text-[var(--shell-text-muted)]"
      data-testid="attachment-viewer-foundation-notice"
    >
      {text}
    </p>
  );
}
