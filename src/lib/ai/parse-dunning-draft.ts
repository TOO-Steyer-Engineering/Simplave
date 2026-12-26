const SUBJECT_PREFIXES = [/^(?:betreff|subject)\s*:\s*/i];
const MARKDOWN_SUBJECT_RE = /^\*\*(?:betreff|subject)\s*:\s*(.+?)\*\*\s*/i;
const INLINE_GREETING_SUBJECT_RE = /^(?:betreff|subject)\s*:\s*(.+?)\s+(?=Sehr geehrte)/i;

function stripMarkdownInline(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").trim();
}

/**
 * Setzt Anrede, Aufzählung und Folgeabsatz auf eigene Blöcke — auch wenn das
 * Modell schon einzelne Umbrüche gesetzt hat, die Liste aber in einer Zeile
 * weitergeschrieben hat.
 */
export function formatDunningBodyLineBreaks(text: string): string {
  let out = text.replace(/\r\n/g, "\n");

  out = out.replace(/(Sehr geehrte[^,\n]+,)\s*/i, "$1\n\n");
  out = out.replace(/:\s+(- )/g, ":\n\n$1");
  out = out.replace(/([.!?])\s+(- )/g, "$1\n\n$2");
  // Nur Leerzeichen/Tabs — sonst wuerde `\s+` die gerade gesetzten
  // Leerzeilen vor `- ` wieder zu einem einfachen Umbruch machen.
  out = out.replace(/([^\n])[^\S\n]+(- )/g, "$1\n$2");
  out = out.replace(/(- [^\n]+)\n(?!- )/g, "$1\n\n");
  out = out.replace(/\n{3,}/g, "\n\n");

  return out.trim();
}

function extractLeadingSubject(raw: string): { subject: string; remainder: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const markdown = trimmed.match(MARKDOWN_SUBJECT_RE);
  if (markdown) {
    return {
      subject: markdown[1].trim(),
      remainder: trimmed.slice(markdown[0].length).trim(),
    };
  }

  const inlineGreeting = trimmed.match(INLINE_GREETING_SUBJECT_RE);
  if (inlineGreeting) {
    return {
      subject: inlineGreeting[1].trim(),
      remainder: trimmed.slice(inlineGreeting[0].length).trim(),
    };
  }

  const firstLineBreak = trimmed.indexOf("\n");
  const firstLine = firstLineBreak === -1 ? trimmed : trimmed.slice(0, firstLineBreak);
  const normalizedFirst = stripMarkdownInline(firstLine);
  if (SUBJECT_PREFIXES.some((re) => re.test(normalizedFirst))) {
    return {
      subject: normalizedFirst.replace(SUBJECT_PREFIXES[0], "").trim(),
      remainder: (firstLineBreak === -1 ? "" : trimmed.slice(firstLineBreak + 1)).trim(),
    };
  }

  return null;
}

export function buildDunningSubject(level: number, customerName: string): string {
  const name = customerName.trim() || "Kunde";
  if (level >= 3) return `Letzte Mahnung – ${name}`;
  if (level === 2) return `2. Mahnung – ${name}`;
  return `Zahlungserinnerung – ${name}`;
}

/**
 * Grußformeln, mit denen ein Entwurf enden könnte. Bewusst als ganze Zeile
 * verankert — „Wir danken für die gute Zusammenarbeit …" ist Inhalt und darf
 * nicht verschwinden.
 */
const SIGN_OFF_LINE_RE =
  /^(mit\s+(besten|freundlichen|herzlichen)\s+gr[üu](ß|ss)en|(viele|beste|freundliche|herzliche)\s+gr[üu](ß|ss)e|vielen\s+dank\s+und\s+(viele|beste|freundliche)\s+gr[üu](ß|ss)e|mit\s+kollegialen\s+gr[üu](ß|ss)en)[,.!]?$/i;

/**
 * Platzhalterzeilen: geklammerte Artefakte und ungeklammerte LLM-Füllsel
 * wie „Ihr Name" / „Ihre Abteilung", die sonst die Grussformel blockieren.
 */
