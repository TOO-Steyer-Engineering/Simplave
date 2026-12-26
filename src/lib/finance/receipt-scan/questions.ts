/**
 * KI-Belegscan: Matching-Scoring und Rückfragen-Logik (pure, testbar).
 *
 * Grundprinzip: Der Scan erzeugt NIE stillschweigend einen Beleg aus
 * unsicheren Daten. Jedes unsichere Feld und jede mehrdeutige Zuordnung
 * (Lieferant/Kunde, Projekt, Personalzuordnung) wird zur Rückfrage —
 * beantwortet der Benutzer alle Fragen, ist der Scan "ready".
 */

import {
  CONFIDENCE_THRESHOLD,
  MATCH_AUTO_THRESHOLD,
  MATCH_OPTION_THRESHOLD,
  EXPENSE_CATEGORIES,
  type ExtractedReceipt,
  type MatchCandidate,
  type ScanAnswers,
  type ScanMatches,
  type ScanQuestion,
  type ScanResolved,
} from "./types";

/** Normalisiert Namen für den Vergleich (Kleinbuchstaben, ohne Rechtsform-Suffixe). */
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(gmbh|ag|kg|ohg|ug|e\.?k\.?|co|inc|ltd|llc|se|&)\b/gu, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * Ähnlichkeits-Score 0..1 zwischen extrahiertem Namen und Kandidat:
 * Token-Überlappung mit Bonus für exakte Treffer und Präfix-Treffer.
 */
export function scoreNameMatch(query: string, candidate: string): number {
  const q = normalizeName(query);
  const c = normalizeName(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.startsWith(q) || q.startsWith(c)) return 0.92;

  const qTokens = new Set(q.split(" "));
  const cTokens = new Set(c.split(" "));
  let overlap = 0;
  for (const token of qTokens) {
    if (token.length < 2) continue;
    if (cTokens.has(token)) overlap++;
    else if ([...cTokens].some((t) => t.startsWith(token) || token.startsWith(t))) overlap += 0.6;
  }
  const denom = Math.max(qTokens.size, cTokens.size);
  return denom > 0 ? Math.min(overlap / denom, 0.89) : 0;
}

/** Sortiert und filtert Kandidaten nach Score. */
export function rankCandidates(
  query: string | null,
  candidates: { id: string; label: string }[],
  limit = 5
): MatchCandidate[] {
  if (!query) return [];
  return candidates
    .map((c) => ({ ...c, score: scoreNameMatch(query, c.label) }))
    .filter((c) => c.score >= MATCH_OPTION_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export const ANSWER_SKIP = "__skip__";
export const ANSWER_NEW = "__new__";
export const FREE_TEXT_PREFIX = "text:";

/**
 * Baut die offenen Rückfragen aus Extraktion + Matching. Bereits gegebene
 * Antworten (answers) schließen Fragen; die Funktion ist idempotent und
 * liefert bei vollständigen Antworten eine leere Liste.
 */
export function buildQuestions(
  extracted: ExtractedReceipt,
  matches: ScanMatches,
  answers: ScanAnswers
): ScanQuestion[] {
  const questions: ScanQuestion[] = [];
  const open = (q: ScanQuestion) => {
    if (answers[q.id] === undefined) questions.push(q);
  };

  // 1) Lieferant/Kunde: eindeutiger Top-Treffer → keine Frage; sonst fragen.
  const vendorField = extracted.vendorName;
  const topVendor = matches.vendors[0];
  const vendorAutoResolved =
    topVendor !== undefined &&
    topVendor.score >= MATCH_AUTO_THRESHOLD &&
    (matches.vendors[1]?.score ?? 0) < MATCH_AUTO_THRESHOLD &&
    vendorField.confidence >= CONFIDENCE_THRESHOLD;
  if (!vendorAutoResolved) {
    const hasCandidates = matches.vendors.length > 0 || matches.customers.length > 0;
    if (hasCandidates) {
      open({
        id: "party",
        kind: "party",
        context: vendorField.value,
        options: [
          ...matches.vendors.map((c) => ({ value: `vendor:${c.id}`, label: c.label })),
          ...matches.customers.map((c) => ({ value: `customer:${c.id}`, label: c.label })),
          { value: ANSWER_NEW, label: "" },
        ],
        allowSkip: false,
        allowFreeText: true,
      });
    }
  }

  // 2) Projektzuordnung: immer anbieten (überspringbar).
  open({
    id: "project",
    kind: "project",
    context: null,
    options: matches.projects.map((c) => ({ value: c.id, label: c.label })),
    allowSkip: true,
    allowFreeText: false,
  });

  // 2b) Kostenstelle: immer anbieten (überspringbar).
  open({
    id: "cost_center",
    kind: "cost_center",
    context: null,
    options: matches.costCenters.map((c) => ({ value: c.id, label: c.label })),
    allowSkip: true,
    allowFreeText: false,
  });

  // 3) Personalzuordnung: immer anbieten (überspringbar).
  open({
    id: "employee",
    kind: "employee",
    context: null,
    options: matches.employees.map((c) => ({ value: c.id, label: c.label })),
    allowSkip: true,
    allowFreeText: false,
  });

  // 4) Unsichere Kernfelder bestätigen lassen.
  if (extracted.totalGross.value === null || extracted.totalGross.confidence < CONFIDENCE_THRESHOLD) {
    open({
      id: "confirm_amount",
      kind: "confirm_amount",
      context: extracted.totalGross.value !== null ? String(extracted.totalGross.value) : null,
      options: [],
      allowSkip: false,
      allowFreeText: true,
    });
  }
  if (extracted.documentDate.value === null || extracted.documentDate.confidence < CONFIDENCE_THRESHOLD) {
    open({
      id: "confirm_date",
      kind: "confirm_date",
      context: extracted.documentDate.value,
      options: [],
      allowSkip: false,
      allowFreeText: true,
    });
  }
  if (extracted.category.value === null || extracted.category.confidence < 0.6) {
    open({
      id: "category",
      kind: "category",
      context: extracted.category.value,
      options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: "" })),
      allowSkip: true,
      allowFreeText: false,
    });
  }

  return questions;
}

