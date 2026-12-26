/**
 * KI-Belegscan: gemeinsame Typen für Extraktion, Matching, Rückfragen und UI.
 * Bewusst frei von Server-Importen — die reinen Logikmodule (parse/questions)
 * sind damit unit-testbar und die Typen im Client verwendbar.
 */

/** Ein extrahiertes Feld mit Konfidenz (0..1) des Vision-Modells. */
export type ScanField<T> = { value: T | null; confidence: number };

export type ScanDocumentKind = "expense" | "incoming_invoice" | "outgoing_invoice" | "other";

export type ExtractedReceipt = {
  documentKind: ScanField<ScanDocumentKind>;
  /** Aussteller (Lieferant/Händler) laut Beleg. */
  vendorName: ScanField<string>;
  /** Straße/Adresse des Ausstellers (z. B. Tankstelle). */
  vendorStreet: ScanField<string>;
  vendorCity: ScanField<string>;
  vendorCountry: ScanField<string>;
  /** Letzte 4 Ziffern der Zahlungskarte auf dem Beleg. */
  creditCardLast4: ScanField<string>;
  documentNumber: ScanField<string>;
  /** ISO-Datum (YYYY-MM-DD). */
  documentDate: ScanField<string>;
  currencyCode: ScanField<string>;
  /** Beträge in Hauptwährungseinheiten (z. B. 119.00). */
  totalGross: ScanField<number>;
  totalNet: ScanField<number>;
  vatAmount: ScanField<number>;
  /** Ausgabenkategorie (travel|material|office|software|other). */
  category: ScanField<string>;
  /** Freitext-Hinweise des Modells (z. B. Projekt-/Personenbezug auf dem Beleg). */
  notes: string | null;
};

export type MatchCandidate = {
  id: string;
  label: string;
  /** 0..1 — Ähnlichkeit zum extrahierten Namen. */
  score: number;
};

export type ScanMatches = {
  vendors: MatchCandidate[];
  customers: MatchCandidate[];
  projects: MatchCandidate[];
  employees: MatchCandidate[];
  costCenters: MatchCandidate[];
};

export type ScanQuestionKind =
  | "party"
  | "project"
  | "cost_center"
  | "employee"
  | "confirm_amount"
  | "confirm_date"
  | "category";

export type ScanQuestionOption = {
  value: string;
  label: string;
};

/**
 * Rückfrage des KI-Agenten. Der Fragetext wird clientseitig aus `kind`
 * lokalisiert; `context` liefert einzusetzende Werte (z. B. erkannter Name).
 */
export type ScanQuestion = {
  id: string;
  kind: ScanQuestionKind;
  context: string | null;
  options: ScanQuestionOption[];
  allowSkip: boolean;
  allowFreeText: boolean;
};

export type ScanAnswers = Record<string, string>;

/** Final aufgelöste Werte für die Belegerstellung. */
export type ScanResolved = {
  documentKind: ScanDocumentKind;
  vendorId: string | null;
  vendorName: string | null;
  projectId: string | null;
  projectLabel: string | null;
  costCenterId: string | null;
  costCenterLabel: string | null;
  employeeId: string | null;
  employeeLabel: string | null;
  documentNumber: string | null;
  documentDate: string;
  currencyCode: string;
  totalGross: number;
  category: string;
};

export type ReceiptScanStatus =
  | "uploaded"
  | "extracting"
  | "needs_review"
  | "ready"
  | "confirmed"
  | "failed"
  | "discarded";

export type ReceiptExtractionMethod = "ai" | "ocr" | "manual";

export const EXPENSE_CATEGORIES = ["travel", "material", "office", "software", "other"] as const;

/** Unterhalb dieser Konfidenz gilt ein Feld als unsicher → Rückfrage. */
export const CONFIDENCE_THRESHOLD = 0.7;
/** Ab diesem Match-Score gilt eine Zuordnung als eindeutig (keine Rückfrage). */
export const MATCH_AUTO_THRESHOLD = 0.9;
/** Kandidaten unterhalb dieses Scores werden nicht als Option angeboten. */
export const MATCH_OPTION_THRESHOLD = 0.35;
