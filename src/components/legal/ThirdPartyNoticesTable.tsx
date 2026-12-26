"use client";

import { CircleHelp, ExternalLink } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type ThirdPartyNoticeRow = {
  package_name: string;
  package_version: string | null;
  license_name: string;
  copyright_notice: string | null;
  source_url: string | null;
  notice_text: string | null;
  source_type?: string | null;
};

type ThirdPartyNoticesTableProps = {
  notices: ThirdPartyNoticeRow[];
  emptyLabel: string;
  grouped?: boolean;
};

function NoticeHintButton({ hint, label }: { hint: string; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7 text-muted-foreground"
            aria-label={label}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs whitespace-normal">
        {hint}
      </TooltipContent>
    </Tooltip>
  );
}

function NoticeActions({
  notice,
  hintLabel,
  sourceLabel,
}: {
  notice: ThirdPartyNoticeRow;
  hintLabel: string;
  sourceLabel: string;
}) {
  const hint = notice.notice_text ?? notice.copyright_notice;

  if (!hint && !notice.source_url) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="flex items-center justify-end gap-0.5">
      {hint ? <NoticeHintButton hint={hint} label={hintLabel} /> : null}
      {notice.source_url ? (
        <a
          href={notice.source_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={sourceLabel}
          className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

function NoticeTable({
  title,
  notices,
  columns,
  hintLabel,
  sourceLabel,
}: {
  title?: string;
  notices: ThirdPartyNoticeRow[];
  columns: {
    component: string;
    version: string;
    license: string;
    notice: string;
  };
  hintLabel: string;
  sourceLabel: string;
}) {
  if (notices.length === 0) return null;

  return (
    <div className="space-y-3">
      {title ? <h3 className="text-sm font-semibold leading-snug">{title}</h3> : null}
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[38%]">{columns.component}</TableHead>
            <TableHead className="w-[18%]">{columns.version}</TableHead>
            <TableHead className="w-[34%]">{columns.license}</TableHead>
            <TableHead className="w-[10%] text-right">{columns.notice}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {notices.map((notice, index) => (
            <TableRow key={`${notice.package_name}-${notice.package_version ?? index}`}>
              <TableCell className="align-top font-medium whitespace-normal break-words">
                {notice.package_name}
              </TableCell>
              <TableCell className="align-top text-muted-foreground whitespace-nowrap">
                {notice.package_version ?? "—"}
              </TableCell>
              <TableCell className="align-top whitespace-normal break-words">{notice.license_name}</TableCell>
              <TableCell className="text-right">
                <NoticeActions
                  notice={notice}
                  hintLabel={hintLabel}
                  sourceLabel={sourceLabel}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function ThirdPartyNoticesTable({
  notices,
  emptyLabel,
  grouped = true,
}: ThirdPartyNoticesTableProps) {
  const { t } = useI18n();
  const filteredNotices = notices.filter((notice) => notice.package_name !== "n8n");

  if (filteredNotices.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  const columns = {
    component: t("legal.licenses.table.component"),
    version: t("legal.licenses.table.version"),
    license: t("legal.licenses.table.license"),
    notice: t("legal.licenses.table.notice"),
  };
  const hintLabel = t("legal.licenses.table.hintAria");
  const sourceLabel = t("legal.footerDialog.source");

  if (!grouped) {
    return (
      <NoticeTable
        notices={filteredNotices}
        columns={columns}
        hintLabel={hintLabel}
        sourceLabel={sourceLabel}
      />
    );
  }

  const npmNotices = filteredNotices.filter((notice) => notice.source_type === "npm");
  const dockerNotices = filteredNotices.filter((notice) => notice.source_type === "docker");
  const otherNotices = filteredNotices.filter(
    (notice) => notice.source_type !== "npm" && notice.source_type !== "docker",
  );

  return (
    <div className="space-y-6">
      <NoticeTable
        title={npmNotices.length > 0 ? t("legal.licenses.sections.npm") : undefined}
        notices={npmNotices}
        columns={columns}
        hintLabel={hintLabel}
        sourceLabel={sourceLabel}
      />
      <NoticeTable
        title={dockerNotices.length > 0 ? t("legal.licenses.sections.docker") : undefined}
        notices={dockerNotices}
        columns={columns}
        hintLabel={hintLabel}
        sourceLabel={sourceLabel}
      />
      <NoticeTable
        title={otherNotices.length > 0 ? t("legal.licenses.sections.other") : undefined}
        notices={otherNotices}
        columns={columns}
        hintLabel={hintLabel}
        sourceLabel={sourceLabel}
      />
    </div>
  );
}
