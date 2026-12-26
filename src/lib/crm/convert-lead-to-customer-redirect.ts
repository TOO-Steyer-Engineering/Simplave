import { Routes } from "@/lib/routes";

export function convertLeadToCustomerRedirectHref(input: {
  leadId: string;
  customerId: string;
  alreadyLinked: boolean;
  canFinanceRead: boolean;
}): string {
  const ok = input.alreadyLinked ? "exists" : "converted";
  if (input.canFinanceRead) {
    return `${Routes.finance.customer(input.customerId)}?ok=${ok}`;
  }
  return `${Routes.crm.lead(input.leadId)}?ok=${ok}`;
}
