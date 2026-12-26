"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { notifyHrLeaveDecided } from "@/lib/notifications/notify-hr-leave";

export async function decideLeaveRequest(formData: FormData) {
  const requestId = formData.get("request_id") as string;
  const decision = formData.get("decision") as string;
  const rejection_reason = formData.get("rejection_reason") as string | null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: request } = await supabase
    .from("hr_core_leave_requests")
    .select("id, tenant_id, employee_id")
    .eq("id", requestId)
    .maybeSingle();

  // Nur offene Anträge; wer entscheiden darf (HR oder Vorgesetzter, nie der eigene
  // Antrag), prüft die Datenbank (B-21). Keine Zeile geändert = nicht erlaubt.
  const { data: decided } = await supabase
    .from("hr_core_leave_requests")
    .update({
      status: decision === "approve" ? "APPROVED" : "REJECTED",
      rejection_reason: decision === "reject" ? rejection_reason : null,
      decided_at: new Date().toISOString(),
      decided_by: user.id,
    })
    .eq("id", requestId)
    .eq("status", "PENDING")
    .select("id");
  if (!decided || decided.length === 0) redirect("/dashboard/manager?error=decision_not_allowed");

  if (request?.id && request.tenant_id && request.employee_id) {
    await notifyHrLeaveDecided({
      tenantId: request.tenant_id as string,
      actorUserId: user.id,
      requestId: request.id as string,
      kind: "leave",
      approved: decision === "approve",
      employeeId: request.employee_id as string,
    });
  }

  redirect("/dashboard/manager?ok=decision");
}

export async function decideFlextimeRequest(formData: FormData) {
  const requestId = formData.get("request_id") as string;
  const decision = formData.get("decision") as string;
  const rejection_reason = formData.get("rejection_reason") as string | null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: request } = await supabase
    .from("hr_core_flextime_requests")
    .select("id, tenant_id, employee_id")
    .eq("id", requestId)
    .maybeSingle();

  // Nur offene Anträge; wer entscheiden darf (HR oder Vorgesetzter, nie der eigene
  // Antrag), prüft die Datenbank (B-21). Keine Zeile geändert = nicht erlaubt.
  const { data: decided } = await supabase
    .from("hr_core_flextime_requests")
    .update({
      status: decision === "approve" ? "APPROVED" : "REJECTED",
      rejection_reason: decision === "reject" ? rejection_reason : null,
      decided_at: new Date().toISOString(),
      decided_by: user.id,
    })
    .eq("id", requestId)
    .eq("status", "PENDING")
    .select("id");
  if (!decided || decided.length === 0) redirect("/dashboard/manager?error=decision_not_allowed");

  if (request?.id && request.tenant_id && request.employee_id) {
    await notifyHrLeaveDecided({
      tenantId: request.tenant_id as string,
      actorUserId: user.id,
      requestId: request.id as string,
      kind: "flextime",
      approved: decision === "approve",
      employeeId: request.employee_id as string,
    });
  }

  redirect("/dashboard/manager?ok=decision");
}
