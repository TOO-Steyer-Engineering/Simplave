export const LETTERHEAD_MODES = ["pdf", "word", "html"] as const;
export type LetterheadMode = (typeof LETTERHEAD_MODES)[number];

export function isLetterheadMode(value: string | null | undefined): value is LetterheadMode {
  return value === "pdf" || value === "word" || value === "html";
}

export const DEFAULT_LETTERHEAD_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>Briefpapier</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: system-ui, sans-serif; font-size: 11pt; color: #111827; }
    .letterhead-header { border-bottom: 1px solid #d1d5db; padding-bottom: 12px; margin-bottom: 24px; }
    .letterhead-body { min-height: 180mm; }
  </style>
</head>
<body>
  <header class="letterhead-header">
    <strong>{{company.display_name}}</strong><br />
    {{company.address_line1}} · {{company.postal_code}} {{company.city}}
  </header>
  <main class="letterhead-body">
    {{document.body}}
  </main>
</body>
</html>`;
