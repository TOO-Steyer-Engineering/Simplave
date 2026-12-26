export type DocumentSummaryPromptInput = {
  documentText: string;
  fileName?: string | null;
  userQuestion?: string | null;
  extractMethod?: string | null;
};

const SYSTEM = [
  "Du bist Atlas, der lokale KI-Assistent eines ERP-Systems.",
  "Du fasst Dokumente sachlich und präzise auf Deutsch zusammen.",
  "Nenne nur Informationen, die im Dokumenttext stehen — nichts erfinden.",
  "Bei Unklarheiten oder fehlenden Daten sag das offen.",
  "Struktur: Kurzüberblick (1–2 Sätze), dann die wichtigsten Punkte als Liste.",
  "Keine Meta-Kommentare über KI oder OCR.",
].join("\n");

export function buildDocumentSummaryPrompt(input: DocumentSummaryPromptInput): {
  system: string;
  prompt: string;
} {
  const question =
    input.userQuestion?.trim() ||
    "Fasse das Dokument zusammen: Zweck, wichtigste Inhalte, Beträge/Fristen/Parteien falls vorhanden.";
  const meta = [
    input.fileName ? `Dateiname: ${input.fileName}` : null,
    input.extractMethod ? `Extraktion: ${input.extractMethod}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = [
    question,
    meta ? `\n${meta}` : "",
    "\nDokumenttext:\n\"\"\"",
    input.documentText,
    "\"\"\"",
  ].join("");

  return { system: SYSTEM, prompt };
}
