import { redirect } from "next/navigation";

export default async function SupportTicketNewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  qs.set("create", "1");

  for (const [key, value] of Object.entries(params)) {
    if (key === "create" || value == null) continue;
    if (Array.isArray(value)) {
      for (const entry of value) qs.append(key, entry);
    } else {
      qs.set(key, value);
    }
  }

  redirect(`/support/tickets?${qs.toString()}`);
}
