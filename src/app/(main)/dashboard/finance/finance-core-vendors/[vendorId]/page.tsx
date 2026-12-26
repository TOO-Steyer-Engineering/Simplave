import { redirect } from "next/navigation";
import { partnersVendorsHubUrl } from "@/lib/finance/partners-vendors-hub-url";

export default async function VendorDetailPage({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}) {
  const { vendorId } = await params;
  redirect(partnersVendorsHubUrl({ vendorId, detailTab: "core" }));
}
