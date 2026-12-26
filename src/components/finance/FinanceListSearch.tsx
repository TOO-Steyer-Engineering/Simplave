"use client";

import { ListBrowseSearch } from "@/components/ui/list-browse-search";

type Props = {
  value: string;
  onChange: (value: string) => void;
  toolbarEnd?: React.ReactNode;
};

export function FinanceListSearch({ value, onChange, toolbarEnd }: Props) {
  return (
    <ListBrowseSearch
      id="finance-list-search"
      value={value}
      onChange={onChange}
      toolbarEnd={toolbarEnd}
    />
  );
}
