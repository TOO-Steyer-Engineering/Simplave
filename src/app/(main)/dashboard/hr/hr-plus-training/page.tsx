import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/ui/datetime-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type TrainingSession = {
 id: string;
 title: string;
 description: string | null;
 trainer: string | null;
 location: string | null;
 start_datetime: string;
 end_datetime: string | null;
 max_participants: number | null;
 status: string;
 calendar_color: string | null;
 is_recurring: boolean;
 recurrence_pattern: string | null;
 qualification_catalog: { id: string; name: string } | null;
 training_participants: { id: string; employee_id: string; attendance_status: string }[];
};
type Employee = {
 id: string;
 first_name: string;
 last_name: string;
};
type QualificationCatalog = {
 id: string;
 name: string;
};
async function createSession(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenant_id = tenantData;
 if (!tenant_id) {
 redirect("/dashboard/hr/hr-plus-training?error=tenant_not_found");
 }
 const title = formData.get("title") as string;
 const description = formData.get("description") as string || null;
 const trainer = formData.get("trainer") as string || null;
 const location = formData.get("location") as string || null;
 const start_datetime = formData.get("start_datetime") as string;
 const end_datetime = formData.get("end_datetime") as string || null;
 const max_participants = formData.get("max_participants") as string;
 const qualification_id = formData.get("qualification_id") as string || null;
 if (!title || !start_datetime) {
 redirect("/dashboard/hr/hr-plus-training?error=missing_fields");
 }
 const { error } = await supabase.from("hr_plus_training_sessions").insert({
 tenant_id,
 title,
 description,
 trainer,
 location,
 start_datetime,
 end_datetime: end_datetime || null,
 max_participants: max_participants ? parseInt(max_participants, 10) : null,
 qualification_id: qualification_id || null,
 status: "SCHEDULED",
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=created");
}
async function addParticipant(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenant_id = tenantData;
 const session_id = formData.get("session_id") as string;
 const employee_id = formData.get("employee_id") as string;
 if (!session_id || !employee_id || !tenant_id) {
 redirect("/dashboard/hr/hr-plus-training?error=missing_data");
 }
 const { error } = await supabase.from("hr_plus_training_participants").insert({
 tenant_id,
 session_id,
 employee_id,
 attendance_status: "REGISTERED",
 });
 if (error && !error.message.includes("duplicate")) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=added");
}
async function updateAttendance(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const participant_id = formData.get("participant_id") as string;
 const status = formData.get("status") as string;
 if (!participant_id || !status) {
 redirect("/dashboard/hr/hr-plus-training?error=missing_data");
 }
 const { error } = await supabase
 .from("hr_plus_training_participants")
 .update({ attendance_status: status })
 .eq("id", participant_id);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=updated");
}
async function updateSession(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const session_id = formData.get("session_id") as string;
 const title = formData.get("title") as string;
 const description = (formData.get("description") as string) || null;
 const trainer = (formData.get("trainer") as string) || null;
 const loc = (formData.get("location") as string) || null;
 const start_datetime = formData.get("start_datetime") as string;
 const end_datetime = (formData.get("end_datetime") as string) || null;
 const max_participants = formData.get("max_participants") as string;
 const qualification_id = (formData.get("qualification_id") as string) || null;
 const sessionStatus = (formData.get("status") as string) || "SCHEDULED";
 const calendar_color = (formData.get("calendar_color") as string) || "#3B82F6";
 if (!session_id || !title || !start_datetime) {
 redirect("/dashboard/hr/hr-plus-training?error=missing_fields");
 }
 const { error } = await supabase
 .from("hr_plus_training_sessions")
 .update({
 title,
 description,
 trainer,
 location: loc,
 start_datetime,
 end_datetime: end_datetime || null,
 max_participants: max_participants ? parseInt(max_participants, 10) : null,
 qualification_id: qualification_id || null,
 status: sessionStatus,
 calendar_color,
 updated_at: new Date().toISOString(),
 })
 .eq("id", session_id);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=updated");
}
async function deleteSession(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const session_id = formData.get("session_id") as string;
 if (!session_id) redirect("/dashboard/hr/hr-plus-training?error=missing_id");
 // Delete participants first
 await supabase.from("hr_plus_training_participants").delete().eq("session_id", session_id);
 const { error } = await supabase.from("hr_plus_training_sessions").delete().eq("id", session_id);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=deleted");
}
async function removeParticipant(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const participant_id = formData.get("participant_id") as string;
 if (!participant_id) redirect("/dashboard/hr/hr-plus-training?error=missing_id");
 const { error } = await supabase.from("hr_plus_training_participants").delete().eq("id", participant_id);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-training?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath("/dashboard/hr/hr-plus-training");
 redirect("/dashboard/hr/hr-plus-training?ok=removed");
}
function generateIcsLink(session: TrainingSession): string {
 const start = new Date(session.start_datetime);
 const end = session.end_datetime ? new Date(session.end_datetime) : new Date(start.getTime() + 3600000);
 const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
 const lines = [
 "BEGIN:VCALENDAR",
 "VERSION:2.0",
 "PRODID:-//Simplave//Training//DE",
 "BEGIN:VEVENT",
 `DTSTART:${fmt(start)}`,
 `DTEND:${fmt(end)}`,
 `SUMMARY:${session.title}`,
 session.location ? `LOCATION:${session.location}` : "",
 session.description ? `DESCRIPTION:${session.description}` : "",
 session.trainer ? `ORGANIZER;CN=${session.trainer}:mailto:training@example.com` : "",
 "END:VEVENT",
 "END:VCALENDAR",
 ].filter(Boolean).join("\n");
 return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines)}`;
}
export default async function TrainingPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const {
 data: { user },
 error: userErr,
 } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // Role check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));
 // HR+ License Check - Block access if not licensed
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 const urlOk = typeof params.ok === "string" ? params.ok : "";
 const urlError = typeof params.error === "string" ? params.error : "";
 // Fetch data
 const [sessionsRes, employeesRes, catalogRes] = await Promise.all([
 supabase
 .from("hr_plus_training_sessions")
 .select("id, title, description, trainer, location, start_datetime, end_datetime, max_participants, status, calendar_color, is_recurring, recurrence_pattern, qualification_catalog(id, name), training_participants(id, employee_id, attendance_status)")
 .order("start_datetime", { ascending: false })
 .limit(50),
 supabase
 .from("hr_core_employees")
 .select("id, first_name, last_name")
 .eq("is_active", true)
 .order("last_name"),
 supabase
 .from("hr_plus_qualification_catalog")
 .select("id, name")
 .eq("is_active", true)
 .order("name"),
 ]);
 const sessions = (sessionsRes.data ?? []) as unknown as TrainingSession[];
 const employees = (employeesRes.data ?? []) as Employee[];
 const catalog = (catalogRes.data ?? []) as QualificationCatalog[];
 const employeeMap = new Map(employees.map((e) => [e.id, `${e.first_name} ${e.last_name}`]));
 const today = new Date().toISOString();
 const upcomingSessions = sessions.filter((s) => s.start_datetime >= today && s.status === "SCHEDULED");
 const pastSessions = sessions.filter((s) => s.start_datetime < today || s.status !== "SCHEDULED");
 return (
 <div className="space-y-6">
 <ShellPageTitle title={t("dashboard.personnel.hrPlus.training.title")} description={t("dashboard.personnel.hrPlus.label")} />
  
 {/* Banner */}
 {urlOk && (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 {t("dashboard.personnel.hrPlus.training.actionSuccess")}
 </div>
 )}
 {urlError && (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 {t("dashboard.personnel.hrPlus.training.errorPrefix")} {decodeURIComponent(urlError)}
 </div>
 )}
 {/* Stats */}
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.training.upcomingTrainings")}</div>
 <div className="text-3xl font-semibold text-company-primary mt-1">{upcomingSessions.length}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.training.participantsTotal")}</div>
 <div className="text-3xl font-semibold text-[var(--status-ok-fg)] mt-1">
 {sessions.reduce((acc, s) => acc + s.training_participants.length, 0)}
 </div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.training.linkedQualifications")}</div>
 <div className="text-3xl font-semibold text-[var(--theme-ink)] mt-1">
 {sessions.filter((s) => s.qualification_catalog).length}
 </div>
 </div>
 </div>
 {/* Create Session Form */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.training.newSession")}</h2>
 <form action={createSession} className="space-y-4">
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.createTitleRequired")}</div>
 <Input type="text" name="title" required className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.trainer")}</div>
 <Input type="text" name="trainer" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.location")}</div>
 <Input type="text" name="location" className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.startRequired")}</div>
 <DateTimePicker className="w-full rounded-[5px] border px-3 py-2" name="start_datetime" required />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.end")}</div>
 <DateTimePicker className="w-full rounded-[5px] border px-3 py-2" name="end_datetime" />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.maxParticipants")}</div>
 <Input type="number" name="max_participants" min="1" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.qualificationOptional")}</div>
 <NativeSelect name="qualification_id" className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.training.none")}</option>
 {catalog.map((q) => (
 <option key={q.id} value={q.id}>{q.name}</option>
 ))}
 </NativeSelect>
 </label>
 </div>
 <label className="text-sm block">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.description")}</div>
 <Textarea name="description" rows={2} className="w-full" />
 </label>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.create")}
 </Button>
 </form>
 </div>
 {/* Session Calendar (visual) */}
 {sessions.length > 0 && (
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.training.calendarNext30d")}</h2>
 <div className="overflow-x-auto">
 <div className="grid grid-cols-7 gap-1 text-center min-w-[560px]">
{(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((key) => (
 <div key={key} className="text-xs font-medium text-[var(--shell-text-muted)] py-1">{t(`dashboard.personnel.hrPlus.training.weekdays.${key}`)}</div>
 ))}
 {(() => {
 const now = new Date();
 const startOfWeek = new Date(now);
 startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7));
 const days: Date[] = [];
 for (let i = 0; i < 35; i++) {
 const d = new Date(startOfWeek);
 d.setDate(startOfWeek.getDate() + i);
 days.push(d);
 }
 return days.map((d) => {
 const dateStr = d.toISOString().slice(0, 10);
 const isToday = dateStr === now.toISOString().slice(0, 10);
 const daySessions = sessions.filter((s) => s.start_datetime.slice(0, 10) === dateStr);
 return (
 <div
 key={dateStr}
 className={`min-h-[50px] rounded-[5px] border border-[var(--shell-border-subtle)] p-1 text-xs ${isToday ? "border-[var(--theme-card-accent-border)] ui-surface-brand-tint" : "border-[var(--shell-border-subtle)]"}`}
 >
 <div className={`text-right ${isToday ? "font-bold text-company-primary" : "text-[var(--shell-text-secondary)]"}`}>
 {d.getDate()}
 </div>
 {daySessions.map((s) => (
 <div
 key={s.id}
 className="mt-0.5 truncate rounded px-0.5 py-px text-white text-[10px]"
 style={{ backgroundColor: s.calendar_color || "#3B82F6" }}
 title={s.title}
 >
 {s.title.length > 10 ? s.title.slice(0, 10) + "…" : s.title}
 </div>
 ))}
 </div>
 );
 });
 })()}
 </div>
 </div>
 </div>
 )}
 {/* Upcoming Sessions */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.training.upcoming")}</h2>
 {upcomingSessions.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.training.noUpcoming")}</p>
 ) : (
 <div className="space-y-4">
 {upcomingSessions.map((session) => (
 <div key={session.id} className="border rounded p-4">
 <div className="flex items-start justify-between">
 <div>
 <div className="flex items-center gap-2">
 <div
 className="h-3 w-3 rounded-full"
 style={{ backgroundColor: session.calendar_color || "#3B82F6" }}
 />
 <div className="font-medium">{session.title}</div>
 </div>
 <div className="text-sm text-[var(--shell-text-secondary)] ml-5">
 {fmt.dateTime(session.start_datetime)}
 {session.end_datetime && ` – ${fmt.dateTime(session.end_datetime)}`}
 </div>
 <div className="text-sm text-[var(--shell-text-muted)] ml-5">
 {session.trainer && `Trainer: ${session.trainer} • `}
 {session.location && `Ort: ${session.location}`}
 </div>
 {session.qualification_catalog && (
 <div className="text-xs text-[var(--theme-ink)] mt-1 ml-5">
 Qualifikation: {session.qualification_catalog.name}
 </div>
 )}
 </div>
 <div className="flex items-center gap-3">
 <div className="text-sm text-[var(--shell-text-muted)]">
 {session.training_participants.length}
 {session.max_participants && `/${session.max_participants}`} TN
 </div>
 <a
 href={generateIcsLink(session)}
 download={`schulung-${session.title.replace(/\s+/g, "-").toLowerCase()}.ics`}
 className="text-xs ui-link border rounded px-2 py-1"
 title={t("dashboard.personnel.hrPlus.training.addToCalendar")}
 >
 {t("dashboard.personnel.hrPlus.training.calendarExport")}
 </a>
 </div>
 </div>
 {/* Edit form (collapsible via details) */}
 <details className="mt-3 border-t pt-3">
 <summary className="text-xs text-company-primary cursor-pointer hover:underline">{t("common.edit")}</summary>
 <form action={updateSession} className="mt-2 space-y-3">
 <input type="hidden" name="session_id" value={session.id} />
 <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.form.title")}</div>
 <Input type="text" name="title" defaultValue={session.title} required className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.trainer")}</div>
 <Input type="text" name="trainer" defaultValue={session.trainer ?? ""} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.location")}</div>
 <Input type="text" name="location" defaultValue={session.location ?? ""} className="w-full"  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.form.start")}</div>
 <DateTimePicker className="w-full rounded-[5px] border px-2 py-1.5 text-sm" name="start_datetime" defaultValue={session.start_datetime?.slice(0, 16)} required />
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.end")}</div>
 <DateTimePicker className="w-full rounded-[5px] border px-2 py-1.5 text-sm" name="end_datetime" defaultValue={session.end_datetime?.slice(0, 16) ?? ""} />
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.table.maxParticipants")}</div>
 <Input type="number" name="max_participants" defaultValue={session.max_participants ?? ""} className="w-full"  />
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.calendarColor")}</div>
 <Input type="color" name="calendar_color" defaultValue={session.calendar_color || "#3B82F6"} className="w-full cursor-pointer"  />
 </label>
 </div>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.form.qualification")}</div>
 <NativeSelect name="qualification_id" defaultValue={session.qualification_catalog?.id ?? ""} className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.training.none")}</option>
 {catalog.map((q) => (
 <option key={q.id} value={q.id}>{q.name}</option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("common.status")}</div>
 <NativeSelect name="status" defaultValue={session.status} className="w-full">
 <option value="SCHEDULED">{t("dashboard.personnel.hrPlus.training.statusPlanned")}</option>
 <option value="IN_PROGRESS">{t("dashboard.personnel.hrPlus.training.statusRunning")}</option>
 <option value="COMPLETED">{t("dashboard.personnel.hrPlus.training.statusDone")}</option>
 <option value="CANCELLED">{t("dashboard.personnel.hrPlus.training.statusCanceled")}</option>
 </NativeSelect>
 </label>
 <label className="text-xs">
 <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.training.description")}</div>
 <Input type="text" name="description" defaultValue={session.description ?? ""} className="w-full"  />
 </label>
 </div>
 <div className="flex gap-2">
 <Button className={buttonClasses({ variant: "default", size: "sm", className: ".5" })} type="submit">
 {t("common.save")}
 </Button>
 </div>
 </form>
 <form action={deleteSession} className="mt-2 inline">
 <input type="hidden" name="session_id" value={session.id} />
 <button type="submit" className="text-xs text-[var(--status-bad-fg)] hover:underline">
 {t("common.delete")}
 </button>
 </form>
 </details>
 {/* Participants */}
 <div className="mt-3 border-t pt-3">
 <div className="text-sm font-medium mb-2">{t("dashboard.personnel.hrPlus.training.participants")}</div>
 {session.training_participants.length === 0 ? (
 <p className="text-xs text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.training.participantsNone")}</p>
 ) : (
 <div className="flex flex-wrap gap-2 mb-2">
 {session.training_participants.map((p) => (
 <div key={p.id} className="inline-flex items-center gap-1 text-xs border rounded px-2 py-1">
 <span>{employeeMap.get(p.employee_id) || p.employee_id.slice(0, 8)}</span>
 <form action={updateAttendance} className="inline">
 <input type="hidden" name="participant_id" value={p.id} />
 <NativeSelect
 name="status"
 defaultValue={p.attendance_status}
 onChange={(e) => (e.target.form as HTMLFormElement)?.requestSubmit()}
 className="text-xs border-0 bg-transparent cursor-pointer"
 >
 <option value="REGISTERED">{t("dashboard.personnel.hrPlus.training.participantStatusRegistered")}</option>
 <option value="CONFIRMED">{t("dashboard.personnel.hrPlus.training.participantStatusConfirmed")}</option>
 <option value="ATTENDED">{t("dashboard.personnel.hrPlus.training.participantStatusAttended")}</option>
 <option value="NO_SHOW">{t("dashboard.personnel.hrPlus.training.participantStatusNoShow")}</option>
 <option value="CANCELLED">{t("dashboard.personnel.hrPlus.training.participantStatusCanceled")}</option>
 </NativeSelect>
 </form>
 <form action={removeParticipant} className="inline">
 <input type="hidden" name="participant_id" value={p.id} />
 <Button type="submit" variant="destructive" size="sm" title={t("dashboard.personnel.hrPlus.training.remove")}>x</Button>
 </form>
 </div>
 ))}
 </div>
 )}
 {/* Add participant */}
 <form action={addParticipant} className="flex gap-2">
 <input type="hidden" name="session_id" value={session.id} />
 <NativeSelect name="employee_id" required className="flex-1">
 <option value="">{t("dashboard.personnel.hrPlus.training.addParticipantsPlaceholder")}</option>
 {employees
 .filter((e) => !session.training_participants.some((p) => p.employee_id === e.id))
 .map((e) => (
 <option key={e.id} value={e.id}>
 {e.first_name} {e.last_name}
 </option>
 ))}
 </NativeSelect>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.add")}
 </Button>
 </form>
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 {/* Past Sessions */}
 {pastSessions.length > 0 && (
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.training.past")}</h2>
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.training.table.title")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.training.table.date")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.training.participants")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.training.participantStatusAttended")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.training.table.qualification")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {pastSessions.slice(0, 10).map((s) => {
 const attended = s.training_participants.filter((p) => p.attendance_status === "ATTENDED").length;
 return (
 <tr key={s.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-3 py-2">{s.title}</td>
 <td className="px-3 py-2">{fmt.date(s.start_datetime)}</td>
 <td className="px-3 py-2">{s.training_participants.length}</td>
 <td className="px-3 py-2">
 <span className={attended > 0 ? "text-[var(--status-ok-fg)]" : "text-[var(--shell-text-muted)]"}>
 {attended}
 </span>
 </td>
 <td className="px-3 py-2 text-[var(--shell-text-muted)]">{s.qualification_catalog?.name || "—"}</td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>
 )}
 </div>
 );
}
