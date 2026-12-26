/**
 * Kleiner Contract für die Documents-Attachment-Oberfläche (UI/View-Model,
 * keine Storage- oder Rechtelogik).
 *
 * - Metadaten (Dateiname, Verfügbarkeitsstatus) sind getrennt von
 * - Aktionssichtbarkeit (nur über gesetzte URLs, siehe getAttachmentFileActionsVisibility).
 */

import type { AttachmentAvailabilityStatus } from "./attachment-types";

/** Mindestinformationen zur Datei für die Textzeilen der Oberfläche. */
export type AttachmentSurfaceFileMeta = {
  fileName: string;
  availabilityStatus: AttachmentAvailabilityStatus;
};

/** Für Download/Vorschau-Links — gleiche Semantik wie relevante Felder von AttachmentViewModel. */
export type AttachmentSurfaceLinkModel = {
  downloadUrl: string | null;
  previewUrl: string | null;
};
