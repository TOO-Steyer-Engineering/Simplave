const LICENSES_SECTION_HEADERS = [
  "Anwendungs-Bibliotheken",
  "On-Premises-Laufzeitkomponenten",
  "Application libraries",
  "On-premises runtime components",
];

function isTableLine(line: string) {
  return line.trim().startsWith("|");
}

function isLicensesSectionHeader(line: string) {
  if (!line.startsWith("## ")) return false;
  const title = line.slice(3).trim();
  return LICENSES_SECTION_HEADERS.some((header) => title.includes(header));
}

/** Entfernt Markdown-Tabellen aus dem Lizenz-Fliesstext (werden separat als UI-Tabelle gerendert). */
export function stripLicensesMarkdownTables(markdown: string): string {
  const lines = markdown.split("\n");
  const result: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (isTableLine(line)) {
      while (result.length > 0 && result[result.length - 1].trim() === "") {
        result.pop();
      }
      if (result.length > 0 && isLicensesSectionHeader(result[result.length - 1])) {
        result.pop();
        while (result.length > 0 && result[result.length - 1].trim() === "") {
          result.pop();
        }
      }

      while (index < lines.length && isTableLine(lines[index])) {
        index++;
      }
      continue;
    }

    result.push(line);
    index++;
  }

  return result
    .join("\n")
    .replace(
      /Die vollständige, automatisch gepflegte Liste der Drittanbieter-Komponenten.*\n?/g,
      "",
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
