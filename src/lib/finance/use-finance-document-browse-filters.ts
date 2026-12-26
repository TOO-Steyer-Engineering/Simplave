"use client";

import { useCallback, useMemo, useState } from "react";
import {
  compareFinanceBrowseValues,
  dateInFinanceBrowseRange,
  EMPTY_DATE_RANGE,
  isFinanceDateRangeActive,
  matchesFinanceAmountRange,
  type FinanceBrowseSortOrder,
  type FinanceDateRangeFilter,
} from "@/lib/finance/finance-document-browse-filter-utils";
import {
  useClearListSearchQuery,
} from "@/lib/search/use-list-search-query";

export type FinanceDocumentBrowseFilterOptions<T> = {
  getStatus?: (row: T) => string;
  getCustomerName?: (row: T) => string | null | undefined;
  getDocumentNumber?: (row: T) => string;
  getNetMinor?: (row: T) => number | null | undefined;
  getGrossMinor?: (row: T) => number | null | undefined;
  getTaxMinor?: (row: T) => number | null | undefined;
  getLevel?: (row: T) => number | null | undefined;
  getReason?: (row: T) => string | null | undefined;
  getDateValue?: (row: T, field: string) => string | null | undefined;
  dateFields?: string[];
  extraTextFields?: Array<{ key: string; getValue: (row: T) => string | null | undefined }>;
  extraSelectFields?: Array<{ key: string; getValue: (row: T) => string }>;
  extraAmountFields?: Array<{ key: string; getValue: (row: T) => number | null | undefined }>;
  getSortValue?: (row: T, column: string) => string | number | null | undefined;
  defaultSort?: { column: string; order: FinanceBrowseSortOrder };
};

