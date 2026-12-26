"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { LIST_TABLE_PRIMARY_LINK_CLASS } from "@/lib/ui/list-table-patterns";

type ListTablePrimaryLinkProps = Omit<React.ComponentProps<"button">, "children"> & {
  label: string;
};

/** Klickbarer Name in Listen-Tabellen — Ellipsis bei Überbreite, voller Text im Tooltip. */
export function ListTablePrimaryLink({ label, className, ...props }: ListTablePrimaryLinkProps) {
  return (
    <button
      type="button"
      data-list-primary-link
      className={cn(LIST_TABLE_PRIMARY_LINK_CLASS, "select-text", className)}
      title={label}
      {...props}
    >
      {label}
    </button>
  );
}
