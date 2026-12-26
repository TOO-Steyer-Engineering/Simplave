"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { FinanceCoreLineInput } from "@/lib/finance/finance-line-item-totals";
import { importOfferLineItemsAction } from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import { useT } from "@/i18n/useT";
import { parseOfferPositionSheet } from "@/lib/finance/offer-position-import";
import { appToast } from "@/lib/ui/app-toast";

const TEMPLATE_HEADERS = ["Beschreibung", "Details", "Menge", "Einheit", "Stückpreis"];
const TEMPLATE_EXAMPLE = ["Montage Schaltschrank", "inkl. Verdrahtung und Prüfprotokoll", 1, "Stk", 780];

export function OfferPositionsImport({ offerId, existingCount = 0 }: { offerId: string; existingCount?: number }) {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  // Gibt es schon Positionen, fragt der Import: ersetzen oder anhängen.
  const [askLines, setAskLines] = useState<FinanceCoreLineInput[] | null>(null);

  async function runImport(lines: FinanceCoreLineInput[], mode: "append" | "replace") {
    setPending(true);
    try {
      const result = await importOfferLineItemsAction(offerId, lines, mode);
      if (!result.ok) {
        appToast.error(t("financeOffers.importFailed"));
        return;
      }
      appToast.success(t("financeOffers.importSuccess", { count: result.count }));
      router.refresh();
    } finally {
      setPending(false);
      setAskLines(null);
    }
  }

  function downloadTemplate() {
    const sheet = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, TEMPLATE_EXAMPLE]);
    sheet["!cols"] = [{ wch: 36 }, { wch: 48 }, { wch: 12 }, { wch: 14 }, { wch: 14 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Positionen");
    XLSX.writeFile(book, "Angebotspositionen-Vorlage.xlsx");
  }

  async function onFile(file: File) {
    setPending(true);
    try {
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      let parsed: ReturnType<typeof parseOfferPositionSheet> = { ok: false, error: "no_header" };
      for (const name of book.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(book.Sheets[name], {
          header: 1,
          raw: true,
          defval: "",
        }) as unknown[][];
        const next = parseOfferPositionSheet(rows);
        parsed = next;
        if (next.ok) break;
      }
      if (!parsed.ok) {
        const message =
          parsed.error === "invalid_row"
            ? t("financeOffers.importInvalidRow", { row: parsed.row ?? 0 })
            : parsed.error === "too_many"
              ? t("financeOffers.importTooMany")
              : t("financeOffers.importEmpty");
        appToast.error(message);
        return;
      }
      if (existingCount > 0) {
        setAskLines(parsed.lines);
        return;
      }
      await runImport(parsed.lines, "append");
    } catch {
      appToast.error(t("financeOffers.importFailed"));
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
        {t("financeOffers.downloadTemplate")}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
      >
        {t("financeOffers.importExcel")}
      </Button>
      <AlertDialog open={askLines !== null} onOpenChange={(open) => !open && !pending && setAskLines(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("financeOffers.importModeTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("financeOffers.importModeDescription", { existing: existingCount, count: askLines?.length ?? 0 })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              data-import-mode="append"
              onClick={() => askLines && void runImport(askLines, "append")}
            >
              {t("financeOffers.importAppend")}
            </Button>
            <Button
              type="button"
              disabled={pending}
              data-import-mode="replace"
              onClick={() => askLines && void runImport(askLines, "replace")}
            >
              {t("financeOffers.importReplace")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onFile(file);
        }}
      />
    </div>
  );
}
