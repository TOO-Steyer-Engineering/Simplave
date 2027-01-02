import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { OutgoingMailFile } from "@/lib/mail/send";
import { printHtmlWithGotenberg } from "@/lib/pdf/gotenberg.server";

import { checkTemplateHtml, renderTemplate, templatePdfFileName, withPrintCsp } from "./html-template";

export type TemplateAttachmentRef = {
  template_id: string;
  values?: Record<string, unknown>;
  file_name?: string;
};

export type RenderedTemplate = {
  file: OutgoingMailFile;
  format: "pdf" | "html";
  missing: string[];
  templateName: string;
};

/** Legt die Vorlage den Seitenrand per CSS (@page) fest, gilt ihrer; sonst rund 1 cm. */
function pageMargin(html: string) {
  const m = /@page\b/iu.test(html) ? 0 : 40;
  return { top: m, right: m, bottom: m, left: m };
}

/**
 * Lädt die Vorlage (mit den Rechten der Person), füllt sie und druckt sie als PDF.
 * Läuft der PDF-Dienst nicht, kommt die ausgefüllte HTML-Datei zurück (format "html").
 */
export async function renderTemplateAttachment(
  supabase: SupabaseClient,
  ref: TemplateAttachmentRef,
): Promise<RenderedTemplate> {
  const { data, error } = await supabase
    .from("document_templates")
    .select("id, name, html")
    .eq("id", ref.template_id)
    .maybeSingle();
  if (error || !data) throw new Error("Template not found in the active company.");
  const tpl = data as { id: string; name: string; html: string };
  const check = checkTemplateHtml(tpl.html);
  if (!check.ok) throw new Error(check.error);

  const filled = renderTemplate(tpl.html, ref.values ?? {});
  const printable = withPrintCsp(filled.html);
  const fileName = templatePdfFileName(ref.file_name?.replace(/\.pdf$/iu, "") || tpl.name);
  const pdf = await printHtmlWithGotenberg({ html: printable, margin: pageMargin(tpl.html), title: tpl.name });
  if (pdf) {
    return {
      file: { filename: fileName, contentType: "application/pdf", content: pdf },
      format: "pdf",
      missing: filled.missing,
      templateName: tpl.name,
    };
  }
  return {
    file: {
      filename: fileName.replace(/\.pdf$/u, ".html"),
      contentType: "text/html",
      content: new TextEncoder().encode(printable),
    },
    format: "html",
    missing: filled.missing,
    templateName: tpl.name,
  };
}
