"use client";

import Link from "next/link";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

type Props = {
  csvHref: string;
  excelHref: string;
  csvLabel: string;
  excelLabel: string;
  intro: string;
};

export function FinanceListCsvExportActions({
  csvHref,
  excelHref,
  csvLabel,
  excelLabel,
  intro,
}: Props) {
  return (
    <>
      <HoverCard>
        <HoverCardTrigger
          delay={10}
          closeDelay={100}
          render={
            <Button
              variant="outline"
              size="icon-sm"
              nativeButton={false}
              render={<Link href={csvHref} aria-label={csvLabel} />}
            />
          }
        >
          <FileDown aria-hidden />
        </HoverCardTrigger>
        <HoverCardContent
          side="bottom"
          align="end"
          sideOffset={8}
          className="flex w-64 flex-col gap-0.5"
        >
          <div className="font-semibold">{csvLabel}</div>
          <div className="text-xs text-muted-foreground">{intro}</div>
        </HoverCardContent>
      </HoverCard>
      <HoverCard>
        <HoverCardTrigger
          delay={10}
          closeDelay={100}
          render={
            <Button
              variant="outline"
              size="icon-sm"
              nativeButton={false}
              render={<Link href={excelHref} aria-label={excelLabel} />}
            />
          }
        >
          <FileSpreadsheet aria-hidden />
        </HoverCardTrigger>
        <HoverCardContent
          side="bottom"
          align="end"
          sideOffset={8}
          className="flex w-64 flex-col gap-0.5"
        >
          <div className="font-semibold">{excelLabel}</div>
          <div className="text-xs text-muted-foreground">{intro}</div>
        </HoverCardContent>
      </HoverCard>
    </>
  );
}
