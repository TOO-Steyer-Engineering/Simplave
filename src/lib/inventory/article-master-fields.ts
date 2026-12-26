function blankToNull(value: FormDataEntryValue | null): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? text : null;
}

export type ArticleMasterFields = {
  manufacturer: string | null;
  serial_number: string | null;
  supplier_name: string | null;
};

export function parseArticleMasterFields(form: FormData): ArticleMasterFields {
  return {
    manufacturer: blankToNull(form.get("manufacturer")),
    serial_number: blankToNull(form.get("serial_number")),
    supplier_name: blankToNull(form.get("supplier_name")),
  };
}
