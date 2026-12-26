import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import CandidateDetailClient from "./CandidateDetailClient";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
type RoleJoinRow = { roles: { name: string }[] | null };
export default async function CandidateDetailPage({
 params,
}: {
 params: Promise<{ candidateId: string }>;
}) {
 const { candidateId } = await params;
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 // Check roles
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, auth.user?.email ?? null)) redirect("/dashboard");
 // HR+ License Check
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 // Fetch candidate
 const { data: candidate, error } = await supabase
 .from("hr_plus_candidates")
 .select("*, departments(name), locations(name)")
 .eq("id", candidateId)
 .single();
 if (error || !candidate) {
 redirect("/dashboard/hr/hr-plus-recruiting?error=candidate_not_found");
 }
 // Fetch activities
 const { data: activities } = await supabase
 .from("hr_plus_candidate_activities")
 .select("*")
 .eq("candidate_id", candidateId)
 .order("created_at", { ascending: false });
 // Fetch referral employee name if exists
 let referralName: string | null = null;
 if (candidate.referral_employee_id) {
 const { data: refEmp } = await supabase
 .from("hr_core_employees")
 .select("first_name, last_name")
 .eq("id", candidate.referral_employee_id)
 .single();
 if (refEmp) {
 referralName = `${refEmp.first_name} ${refEmp.last_name}`;
 }
 }
 // Pipeline stages (hardcoded for now, could be fetched from recruiting_pipelines)
 const stages = [
 "Bewerbung eingegangen",
 "CV Screening",
 "Telefoninterview",
 "Vor-Ort-Interview",
 "Angebot",
 "Eingestellt",
 "Abgesagt",
 ];
 return (
 <CandidateDetailClient
 candidate={candidate}
 activities={activities ?? []}
 referralName={referralName}
 stages={stages}
 />
 );
}
