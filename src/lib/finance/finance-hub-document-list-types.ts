import type { ReactNode } from "react";

export type FinanceHubDocumentViewField = {
  labelKey: string;
  value: string;
};

export type FinanceHubDocumentViewData = {
  id: string;
  documentNumber: string;
  displayName: string;
  status: string;
  detailHref: string;
  titleKey: string;
  statusLabelPrefix: string;
  fields: FinanceHubDocumentViewField[];
};

export type FinanceHubDocumentBrowseRow = {
  id: string;
  documentNumber: string;
  displayName: string;
  status: string;
  detailHref: string;
};

export type FinanceHubDocumentExtraColumnFilter<T> =
  | { kind: "date"; getValue: (row: T) => string | null | undefined }
  | { kind: "amount"; getValue: (row: T) => number | null | undefined }
  | { kind: "text"; getValue: (row: T) => string | null | undefined }
  | {
      kind: "select";
      getValue: (row: T) => string;
      buildOptions?: (rows: T[]) => { value: string; label: string }[];
    };

export type FinanceHubDocumentExtraColumn<T extends FinanceHubDocumentBrowseRow> = {
  header: string;
  headClassName: string;
  cellClassName?: string;
  renderCell: (row: T) => ReactNode;
  filter?: FinanceHubDocumentExtraColumnFilter<T>;
};
