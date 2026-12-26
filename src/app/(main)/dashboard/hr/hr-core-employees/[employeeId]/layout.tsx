import { notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";

/** Unterrouten (PDF, Upload, …) — kein Shell-L3; Detail-UI lebt im Hub. */
export default async function EmployeeDetailLayout({
  params,
  children,
}: {
  params: Promise<{ employeeId: string }>;
  children: React.ReactNode;
}) {
  const { employeeId } = await params;
  const supabase = await createClient();
  const { data: employee } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) notFound();

  return children;
}
