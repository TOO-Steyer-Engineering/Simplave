"use client";

import * as React from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";

function CopyValueButton({ value }: { value: string }) {
  const t = useT();
  const [copied, setCopied] = React.useState(false);
  const copyLabel = t("common.copy");
  const copiedLabel = t("configureAi.copied");

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0 text-[var(--shell-text-muted)] hover:text-[var(--shell-text-primary)]"
      aria-label={copied ? copiedLabel : copyLabel}
      title={copied ? copiedLabel : copyLabel}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard-Zugriff kann blockiert sein; still ignorieren.
        }
      }}
    >
      {copied ? (
        <CheckIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <CopyIcon className="size-3.5" aria-hidden="true" />
      )}
    </Button>
  );
}

export function ConfigureStatusRow({
  label,
  value,
  copyable = false,
}: {
  label: string;
  value: string;
  copyable?: boolean;
}) {
  return (
    <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
      <dt className="break-words text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--shell-text-muted)] [overflow-wrap:anywhere]">
        {label}
      </dt>
      <dd className="min-w-0 flex items-center gap-0.5 text-sm text-[var(--shell-text-primary)]">
        <span className="min-w-0 [overflow-wrap:anywhere] [word-break:break-word]">
          {value}
        </span>
        {copyable ? <CopyValueButton value={value} /> : null}
      </dd>
    </div>
  );
}
