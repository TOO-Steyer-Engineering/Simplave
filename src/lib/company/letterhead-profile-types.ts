import type { LetterheadMode } from "./letterhead-types";

export type LetterheadProfileSource = "profile" | "global" | "none";

export type ResolvedLetterheadProfile = {
  source: LetterheadProfileSource;
  format: LetterheadMode;
  useLetterhead: boolean;
  pdfUrl: string | null;
  wordUrl: string | null;
  htmlTemplate: string | null;
  fileId: string | null;
};

export type LetterheadDocumentTypeRow = {
  id: string;
  code: string;
  name_i18n: Record<string, string>;
  category_code: string | null;
};

export type LetterheadProfileRow = {
  id: string;
  document_type_id: string;
  source_format: LetterheadMode;
  file_id: string | null;
  html_template: string | null;
  document_type?: LetterheadDocumentTypeRow | null;
};
