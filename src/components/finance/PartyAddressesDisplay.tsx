"use client";

import { useT } from "@/i18n/useT";

type AddressRow = {
  type: string;
  label?: string | null;
  company_name?: string | null;
  street: string;
  street2: string | null;
  postal_code: string;
  city: string;
  region: string | null;
  country_code: string;
  attention: string | null;
};

function addressHeading(
  address: AddressRow,
  typeLabels: Record<string, string>,
): string {
  const custom = address.label?.trim() || address.company_name?.trim();
  if (address.type === "other" && custom) return custom;
  return typeLabels[address.type] ?? address.type;
}

export function PartyAddressesDisplay({ addresses }: { addresses: AddressRow[] }) {
  const t = useT();

  const typeLabels: Record<string, string> = {
    main: t("financeParty.address.tabMain"),
    billing: t("financeParty.address.tabBilling"),
    shipping: t("financeParty.address.tabShipping"),
    other: t("financeParty.address.typeOther"),
  };

  const order = ["main", "billing", "shipping", "other"];
  const sorted = [...addresses].sort(
    (a, b) => order.indexOf(a.type) - order.indexOf(b.type),
  );

  return (
    <div className="ui-section p-4">
      <h2 className="mb-3 text-sm font-semibold">{t("financeParty.sectionAddress")}</h2>
      {sorted.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("financeParty.address.none")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((address) => (
            <div key={`${address.type}-${address.street}-${address.postal_code}`} className="rounded-[5px] border border-border p-3 text-sm">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {addressHeading(address, typeLabels)}
              </p>
              {address.attention ? <p>{address.attention}</p> : null}
              <p>{address.street}</p>
              {address.street2 ? <p>{address.street2}</p> : null}
              <p>
                {address.postal_code} {address.city}
              </p>
              {address.region ? <p>{address.region}</p> : null}
              <p className="text-muted-foreground">{address.country_code}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
