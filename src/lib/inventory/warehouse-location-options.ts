export type WarehouseLocationAddress = {
  id: string;
  name: string;
  street?: string | null;
  house_no?: string | null;
  postal_code?: string | null;
  city?: string | null;
};

function joinParts(parts: Array<string | null | undefined>): string {
  return parts.map((part) => part?.trim()).filter(Boolean).join(" ");
}

export function warehouseLocationOptionLabel(address: Omit<WarehouseLocationAddress, "id">): string {
  const name = address.name.trim();
  const streetLine = joinParts([address.street, address.house_no]);
  const cityLine = joinParts([address.postal_code, address.city]);
  const details = [streetLine, cityLine].filter(Boolean).join(", ");
  return details ? `${name} — ${details}` : name;
}

export function warehouseLocationOptions(
  addresses: WarehouseLocationAddress[],
): Array<{ id: string; label: string }> {
  return addresses.map((address) => ({
    id: address.id,
    label: warehouseLocationOptionLabel(address),
  }));
}
