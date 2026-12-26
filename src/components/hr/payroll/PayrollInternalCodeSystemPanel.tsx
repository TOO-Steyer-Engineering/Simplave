"use client";

import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { OVERVIEW_PANEL_SURFACE_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

const LINE_TYPES = [
  "time",
  "absence",
  "allowance",
  "one_off",
  "deduction",
  "benefit",
  "memo",
] as const;

export type PayrollInputCodeRow = {
  id: string;
  line_type: string;
  code: string;
  default_unit: string;
  description: string;
  sort_order: number;
};

type Props = {
  codes: readonly PayrollInputCodeRow[];
  title: string;
  description: string;
  hintTitle: string;
  hintText: string;
  lineTypeLabel: (lineType: string) => string;
};

export function PayrollInternalCodeSystemPanel({
  codes,
  title,
  description,
  hintTitle,
  hintText,
  lineTypeLabel,
}: Props) {
  const grouped = LINE_TYPES.map((type) => ({
    type,
    codes: codes.filter((c) => c.line_type === type),
  })).filter((g) => g.codes.length > 0);

  return (
    <div className="space-y-4">
      <div className={cn(OVERVIEW_PANEL_SURFACE_CLASS, "space-y-3 p-4")}>
        <div>
          <h2 className="text-sm font-semibold ui-text-strong">{title}</h2>
          <p className="mt-1 text-sm ui-text-muted">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="tabular-nums">
            {codes.length}
          </Badge>
          {grouped.map(({ type, codes: typeCodes }) => (
            <Badge key={type} variant="neutral">
              {lineTypeLabel(type)} ({typeCodes.length})
            </Badge>
          ))}
        </div>
      </div>

      <Accordion
        defaultValue={grouped[0] ? [grouped[0].type] : []}
        className="space-y-1.5"
      >
        {grouped.map(({ type, codes: typeCodes }) => (
          <AccordionItem
            key={type}
            value={type}
            className={cn(OVERVIEW_PANEL_SURFACE_CLASS, "overflow-hidden rounded-lg p-0")}
          >
            <AccordionTrigger className="w-full px-3 py-2 hover:no-underline [&>svg]:text-muted-foreground">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="min-w-0 flex-1 text-sm font-semibold ui-text-strong">
                  {lineTypeLabel(type)}
                </span>
                <Badge variant="secondary" className="shrink-0 tabular-nums">
                  {typeCodes.length}
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="border-t border-[var(--shell-border-subtle)] px-3 pb-3">
              <div className="grid gap-1.5 pt-2 sm:grid-cols-2 xl:grid-cols-3">
                {typeCodes.map((codeRow) => (
                  <div
                    key={codeRow.id}
                    className="flex min-w-0 items-start gap-2 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-2 py-1.5"
                  >
                    <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                      {codeRow.code}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-snug ui-text-strong">{codeRow.description}</p>
                      <p className="mt-0.5 text-[10px] ui-text-faint">{codeRow.default_unit}</p>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <div className="ui-theme-hint-panel">
        <p className="ui-theme-hint-panel-title">{hintTitle}</p>
        <p className="ui-theme-hint-panel-body">{hintText}</p>
      </div>
    </div>
  );
}
