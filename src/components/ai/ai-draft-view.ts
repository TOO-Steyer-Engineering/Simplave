/** Serialisierbare Sicht eines KI-Entwurfs fuer Client-Komponenten. */
import type { AiDraftScope, AiDraftStatus } from "@/lib/ai/ai-drafts-service";

export type AiDraftView = {
  id: string;
  scope: AiDraftScope;
  output: string;
  status: AiDraftStatus;
  model: string | null;
  createdAt: string;
  /** Optionales Label (z. B. Kundenname bei Mahnungen). */
  entityLabel: string | null;
  /** Verknuepfte Entitaet (z. B. customer_id bei Mahnungen). */
  entityId: string | null;
  /** Mahnstufe aus input_snapshot, nur bei scope dunning. */
  dunningLevel: number | null;
};
