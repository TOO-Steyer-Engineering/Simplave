/**
 * Erzeugt das Outlook-Signaturdokument.
 *
 * Outlook-Desktop rendert mit der Word-Engine: externe Stylesheets greifen
 * nicht, deshalb muss alles inline stehen. Die Datei gehört unter
 * %APPDATA%\Microsoft\Signatures.
 *
 * Microsoft Graph bietet keine API für Postfach-Signaturen — dieser Export ist
 * bewusst eine manuelle Übernahme.
 */

const FILENAME_ALLOWED = /[^A-Za-z0-9ÄÖÜäöüß._-]+/g;

export function buildOutlookSignatureDocument(input: {
  signatureHtml: string;
  companyName: string;
}): { filename: string; html: string } {
  const base = input.companyName
    .trim()
    .replace(FILENAME_ALLOWED, "-")
    // "Hoch- und Tiefbau" ergaebe sonst "Hoch--und-Tiefbau".
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  const filename = `${base || "Signatur"}.htm`;

  const html = [
    "<html>",
    "<head>",
    '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">',
    "</head>",
    '<body style="margin:0;font-family:Segoe UI, Arial, sans-serif;font-size:10pt;color:#000000">',
    input.signatureHtml,
    "</body>",
    "</html>",
  ].join("\n");

  return { filename, html };
}
