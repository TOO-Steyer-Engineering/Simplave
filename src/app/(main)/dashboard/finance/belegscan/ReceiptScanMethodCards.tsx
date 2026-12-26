"use client";

import { Camera, PenLine, ScanLine, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import type { ReceiptExtractionMethod } from "@/lib/finance/receipt-scan/types";

const RS = "finance.receiptScan";

type Props = {
  aiEnabled: boolean;
  disabled?: boolean;
  className?: string;
  selectedMethod: ReceiptExtractionMethod | null;
  onSelect: (method: ReceiptExtractionMethod) => void;
  onTakePhoto: (method: ReceiptExtractionMethod) => void;
  onChooseFile: (method: ReceiptExtractionMethod) => void;
  onManualWithoutFile: () => void;
};

export function ReceiptScanMethodCards({
  aiEnabled,
  disabled = false,
  className,
  selectedMethod,
  onSelect,
  onTakePhoto,
  onChooseFile,
  onManualWithoutFile,
}: Props) {
  const { t } = useI18n();

  const cards: {
    method: ReceiptExtractionMethod;
    icon: typeof Sparkles;
    title: string;
    hint: string;
    enabled: boolean;
  }[] = [
    {
      method: "ai",
      icon: Sparkles,
      title: t(`${RS}.methodAiTitle`),
      hint: aiEnabled ? t(`${RS}.methodAiHint`) : t(`${RS}.methodAiDisabledHint`),
      enabled: aiEnabled,
    },
    {
      method: "ocr",
      icon: ScanLine,
      title: t(`${RS}.methodOcrTitle`),
      hint: t(`${RS}.methodOcrHint`),
      enabled: true,
    },
    {
      method: "manual",
      icon: PenLine,
      title: t(`${RS}.methodManualTitle`),
      hint: t(`${RS}.methodManualHint`),
      enabled: true,
    },
  ];

  const connectionReady =
    Boolean(selectedMethod) && !disabled && !(selectedMethod === "ai" && !aiEnabled);

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-2">
        {cards.map((card) => {
          const Icon = card.icon;
          const isDisabled = disabled || !card.enabled;
          const selected = selectedMethod === card.method;
          return (
            <button
              key={card.method}
              type="button"
              aria-label={card.title}
              aria-pressed={selected}
              disabled={isDisabled}
              onClick={() => onSelect(card.method)}
              className={cn(
                "flex w-full min-w-0 items-start gap-3 rounded-[5px] border border-border bg-card p-3 text-left text-sm",
                selected && "border-primary ring-2 ring-primary/25",
                isDisabled && "opacity-50",
              )}
            >
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block font-semibold">{card.title}</span>
                <span className="block text-sm font-normal text-muted-foreground">{card.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div data-slot="receipt-scan-connection" className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t(`${RS}.stepUpload`)}</p>
        <p className="text-xs text-muted-foreground">{t(`${RS}.methodSourceHint`)}</p>
        <Button
          type="button"
          variant="default"
          size="sm"
          className="h-11 w-full gap-2"
          disabled={!connectionReady}
          onClick={() => {
            if (!selectedMethod) return;
            onTakePhoto(selectedMethod);
          }}
        >
          <Camera className="size-4 shrink-0" aria-hidden />
          {t(`${RS}.takePhoto`)}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-11 w-full gap-2"
          disabled={!connectionReady}
          onClick={() => {
            if (!selectedMethod) return;
            onChooseFile(selectedMethod);
          }}
        >
          <Upload className="size-4 shrink-0" aria-hidden />
          {t(`${RS}.browseFiles`)}
        </Button>
        {selectedMethod === "manual" ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10 w-full"
            disabled={disabled}
            onClick={() => onManualWithoutFile()}
          >
            {t(`${RS}.methodManualWithoutFile`)}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
