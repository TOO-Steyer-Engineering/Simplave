import type { DatevMapping } from "./types";

function mapping(
  skr: DatevMapping["skr"],
  accounts: DatevMapping["accounts"],
  taxKeys: DatevMapping["taxKeys"],
): DatevMapping {
  return { skr, accounts, taxKeys };
}

/** SKR 03 defaults: Erlöse 84xx/83xx, Bank 1200, Vorsteuer-BU 9. */
export function skr03Preset(): DatevMapping {
  return mapping(
    "SKR03",
    {
      bank: "1200",
      debtorBase: 10000,
      creditorBase: 70000,
      revenueByTaxBps: { 1900: "8400", 700: "8300", 0: "8100" },
      expenseDefault: "4980",
    },
    {
      salesByTaxBps: { 1900: "3", 700: "2", 0: "" },
      purchaseByTaxBps: { 1900: "9", 700: "8", 0: "" },
    },
  );
}

/** SKR 04 defaults: Erlöse 44xx/43xx, Bank 1800. */
export function skr04Preset(): DatevMapping {
  return mapping(
    "SKR04",
    {
      bank: "1800",
      debtorBase: 10000,
      creditorBase: 70000,
      revenueByTaxBps: { 1900: "4400", 700: "4300", 0: "4100" },
      expenseDefault: "6300",
    },
    {
      salesByTaxBps: { 1900: "3", 700: "2", 0: "" },
      purchaseByTaxBps: { 1900: "9", 700: "8", 0: "" },
    },
  );
}

export function presetForSkr(skr: DatevMapping["skr"]): DatevMapping {
  return skr === "SKR04" ? skr04Preset() : skr03Preset();
}