/**
 * Wendet Antworten an und liefert die final aufgelösten Werte. Wirft nie —
 * unvollständige Antworten führen zu `null` (Aufrufer prüft openQuestions).
 */
export function resolveScan(
  extracted: ExtractedReceipt,
  matches: ScanMatches,
  answers: ScanAnswers
): { resolved: ScanResolved | null; openQuestions: ScanQuestion[] } {
  const openQuestions = buildQuestions(extracted, matches, answers);
  if (openQuestions.length > 0) {
    return { resolved: null, openQuestions };
  }

  // Lieferant auflösen: Antwort oder Auto-Match.
  let vendorId: string | null = null;
  let vendorName: string | null = extracted.vendorName.value;
  const partyAnswer = answers["party"];
  if (partyAnswer !== undefined) {
    if (partyAnswer.startsWith("vendor:")) {
      vendorId = partyAnswer.slice("vendor:".length);
      vendorName = matches.vendors.find((c) => c.id === vendorId)?.label ?? vendorName;
    } else if (partyAnswer.startsWith("customer:")) {
      const id = partyAnswer.slice("customer:".length);
      vendorName = matches.customers.find((c) => c.id === id)?.label ?? vendorName;
    } else if (partyAnswer.startsWith(FREE_TEXT_PREFIX)) {
      vendorName = partyAnswer.slice(FREE_TEXT_PREFIX.length).trim() || vendorName;
    } else if (partyAnswer === ANSWER_NEW) {
      // Neu: extrahierten Namen übernehmen (Anlage erfolgt später im Beleg).
    }
  } else {
    const top = matches.vendors[0];
    if (top) {
      vendorId = top.id;
      vendorName = top.label;
    }
  }

  const projectAnswer = answers["project"];
  const projectId = projectAnswer && projectAnswer !== ANSWER_SKIP ? projectAnswer : null;
  const projectLabel = projectId
    ? (matches.projects.find((c) => c.id === projectId)?.label ?? null)
    : null;

  const costCenterAnswer = answers["cost_center"];
  const costCenterId =
    costCenterAnswer && costCenterAnswer !== ANSWER_SKIP ? costCenterAnswer : null;
  const costCenterLabel = costCenterId
    ? (matches.costCenters.find((c) => c.id === costCenterId)?.label ?? null)
    : null;

  const employeeAnswer = answers["employee"];
  const employeeId = employeeAnswer && employeeAnswer !== ANSWER_SKIP ? employeeAnswer : null;
  const employeeLabel = employeeId
    ? (matches.employees.find((c) => c.id === employeeId)?.label ?? null)
    : null;

  const amountAnswer = answers["confirm_amount"];
  const totalGross =
    amountAnswer !== undefined
      ? parseAnswerAmount(amountAnswer)
      : extracted.totalGross.value;
  const dateAnswer = answers["confirm_date"];
  const documentDate =
    dateAnswer !== undefined ? parseAnswerText(dateAnswer) : extracted.documentDate.value;

  const categoryAnswer = answers["category"];
  const category =
    categoryAnswer && categoryAnswer !== ANSWER_SKIP
      ? categoryAnswer
      : (extracted.category.value ?? "other");

  if (totalGross === null || totalGross < 0 || !documentDate) {
    // Antworten unbrauchbar → entsprechende Fragen erneut öffnen.
    let retryAnswers = answers;
    if (totalGross === null || totalGross < 0) retryAnswers = removeKey(retryAnswers, "confirm_amount");
    if (!documentDate) retryAnswers = removeKey(retryAnswers, "confirm_date");
    return { resolved: null, openQuestions: buildQuestions(extracted, matches, retryAnswers) };
  }

  return {
    resolved: {
      documentKind: extracted.documentKind.value ?? "expense",
      vendorId,
      vendorName,
      projectId,
      projectLabel,
      costCenterId,
      costCenterLabel,
      employeeId,
      employeeLabel,
      documentNumber: extracted.documentNumber.value,
      documentDate,
      currencyCode: extracted.currencyCode.value ?? "EUR",
      totalGross,
      category,
    },
    openQuestions: [],
  };
}

function parseAnswerAmount(answer: string): number | null {
  const raw = answer.startsWith(FREE_TEXT_PREFIX) ? answer.slice(FREE_TEXT_PREFIX.length) : answer;
  const cleaned = raw.replace(/[^\d.,-]/gu, "").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function parseAnswerText(answer: string): string | null {
  const raw = answer.startsWith(FREE_TEXT_PREFIX) ? answer.slice(FREE_TEXT_PREFIX.length) : answer;
  return raw.trim() || null;
}

function removeKey(obj: ScanAnswers, key: string): ScanAnswers {
  const next = { ...obj };
  delete next[key];
  return next;
}
