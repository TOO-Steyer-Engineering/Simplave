/**
 * Dateiname + eine Zeile Verfügbarkeit (bereits übersetzter Text).
 */

export type AttachmentFileMetadataBlockProps = {
  fileName: string;
  /** Lokalisierte Verfügbarkeitsbezeichnung. */
  availabilityLabel: string;
};

export function AttachmentFileMetadataBlock({ fileName, availabilityLabel }: AttachmentFileMetadataBlockProps) {
  return (
    <>
      <p className="mt-2 text-sm font-medium text-[var(--shell-text-primary)]">{fileName}</p>
      <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{availabilityLabel}</p>
    </>
  );
}
