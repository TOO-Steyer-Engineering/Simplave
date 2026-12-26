import { readFile } from "node:fs/promises";
import path from "node:path";
import { render } from "takumi-pdf";
import { InvoiceMinimalDocument } from "@/components/pdf/blocks/invoice-minimal/invoice-minimal";
import type { InvoicePdfcnMinimalView } from "@/lib/finance/invoice-pdfcn-minimal";

async function loadInterFonts() {
  const dir = path.join(process.cwd(), "node_modules/@fontsource/inter/files");
  const regular = await readFile(path.join(dir, "inter-latin-400-normal.woff"));
  const bold = await readFile(path.join(dir, "inter-latin-700-normal.woff"));
  return [
    { name: "Helvetica", weight: 400 as const, data: regular },
    { name: "Helvetica", weight: 700 as const, data: bold },
    { name: "Courier", weight: 400 as const, data: regular },
    { name: "Courier", weight: 600 as const, data: bold },
    { name: "Courier", weight: 700 as const, data: bold },
  ];
}

export async function renderInvoicePdfcnMinimal(
  data: InvoicePdfcnMinimalView,
): Promise<Uint8Array> {
  const fonts = await loadInterFonts();
  return render(<InvoiceMinimalDocument data={data} />, {
    size: "a4",
    margin: 0,
    fonts,
    fontFamilies: ["Helvetica", "Courier", "sans-serif"],
    metadata: {
      title: `Invoice ${data.invoiceNumber}`,
      creator: "EasyERP",
    },
  });
}
