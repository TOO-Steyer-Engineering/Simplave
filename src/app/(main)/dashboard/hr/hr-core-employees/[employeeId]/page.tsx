import { redirect } from "next/navigation";
import { employeeDetailHref } from "@/lib/hr/employee-detail-href";

function readParam(
  sp: Record<string, string | string[] | undefined>,
  key: string,
): string {
  const value = sp[key];
  if (Array.isArray(value)) return (value[0] ?? "").trim();
  if (typeof value === "string") return value.trim();
  return "";
}

/** Legacy-Detailroute → Master–Detail-Hub mit Query-Parametern. */
export default async function EmployeeDetailRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ employeeId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { employeeId } = await params;
  const sp = (await Promise.resolve(searchParams)) ?? {};
  const tab = readParam(sp, "tab") || "core";
  const ok = readParam(sp, "ok");
  const error = readParam(sp, "error");

  redirect(
    employeeDetailHref(employeeId, tab, {
      ok: ok || undefined,
      error: error || undefined,
    }),
  );
}