export function useFinanceDocumentBrowseFilters<T>(
  rows: T[],
  getSearchableFields: (row: T) => Array<string | null | undefined>,
  options?: FinanceDocumentBrowseFilterOptions<T>,
  query = "",
) {
  const clearListSearchQuery = useClearListSearchQuery();
  const [statusFilter, setStatusFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [idFilter, setIdFilter] = useState("");
  const [netMin, setNetMin] = useState("");
  const [netMax, setNetMax] = useState("");
  const [grossMin, setGrossMin] = useState("");
  const [grossMax, setGrossMax] = useState("");
  const [taxMin, setTaxMin] = useState("");
  const [taxMax, setTaxMax] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");
  const [dateFilters, setDateFilters] = useState<Record<string, FinanceDateRangeFilter>>({});
  const [extraTextFilters, setExtraTextFilters] = useState<Record<string, string>>({});
  const [extraSelectFilters, setExtraSelectFilters] = useState<Record<string, string>>({});
  const [extraAmountMins, setExtraAmountMins] = useState<Record<string, string>>({});
  const [extraAmountMaxs, setExtraAmountMaxs] = useState<Record<string, string>>({});
  const defaultSort = options?.defaultSort;
  const [sort, setSortColumn] = useState(defaultSort?.column ?? "");
  const [order, setSortOrder] = useState<FinanceBrowseSortOrder>(defaultSort?.order ?? "asc");

  const getDateFilter = useCallback(
    (key: string): FinanceDateRangeFilter => dateFilters[key] ?? EMPTY_DATE_RANGE,
    [dateFilters],
  );

  const setDateFilterFrom = useCallback((key: string, from: string) => {
    setDateFilters((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? EMPTY_DATE_RANGE), from },
    }));
  }, []);

  const setDateFilterTo = useCallback((key: string, to: string) => {
    setDateFilters((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? EMPTY_DATE_RANGE), to },
    }));
  }, []);

  const filtered = useMemo(() => {
    let result = rows;

    if (statusFilter && options?.getStatus) {
      result = result.filter((row) => options.getStatus!(row) === statusFilter);
    }

    const customerQ = customerFilter.trim().toLowerCase();
    if (customerQ && options?.getCustomerName) {
      result = result.filter((row) =>
        options.getCustomerName!(row)?.toLowerCase().includes(customerQ),
      );
    }

    const idQ = idFilter.trim().toLowerCase();
    if (idQ && options?.getDocumentNumber) {
      result = result.filter((row) =>
        options.getDocumentNumber!(row).toLowerCase().includes(idQ),
      );
    }

    if (options?.getNetMinor && (netMin.trim() || netMax.trim())) {
      result = result.filter((row) =>
        matchesFinanceAmountRange(options.getNetMinor!(row), netMin, netMax),
      );
    }

    if (options?.getGrossMinor && (grossMin.trim() || grossMax.trim())) {
      result = result.filter((row) =>
        matchesFinanceAmountRange(options.getGrossMinor!(row), grossMin, grossMax),
      );
    }

    if (options?.getTaxMinor && (taxMin.trim() || taxMax.trim())) {
      result = result.filter((row) =>
        matchesFinanceAmountRange(options.getTaxMinor!(row), taxMin, taxMax),
      );
    }

    if (levelFilter && options?.getLevel) {
      result = result.filter((row) => String(options.getLevel!(row)) === levelFilter);
    }

    const reasonQ = reasonFilter.trim().toLowerCase();
    if (reasonQ && options?.getReason) {
      result = result.filter((row) =>
        options.getReason!(row)?.toLowerCase().includes(reasonQ),
      );
    }

    if (options?.dateFields && options.getDateValue) {
      for (const field of options.dateFields) {
        const range = dateFilters[field] ?? EMPTY_DATE_RANGE;
        if (!isFinanceDateRangeActive(range)) continue;
        result = result.filter((row) =>
          dateInFinanceBrowseRange(options.getDateValue!(row, field), range.from, range.to),
        );
      }
    }

    if (options?.extraTextFields) {
      for (const field of options.extraTextFields) {
        const qf = (extraTextFilters[field.key] ?? "").trim().toLowerCase();
        if (!qf) continue;
        result = result.filter((row) =>
          (field.getValue(row) ?? "").toLowerCase().includes(qf),
        );
      }
    }

    if (options?.extraSelectFields) {
      for (const field of options.extraSelectFields) {
        const sel = extraSelectFilters[field.key] ?? "";
        if (!sel) continue;
        result = result.filter((row) => field.getValue(row) === sel);
      }
    }

    if (options?.extraAmountFields) {
      for (const field of options.extraAmountFields) {
        const min = extraAmountMins[field.key] ?? "";
        const max = extraAmountMaxs[field.key] ?? "";
        if (!min.trim() && !max.trim()) continue;
        result = result.filter((row) =>
          matchesFinanceAmountRange(field.getValue(row), min, max),
        );
      }
    }

    const q = query.trim().toLowerCase();
    if (q) {
      result = result.filter((row) =>
        getSearchableFields(row).some((field) => field?.toLowerCase().includes(q)),
      );
    }

    if (sort && options?.getSortValue) {
      result = [...result].sort((a, b) =>
        compareFinanceBrowseValues(
          options.getSortValue!(a, sort),
          options.getSortValue!(b, sort),
          order,
        ),
      );
    }

    return result;
  }, [
    rows,
    query,
    statusFilter,
    customerFilter,
    idFilter,
    netMin,
    netMax,
    grossMin,
    grossMax,
    taxMin,
    taxMax,
    levelFilter,
    reasonFilter,
    dateFilters,
    extraTextFilters,
    extraSelectFilters,
    extraAmountMins,
    extraAmountMaxs,
    sort,
    order,
    getSearchableFields,
    options,
  ]);

  const amountFiltersActive =
    netMin.trim() !== "" ||
    netMax.trim() !== "" ||
    grossMin.trim() !== "" ||
    grossMax.trim() !== "" ||
    taxMin.trim() !== "" ||
    taxMax.trim() !== "" ||
    Object.values(extraAmountMins).some((v) => v.trim()) ||
    Object.values(extraAmountMaxs).some((v) => v.trim());

  const extraTextFiltersActive = Object.values(extraTextFilters).some((v) => v.trim());
  const extraSelectFiltersActive = Object.values(extraSelectFilters).some(Boolean);

  const dateFiltersActive = options?.dateFields?.some((field) =>
    isFinanceDateRangeActive(getDateFilter(field)),
  );

  const sortActive =
    defaultSort != null
      ? sort !== defaultSort.column || order !== defaultSort.order
      : sort !== "";

  const filtersActive =
    query.trim() !== "" ||
    statusFilter !== "" ||
    customerFilter.trim() !== "" ||
    idFilter.trim() !== "" ||
    amountFiltersActive ||
    levelFilter !== "" ||
    reasonFilter.trim() !== "" ||
    extraTextFiltersActive ||
    extraSelectFiltersActive ||
    Boolean(dateFiltersActive) ||
    sortActive;

  function setSort(column: string, sortOrder: FinanceBrowseSortOrder) {
    setSortColumn(column);
    setSortOrder(sortOrder);
  }

  function clearSort() {
    if (defaultSort) {
      setSortColumn(defaultSort.column);
      setSortOrder(defaultSort.order);
    } else {
      setSortColumn("");
      setSortOrder("asc");
    }
  }

  function resetFilters() {
    clearListSearchQuery();
    setStatusFilter("");
    setCustomerFilter("");
    setIdFilter("");
    setNetMin("");
    setNetMax("");
    setGrossMin("");
    setGrossMax("");
    setTaxMin("");
    setTaxMax("");
    setLevelFilter("");
    setReasonFilter("");
    setDateFilters({});
    setExtraTextFilters({});
    setExtraSelectFilters({});
    setExtraAmountMins({});
    setExtraAmountMaxs({});
    clearSort();
  }

  const setExtraTextFilter = useCallback((key: string, value: string) => {
    setExtraTextFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setExtraSelectFilter = useCallback((key: string, value: string) => {
    setExtraSelectFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setExtraAmountMin = useCallback((key: string, value: string) => {
    setExtraAmountMins((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setExtraAmountMax = useCallback((key: string, value: string) => {
    setExtraAmountMaxs((prev) => ({ ...prev, [key]: value }));
  }, []);

  return {
    query,
    statusFilter,
    setStatusFilter,
    customerFilter,
    setCustomerFilter,
    idFilter,
    setIdFilter,
    netMin,
    setNetMin,
    netMax,
    setNetMax,
    grossMin,
    setGrossMin,
    grossMax,
    setGrossMax,
    taxMin,
    setTaxMin,
    taxMax,
    setTaxMax,
    levelFilter,
    setLevelFilter,
    reasonFilter,
    setReasonFilter,
    getDateFilter,
    setDateFilterFrom,
    setDateFilterTo,
    isDateFilterActive: (key: string) => isFinanceDateRangeActive(getDateFilter(key)),
    extraTextFilters,
    setExtraTextFilter,
    extraSelectFilters,
    setExtraSelectFilter,
    extraAmountMins,
    extraAmountMaxs,
    setExtraAmountMin,
    setExtraAmountMax,
    sort,
    order,
    setSort,
    clearSort,
    filtered,
    filtersActive,
    resetFilters,
  };
}
