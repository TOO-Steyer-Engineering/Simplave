"use client";

import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import {
  AtlasSignatureSuggestError,
  requestAtlasSignatureSuggest,
  type AtlasSignatureSuggestKind,
  type AtlasSignatureSuggestVariant,
} from "@/lib/mail/atlas-signature-suggest";

export function AtlasSignatureSuggestBar({
  kind,
  placeholders,
  locale,
  onVariants,
}: {
  kind: AtlasSignatureSuggestKind;
  placeholders: Record<string, string>;
  locale: string;
  onVariants: (variants: AtlasSignatureSuggestVariant[]) => void;
}) {
  const t = useT();
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(withInstruction: boolean) {
    const text = instruction.trim();
    if (withInstruction && !text) return;
    setBusy(true);
    setError(null);
    try {
      const variants = await requestAtlasSignatureSuggest({
        kind,
        instruction: withInstruction ? text : null,
        placeholders,
        locale,
      });
      onVariants(variants);
      if (withInstruction) setInstruction("");
    } catch (err) {
      if (err instanceof AtlasSignatureSuggestError && err.status === 503) {
        setError(t("mail.ai.unavailable"));
      } else {
        setError(t("settings.mailSignature.atlasSuggestFailed"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void run(false)}
        >
          <RefreshCw className={busy ? "animate-spin" : undefined} />
          {t("settings.mailSignature.atlasRegenerate")}
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void run(true);
              }
            }}
            placeholder={t("settings.mailSignature.atlasInstructionPlaceholder")}
            disabled={busy}
            maxLength={500}
            aria-label={t("settings.mailSignature.atlasInstructionPlaceholder")}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || !instruction.trim()}
            onClick={() => void run(true)}
          >
            <Sparkles />
            {t("settings.mailSignature.atlasAdjust")}
          </Button>
        </div>
      </div>
      {busy ? (
        <p className="text-xs text-[var(--shell-text-muted)]">{t("mail.ai.working")}</p>
      ) : null}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : null}
    </div>
  );
}
