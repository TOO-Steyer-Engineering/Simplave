"use client";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useT } from "@/i18n/useT";
import { countInclusiveLeaveDays } from "@/lib/self-service/leave-days";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
type LeaveType = {
 id: string;
 code: string;
 name: string;
 color: string;
 category: string;
 requires_reason: boolean;
 is_paid: boolean;
};
type LeaveRequest = {
 id: string;
 start_date: string;
 end_date: string;
 days_count: number;
 status: string;
 reason: string | null;
 special_reason: string | null;
 rejection_reason: string | null;
 submitted_at: string;
 leave_types: { name: string; color: string; category: string } | null;
};
type LeaveBalance = {
 id: string;
 year: number;
 entitlement: number;
 used: number;
 carried_over: number;
 adjustment: number;
 leave_types: { name: string; category: string } | null;
};
type FlextimeRequest = {
 id: string;
 request_date: string;
 hours_requested: number;
 reason: string | null;
 status: string;
 rejection_reason: string | null;
 submitted_at: string;
};
export function SelfServiceLeaveClient({ embedded = false }: { embedded?: boolean }) {
 const t = useT();
 const fmt = useRegionalFormatters();
 const router = useRouter();
 const searchParams = useSearchParams();
 const [leaveTypes, setLeaveTypes] = React.useState<LeaveType[]>([]);
 const [requests, setRequests] = React.useState<LeaveRequest[]>([]);
 const [balances, setBalances] = React.useState<LeaveBalance[]>([]);
 const [flextimeRequests, setFlextimeRequests] = React.useState<FlextimeRequest[]>([]);
 const [overtimeBalance, setOvertimeBalance] = React.useState<number>(0);
 const [pendingLeaveDays, setPendingLeaveDays] = React.useState<number>(0);
 const [loading, setLoading] = React.useState(true);
 const [submitting, setSubmitting] = React.useState(false);
 const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
 const [activeTab, setActiveTab] = React.useState<"leave" | "flextime">("leave");
 const [selectedLeaveType, setSelectedLeaveType] = React.useState<LeaveType | null>(null);
 const [leaveTypeId, setLeaveTypeId] = React.useState("");
 const [startDate, setStartDate] = React.useState("");
 const [endDate, setEndDate] = React.useState("");
 const [reason, setReason] = React.useState("");
 const [specialReason, setSpecialReason] = React.useState("");
 const [flexRequestDate, setFlexRequestDate] = React.useState("");
 const [flexHours, setFlexHours] = React.useState("");
 const [flexReason, setFlexReason] = React.useState("");
 // Form values for preview calculation
 const [formDays, setFormDays] = React.useState<string>("");
 const urlOk = searchParams.get("ok");
 const urlError = searchParams.get("error");
 React.useEffect(() => {
 if (urlOk) {
 setBanner({ type: "ok", msg: t("selfService.requestSubmitted") });
 setTimeout(() => setBanner(null), 4000);
 } else if (urlError) {
 setBanner({ type: "error", msg: decodeURIComponent(urlError) });
 setTimeout(() => setBanner(null), 6000);
 }
 }, [urlOk, urlError, t]);
 React.useEffect(() => {
   if (startDate && endDate) {
     const days = countInclusiveLeaveDays(startDate, endDate);
     if (days > 0) setFormDays(String(days));
   }
 }, [startDate, endDate]);
 React.useEffect(() => {
 loadData();
 }, []);
 async function loadData() {
 try {
 const res = await fetch("/dashboard/self-service/leave/api");
 if (res.ok) {
 const data = await res.json();
 setLeaveTypes(data.leaveTypes || []);
 setRequests(data.requests || []);
 setBalances(data.balances || []);
 setFlextimeRequests(data.flextimeRequests || []);
 setOvertimeBalance(data.overtimeBalance || 0);
 setPendingLeaveDays(data.pendingLeaveDays || 0);
 }
 } catch (err) {
 console.error("Failed to load leave data", err);
 } finally {
 setLoading(false);
 }
 }
 async function handleLeaveSubmit(e: React.FormEvent<HTMLFormElement>) {
 e.preventDefault();
 if (!leaveTypeId || !startDate || !endDate || !formDays) return;
 if (selectedLeaveType?.requires_reason && !specialReason.trim()) return;
 setSubmitting(true);
 const formData = new FormData();
 formData.append("request_type", "leave");
 formData.append("leave_type_id", leaveTypeId);
 formData.append("start_date", startDate);
 formData.append("end_date", endDate);
 formData.append("days_count", formDays);
 if (reason.trim()) formData.append("reason", reason.trim());
 if (specialReason.trim()) formData.append("special_reason", specialReason.trim());
 try {
 const res = await fetch("/dashboard/self-service/leave/api", {
 method: "POST",
 body: formData,
 });
 const result = await res.json();
 if (res.ok && result.success) {
 setBanner({ type: "ok", msg: t("selfService.leaveRequestSubmitted") });
 loadData();
 setLeaveTypeId("");
 setStartDate("");
 setEndDate("");
 setFormDays("");
 setReason("");
 setSpecialReason("");
 setSelectedLeaveType(null);
 } else {
 setBanner({ type: "error", msg: result.error || t("selfService.errorSubmitting") });
 }
 } catch (err) {
 setBanner({ type: "error", msg: t("selfService.networkError") });
 } finally {
 setSubmitting(false);
 setTimeout(() => setBanner(null), 4000);
 }
 }
 async function handleFlextimeSubmit(e: React.FormEvent<HTMLFormElement>) {
 e.preventDefault();
 if (!flexRequestDate || !flexHours) return;
 setSubmitting(true);
 const formData = new FormData();
 formData.append("request_type", "flextime");
 formData.append("request_date", flexRequestDate);
 formData.append("hours_requested", flexHours);
 if (flexReason.trim()) formData.append("reason", flexReason.trim());
 try {
 const res = await fetch("/dashboard/self-service/leave/api", {
 method: "POST",
 body: formData,
 });
 const result = await res.json();
 if (res.ok && result.success) {
 setBanner({ type: "ok", msg: t("selfService.flextimeRequestSubmitted") });
 loadData();
 setFlexRequestDate("");
 setFlexHours("");
 setFlexReason("");
 } else {
 setBanner({ type: "error", msg: result.error || t("selfService.errorSubmitting") });
 }
 } catch (err) {
 setBanner({ type: "error", msg: t("selfService.networkError") });
 } finally {
 setSubmitting(false);
 setTimeout(() => setBanner(null), 4000);
 }
 }
 async function handleCancel(requestId: string, requestType: "leave" | "flextime") {
 if (!confirm(t("selfService.cancelConfirm"))) return;
 try {
 const res = await fetch("/dashboard/self-service/leave/api", {
 method: "DELETE",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ requestId, requestType }),
 });
 if (res.ok) {
 loadData();
 }
 } catch (err) {
 setBanner({ type: "error", msg: t("selfService.errorCancelling") });
 }
 }
 const currentYear = new Date().getFullYear();
 // Calculate available vacation for PAID leave
 const paidBalance = balances.find((b) => b.year === currentYear && b.leave_types?.category === "PAID");
 const availableVacation = paidBalance
 ? paidBalance.entitlement + paidBalance.carried_over + paidBalance.adjustment - paidBalance.used
 : 0;
 const availableAfterPending = availableVacation - pendingLeaveDays;
 const requestedDays = parseFloat(formDays) || 0;
 const availableAfterRequest = availableAfterPending - requestedDays;
 function getStatusBadge(status: string) {
 switch (status) {
 case "PENDING":
 return <span className="ui-status ui-status--warn">{t("leave.status.PENDING")}</span>;
 case "APPROVED":
 return <span className="ui-status ui-status--ok">{t("leave.status.APPROVED")}</span>;
 case "REJECTED":
 return <span className="ui-status ui-status--bad">{t("leave.status.REJECTED")}</span>;
 case "CANCELLED":
 return <span className="ui-status ui-status--neutral">{t("leave.status.CANCELLED")}</span>;
 default:
 return <span className="rounded bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs">{status}</span>;
 }
 }
 function getCategoryLabel(category: string) {
 switch (category) {
 case "PAID": return t("leave.types.PAID");
 case "SPECIAL": return t("leave.types.SPECIAL");
 case "UNPAID": return t("leave.types.UNPAID");
 case "FLEXTIME": return t("leave.types.FLEXTIME");
 default: return category;
 }
 }
 if (loading) {
 return (
 <div className="space-y-4">
 {!embedded ? <ShellPageTitle title={t("selfService.leave")} /> : null}
 <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
  <CardContentSkeleton />
  <CardContentSkeleton />
  <CardContentSkeleton />
 </div>
 </div>
 );
 }
 return (
 <div className={embedded ? "space-y-4" : "space-y-6"}>
 {!embedded ? (
 <ShellPageTitle title={t("selfService.leave")} description={t("selfService.leaveSubtitle")} />
 ) : null}
 {banner && (
 <div
 className={`rounded-lg border px-4 py-3 text-sm ${
 banner.type === "ok"
 ? "ui-status ui-status--ok"
 : "ui-status ui-status--bad"
 }`}
 >
 {banner.msg}
 </div>
 )}
 {/* Balance Cards */}
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 {/* Vacation Balance */}
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)] font-medium mb-2">{t("selfService.leaveAccount")} {currentYear}</div>
 <div className="text-3xl font-semibold text-company-primary">
 {availableVacation.toFixed(1)} <span className="text-lg font-normal">{t("selfService.days")}</span>
 </div>
 {paidBalance && (
 <div className="mt-2 text-xs text-[var(--shell-text-muted)] space-y-0.5">
 <div>{t("selfService.entitlement")}: {paidBalance.entitlement} {t("selfService.days")}</div>
 {paidBalance.carried_over > 0 && <div>{t("selfService.carryOver")}: +{paidBalance.carried_over}</div>}
 <div>{t("selfService.used")}: -{paidBalance.used}</div>
 {pendingLeaveDays > 0 && <div className="text-[var(--status-warn-fg)]">{t("selfService.pendingOpen")}: -{pendingLeaveDays}</div>}
 </div>
 )}
 </div>
 {/* Overtime Balance */}
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)] font-medium mb-2">{t("selfService.overtimeBalance")}</div>
 <div className={`text-3xl font-semibold ${overtimeBalance >= 0 ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}>
 {overtimeBalance >= 0 ? "+" : ""}{overtimeBalance.toFixed(1)} <span className="text-lg font-normal">{t("selfService.hours")}</span>
 </div>
        <div className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("selfService.availableForFlex")}
        </div>
      </div>
      {/* Quick Stats */}
      <div className="ui-section p-5">
        <div className="text-sm text-[var(--shell-text-muted)] font-medium mb-2">{t("selfService.openRequests")}</div>
        <div className="text-3xl font-semibold text-[var(--status-warn-fg)]">
          {requests.filter((r) => r.status === "PENDING").length + flextimeRequests.filter((r) => r.status === "PENDING").length}
        </div>
        <div className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {requests.filter((r) => r.status === "PENDING").length} Urlaub, {flextimeRequests.filter((r) => r.status === "PENDING").length} Gleitzeit
        </div>
      </div>
    </div>
 {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "leave" ? "default" : "outline"}
          size="sm"
          type="button"
          onClick={() => setActiveTab("leave")}
        >
          {t("selfService.leaveTab")}
        </Button>
        <Button
          variant={activeTab === "flextime" ? "default" : "outline"}
          size="sm"
          type="button"
          onClick={() => setActiveTab("flextime")}
        >
          {t("selfService.flextimeTab")}
        </Button>
      </div>
 {/* Leave Request Form */}
 {activeTab === "leave" && (
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("selfService.newLeaveRequest")}</h2>
 {/* Preview calculation */}
 {selectedLeaveType?.category === "PAID" && formDays && (
 <div className="mb-4 rounded-lg border ui-surface-brand-tint px-4 py-3 text-sm">
 <div className="font-medium text-company-primary mb-1">{t("selfService.preview")}</div>
 <div className="text-company-primary">
 {t("selfService.currentlyAvailable")}: {availableAfterPending.toFixed(1)} {t("selfService.days")}
 <br />
 {t("selfService.afterRequest")} ({requestedDays} {t("selfService.days")}): <span className={availableAfterRequest < 0 ? "text-[var(--status-bad-fg)] font-medium" : "text-[var(--status-ok-fg)] font-medium"}>
 {availableAfterRequest.toFixed(1)} {t("selfService.days")}
 </span>
 {availableAfterRequest < 0 && <span className="ml-2 text-[var(--status-bad-fg)]">({t("selfService.notEnoughLeave")})</span>}
 </div>
 </div>
 )}
 {leaveTypes.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("common.noData")}</p>
 ) : (
            <form onSubmit={handleLeaveSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Field>
                  <FieldLabel htmlFor="leave-type">{t("selfService.typeRequired")}</FieldLabel>
                  <Select
                    value={leaveTypeId || null}
                    onValueChange={(value) => {
                      const nextId = value ?? "";
                      setLeaveTypeId(nextId);
                      const lt = leaveTypes.find((item) => item.id === nextId);
                      setSelectedLeaveType(lt ?? null);
                      if (!lt?.requires_reason) setSpecialReason("");
                    }}
                  >
                    <SelectTrigger id="leave-type" className="w-full">
                      <SelectValue placeholder={t("selfService.pleaseSelect")}>
                        {selectedLeaveType
                          ? `${selectedLeaveType.name} (${getCategoryLabel(selectedLeaveType.category)})`
                          : null}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {leaveTypes.map((lt) => (
                        <SelectItem key={lt.id} value={lt.id}>
                          {lt.name} ({getCategoryLabel(lt.category)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="leave-start">{t("selfService.fromRequired")}</FieldLabel>
                  <DatePicker
                    value={startDate}
                    onChange={setStartDate}
                    aria-label={t("selfService.fromRequired")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="leave-end">{t("selfService.toRequired")}</FieldLabel>
                  <DatePicker
                    value={endDate}
                    onChange={setEndDate}
                    aria-label={t("selfService.toRequired")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="leave-days">{t("selfService.daysRequired")}</FieldLabel>
                  <Input
                    id="leave-days"
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={formDays}
                    onChange={(e) => setFormDays(e.target.value)}
                    placeholder={t("dashboard.selfService.leave.daysExample")}
                  />
                </Field>
              </div>
              {selectedLeaveType?.requires_reason && (
                <Field>
                  <FieldLabel htmlFor="leave-special-reason">{t("selfService.specialReasonRequired")}</FieldLabel>
                  <Textarea
                    id="leave-special-reason"
                    required
                    rows={2}
                    value={specialReason}
                    onChange={(e) => setSpecialReason(e.target.value)}
                    placeholder={t("dashboard.selfService.leave.reasonExample")}
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="leave-reason">{t("selfService.remarkOptional")}</FieldLabel>
                <Input
                  id="leave-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("dashboard.selfService.leave.titleExample")}
                />
              </Field>
              <div className="flex items-center gap-4">
                <Button
                  variant="default"
                  size="sm"
                  type="submit"
                  disabled={
                    submitting ||
                    !leaveTypeId ||
                    !startDate ||
                    !endDate ||
                    !formDays ||
                    (selectedLeaveType?.requires_reason && !specialReason.trim()) ||
                    (selectedLeaveType?.category === "PAID" && availableAfterRequest < 0)
                  }
                >
                  {submitting ? t("selfService.submitting") : t("selfService.submitRequest")}
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t("selfService.managerNotified")}
                </span>
              </div>
            </form>
 )}
 </div>
 )}
 {/* Flextime Request Form */}
 {activeTab === "flextime" && (
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("selfService.newFlexRequest")}</h2>
 {/* Overtime info */}
 <div className="mb-4 rounded-lg border bg-[var(--color-neutral-100)] px-4 py-3 text-sm">
 <div className="font-medium mb-1">{t("selfService.overtimeBalance")}</div>
 <div className={overtimeBalance >= 0 ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}>
 {overtimeBalance >= 0 ? "+" : ""}{overtimeBalance.toFixed(1)} {t("selfService.hours")}
 </div>
 {overtimeBalance < 0 && (
 <div className="text-xs text-[var(--status-bad)] mt-1">
 {t("selfService.noOvertimeAvailable")}
 </div>
 )}
 </div>
            <form onSubmit={handleFlextimeSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field>
                  <FieldLabel htmlFor="flex-date">{t("selfService.dateRequired")}</FieldLabel>
                  <DatePicker
                    value={flexRequestDate}
                    onChange={setFlexRequestDate}
                    aria-label={t("selfService.dateRequired")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="flex-hours">{t("selfService.hoursRequired")}</FieldLabel>
                  <Input
                    id="flex-hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max={Math.max(overtimeBalance, 0)}
                    required
                    value={flexHours}
                    onChange={(e) => setFlexHours(e.target.value)}
                    placeholder={t("dashboard.selfService.leave.hoursExample")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="flex-reason">{t("selfService.reasonOptional")}</FieldLabel>
                  <Input
                    id="flex-reason"
                    type="text"
                    value={flexReason}
                    onChange={(e) => setFlexReason(e.target.value)}
                  />
                </Field>
              </div>
              <div className="flex items-center gap-4">
                <Button
                  variant="default"
                  size="sm"
                  type="submit"
                  disabled={submitting || overtimeBalance <= 0 || !flexRequestDate || !flexHours}
                >
                  {submitting ? t("selfService.submitting") : t("selfService.submitRequest")}
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t("selfService.hoursDeducted")}
                </span>
              </div>
            </form>
 </div>
 )}
 {/* Leave Request History */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("selfService.myLeaveRequests")}</h2>
 <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
 <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
 <TableRow>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.type")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.period")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.days")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.status")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.submitted")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.action")}</AppTableHead>
 </TableRow>
 </AppTableHeader>
 <TableBody>
 {requests.length === 0 ? (
 <AppTableEmptyRow colSpan={6}>{t("selfService.noRequests")}</AppTableEmptyRow>
 ) : (
 requests.map((r) => (
 <TableRow key={r.id}>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {r.leave_types?.name || "—"}
 {r.leave_types?.category === "SPECIAL" && r.special_reason && (
 <div className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{r.special_reason}</div>
 )}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {r.start_date} – {r.end_date}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>{r.days_count}</AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {getStatusBadge(r.status)}
 {r.rejection_reason && (
 <div className="mt-1 text-xs text-[var(--status-bad-fg)]">{r.rejection_reason}</div>
 )}
 </AppTableCell>
 <AppTableCell className="text-sm text-[var(--shell-text-muted)]">
 {fmt.date(r.submitted_at)}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {r.status === "PENDING" && (
 <button
 onClick={() => handleCancel(r.id, "leave")}
 className="text-xs text-[var(--status-bad-fg)] hover:underline"
 >
 {t("selfService.cancelRequest")}
 </button>
 )}
 </AppTableCell>
 </TableRow>
 ))
 )}
 </TableBody>
 </AppTable>
 </div>
 {/* Flextime Request History */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("selfService.myFlextimeRequests")}</h2>
 <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
 <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
 <TableRow>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.date")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.hours")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.reason")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.status")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.submitted")}</AppTableHead>
 <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("selfService.action")}</AppTableHead>
 </TableRow>
 </AppTableHeader>
 <TableBody>
 {flextimeRequests.length === 0 ? (
 <AppTableEmptyRow colSpan={6}>{t("selfService.noFlextimeRequests")}</AppTableEmptyRow>
 ) : (
 flextimeRequests.map((r) => (
 <TableRow key={r.id}>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>{r.request_date}</AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>{r.hours_requested} Std.</AppTableCell>
 <AppTableCell className="text-sm text-[var(--shell-text-muted)]">{r.reason || "—"}</AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {getStatusBadge(r.status)}
 {r.rejection_reason && (
 <div className="mt-1 text-xs text-[var(--status-bad-fg)]">{r.rejection_reason}</div>
 )}
 </AppTableCell>
 <AppTableCell className="text-sm text-[var(--shell-text-muted)]">
 {fmt.date(r.submitted_at)}
 </AppTableCell>
 <AppTableCell className={LIST_TABLE_CELL_CLASS}>
 {r.status === "PENDING" && (
 <button
 onClick={() => handleCancel(r.id, "flextime")}
 className="text-xs text-[var(--status-bad-fg)] hover:underline"
 >
 {t("selfService.cancelRequest")}
 </button>
 )}
 </AppTableCell>
 </TableRow>
 ))
 )}
 </TableBody>
 </AppTable>
 </div>
 </div>
 );
}

export default function SelfServiceLeavePage() {
 return <SelfServiceLeaveClient />;
}
