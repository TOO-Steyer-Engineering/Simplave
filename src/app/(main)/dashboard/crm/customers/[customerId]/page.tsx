import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default async function CrmCustomerDetailRedirect({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  redirect(Routes.finance.customer(customerId));
}
