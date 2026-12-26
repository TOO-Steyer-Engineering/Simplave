/** Aus einer Kundenbestellung (PDF/Foto) gelesene Angaben. */
export type CustomerOrderLine = {
  position: string | null;
  articleNumber: string | null;
  description: string;
  quantity: number | null;
  unit: string | null;
  /** Einzelpreis netto in Minor-Einheiten (Cent). */
  unitPriceMinor: number | null;
  /** Positionssumme netto in Minor-Einheiten. */
  lineTotalMinor: number | null;
};

export type ExtractedCustomerOrder = {
  orderNumber: string | null;
  orderDate: string | null;
  currencyCode: string | null;
  totalNetMinor: number | null;
  lines: CustomerOrderLine[];
};
