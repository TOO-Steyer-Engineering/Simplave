"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { useAiChatBridge } from "@/lib/ai/ai-chat-bridge-context";
import type { FinanceRowAiContext } from "@/lib/finance/finance-row-ai-context";

type Props = {
  context: FinanceRowAiContext;
  disabled?: boolean;
  onBeforeExplain?: () => void;
};

export function FinanceRowExplainButton({ context, disabled, onBeforeExplain }: Props) {
  const t = useT();
  const { explainFinanceRow } = useAiChatBridge();

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={disabled}
      title={disabled ? t("finance.aiExplain.unavailable") : undefined}
      className="h-8 w-full gap-1.5 text-xs"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        onBeforeExplain?.();
        explainFinanceRow(context, t("finance.aiExplain.userPrompt", { label: context.rowLabel }));
      }}
    >
      <Sparkles className="size-3.5 shrink-0" aria-hidden />
      {t("finance.aiExplain.button")}
    </Button>
  );
}
