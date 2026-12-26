import { redirect } from "next/navigation";
import { partnersCustomersHubUrl } from "@/lib/finance/partners-customers-hub-url";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  redirect(partnersCustomersHubUrl({ customerId, detailTab: "core" }));
}
