"use client";

import Link from "next/link";
import {
  AppTable,
  AppTableCell,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  OVERVIEW_AMOUNT_CELL_CLASS,
  OVERVIEW_AMOUNT_HEAD_CLASS,
  OVERVIEW_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

export type CentralSteeringAgingRow = {
  bucket: string;
  label: string;
  amountLabel: string;
  href: string;
};

export function CentralSteeringAgingTable({
  rows,
  bucketColLabel,
  amountColLabel,
}: {
  rows: CentralSteeringAgingRow[];
  bucketColLabel: string;
  amountColLabel: string;
}) {
  return (
    <AppTable scrollable={false} className={OVERVIEW_TABLE_CLASS}>
      <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
        <TableRow>
          <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{bucketColLabel}</AppTableHead>
          <AppTableHead className={OVERVIEW_AMOUNT_HEAD_CLASS}>{amountColLabel}</AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.bucket}>
            <AppTableCell className={LIST_TABLE_CELL_CLASS}>
              <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                {row.label}
              </Link>
            </AppTableCell>
            <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, OVERVIEW_AMOUNT_CELL_CLASS)}>
              {row.amountLabel}
            </AppTableCell>
          </TableRow>
        ))}
      </TableBody>
    </AppTable>
  );
}