const PLACEHOLDER_LINE_RE =
  /^(?:\[[^\]]*\]|ihr\s+name(?:\s*\/\s*ihre\s+abteilung)?|ihre\s+abteilung)[.!]?$/i;

/**
 * Entfernt einen vom Modell angehängten Abschluss.
 *
 * Die Signatur liefert Grußformel und Absenderangabe. Das lokale 7B-Modell
 * hält sich nicht zuverlässig an die entsprechende Prompt-Regel und schreibt
 * trotzdem einen Abschluss — teils sogar einen Platzhalter, seit der Prompt
 * die automatische Signatur erwähnt. Prompt-Anweisungen allein genügen hier
 * nicht, deshalb diese deterministische Bereinigung.
 *
 * Von hinten werden nur Leerzeilen, Grußformeln und Platzhalterzeilen
 * abgetragen; bei der ersten inhaltlichen Zeile wird gestoppt.
 */
export function stripTrailingSignOff(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");

  while (lines.length > 0) {
    const last = lines[lines.length - 1].trim();
    if (last === "" || SIGN_OFF_LINE_RE.test(last) || PLACEHOLDER_LINE_RE.test(last)) {
      lines.pop();
      continue;
    }
    break;
  }

  return lines.join("\n").trim();
}

function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const lines = p
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const firstBullet = lines.findIndex((line) => line.startsWith("- "));
      if (firstBullet < 0) {
        return `<p>${p.replace(/\n/g, "<br/>")}</p>`;
      }
      const intro = lines.slice(0, firstBullet);
      let end = firstBullet;
      while (end < lines.length && lines[end].startsWith("- ")) end += 1;
      const bullets = lines.slice(firstBullet, end);
      const rest = lines.slice(end);
      return [
        intro.length > 0 ? `<p>${intro.join("<br/>")}</p>` : "",
        `<ul>${bullets.map((line) => `<li>${line.slice(2)}</li>`).join("")}</ul>`,
        rest.length > 0 ? `<p>${rest.join("<br/>")}</p>` : "",
      ].join("");
    })
    .join("");
}

/**
 * Das lokale 7B-Modell verdreht die Zahler-Perspektive: "offene Rechnungen,
 * die wir noch nicht bezahlt haben" meint den Kunden, nicht uns.
 * Prompt-Regeln allein reichen hier nicht (vgl. stripTrailingSignOff).
 *
 * Nur Relativ-/Konjunktionssätze, in denen "wir" das Subjekt von
 * nicht-bezahlt/beglichen/ausgeglichen ist. Korrekte Gläubiger-Sätze
 * ("wir haben noch keine Zahlung erhalten") bleiben unberührt.
 */
export function correctDunningPayerPerspective(text: string): string {
  return text.replace(
    /\b((?:die|dass|welche)\s+)wir(\s+(?:(?:die|diese|unsere)\s+)?(?:offenen?\s+)?(?:Rechnung(?:en)?|Posten)?\s*(?:(?:bisher|bislang|noch)\s+)?nicht\s+(?:bezahlt|gezahlt|beglichen|ausgeglichen)\s+haben)\b/gi,
    "$1Sie$2",
  );
}

export function parseDunningDraftOutput(raw: string): {
  subject: string;
  bodyHtml: string;
  bodyText: string;
} {
  const normalized = raw.replace(/\r\n/g, "\n");
  const extracted = extractLeadingSubject(normalized);
  const subject = extracted?.subject ?? "";
  const bodySource = extracted?.remainder ?? normalized;

  const bodyText = correctDunningPayerPerspective(
    formatDunningBodyLineBreaks(stripTrailingSignOff(bodySource)),
  );
  return { subject, bodyHtml: textToHtml(bodyText), bodyText };
}

/** Entwurf ohne Betreffzeile — für Speicherung und Anzeige. */
export function normalizeDunningDraftBody(raw: string): string {
  return parseDunningDraftOutput(raw).bodyText;
}
