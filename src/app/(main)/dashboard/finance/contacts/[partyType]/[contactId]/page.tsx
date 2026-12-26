import { redirect } from "next/navigation";
import { partnersContactsHubUrl } from "@/lib/finance/partners-contacts-hub-url";

export default async function FinanceContactDetailPage({
  params,
}: {
  params: Promise<{ partyType: string; contactId: string }>;
}) {
  const { partyType, contactId } = await params;
  redirect(
    partnersContactsHubUrl({
      contactId,
      partyType,
      detailTab: "core",
    }),
  );
}
