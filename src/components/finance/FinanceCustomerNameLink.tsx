"use client";

import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { useFinancePartyListDialog } from "@/components/finance/FinancePartyListDialogHost";

type Props = {
  customerId: string | null;
  name: string | null;
};

export function FinanceCustomerNameLink({ customerId, name }: Props) {
  const { openCustomer } = useFinancePartyListDialog();
  const displayName = name?.trim();

  if (!displayName) {
    return <>—</>;
  }

  if (!customerId) {
    return <span>{displayName}</span>;
  }

  return (
    <ListTablePrimaryLink label={displayName} onClick={() => openCustomer(customerId)} />
  );
}
