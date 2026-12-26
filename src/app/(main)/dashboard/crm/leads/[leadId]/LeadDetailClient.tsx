"use client";

import type { ReactNode } from "react";
import { addLeadActivity } from "@/app/(main)/dashboard/crm/actions";
import { CrmScoreBandBadge } from "@/app/(main)/dashboard/crm/CrmDashboardClient";
import { LeadActivityTimeline } from "@/components/crm/LeadActivityTimeline";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { CRM_SCORE_ACTIONS } from "@/lib/crm/lead-scoring";
import type { CrmLeadActivity, CrmLeadRow, CrmScoreEvent, CrmActivityType } from "@/lib/crm/types";

type Props = {
  lead: CrmLeadRow;
  activities: CrmLeadActivity[];
  scoreEvents: CrmScoreEvent[];
  canWrite: boolean;
  convertToCustomerAction: (formData: FormData) => Promise<void>;
  convertToOpportunityAction: (formData: FormData) => Promise<void>;
  notice?: { tone: "error" | "success"; message: string } | null;
};

const ACTIVITY_TYPES: CrmActivityType[] = [
  "call",
  "email",
  "meeting",
  "video",
  "note",
  "reminder",
  "followup",
];

export function LeadDetailClient({
  lead,
  activities,
  scoreEvents,
  canWrite,
  convertToCustomerAction,
  convertToOpportunityAction,
  notice = null,
}: Props) {
  const t = useT();

  return (
    <div className="w-full min-w-0 space-y-6">
      <ShellPageTitle
        title={lead.company}
        compact={false}
        trailing={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <form action={convertToCustomerAction}>
                <input type="hidden" name="lead_id" value={lead.id} />
                <button type="submit" className={buttonClasses({ variant: "outline", size: "sm" })}>
                  {t("crm.leads.convertToCustomer")}
                </button>
              </form>
              <form action={convertToOpportunityAction}>
                <input type="hidden" name="lead_id" value={lead.id} />
                <button type="submit" className={buttonClasses({ variant: "default", size: "sm" })}>
                  {t("crm.leads.convertToOpportunity")}
                </button>
              </form>
            </div>
          ) : undefined
        }
      />

      {notice ? (
        <p
          className={notice.tone === "error" ? "ui-alert-error" : "ui-alert-success"}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          {notice.message}
        </p>
      ) : null}

      <div className="ui-card grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
        <Meta label={t("crm.leads.contact")} value={lead.contact_name?.trim() || "—"} />
        <Meta label={t("crm.leads.stage")} value={lead.stage_label ?? "—"} />
        <Meta label={t("crm.leads.inquiryDate")} value={formatLeadDate(lead.inquiry_date)} />
        <Meta label={t("crm.leads.source")} value={t(`crm.source.${lead.source}`)} />
        <Meta
          label={t("crm.leads.score")}
          value={
            <span className="inline-flex items-center gap-2">
              <CrmScoreBandBadge band={lead.score_band} />
              {lead.score} {t("crm.leads.points")}
            </span>
          }
        />
        <Meta label={t("crm.leads.email")} value={lead.email ?? "—"} />
        <Meta label={t("crm.leads.phone")} value={lead.phone ?? "—"} />
        <Meta label={t("crm.leads.industry")} value={lead.industry ?? "—"} />
        <Meta label={t("crm.leads.location")} value={lead.location ?? "—"} />
        <Meta label={t("crm.leads.priority")} value={t(`crm.priority.${lead.priority}`)} />
        <Meta label={t("common.status")} value={<Badge>{t(`crm.status.${lead.status}`)}</Badge>} />
        {lead.notes ? (
          <Meta className="md:col-span-3" label={t("crm.leads.notes")} value={lead.notes} />
        ) : null}
      </div>

      {canWrite ? (
        <section className="ui-card space-y-4 p-4">
          <h2 className="text-sm font-semibold">{t("crm.activities.add")}</h2>
          <form action={addLeadActivity} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <input type="hidden" name="lead_id" value={lead.id} />
            <div className="space-y-2">
              <Label htmlFor="activity_type">{t("crm.activities.type")}</Label>
              <NativeSelect id="activity_type" name="activity_type" defaultValue="note" className="w-full">
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`crm.activityType.${type}`)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">{t("crm.activities.title")}</Label>
              <Input id="title" name="title" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="body">{t("crm.activities.body")}</Label>
              <Textarea id="body" name="body" rows={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="due_at">{t("crm.activities.dueAt")}</Label>
              <Input id="due_at" name="due_at" type="datetime-local" />
            </div>
            <div className="flex items-end">
              <Button type="submit" variant="default" size="sm">
                {t("common.create")}
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="ui-card p-4">
        <LeadActivityTimeline activities={activities} />
      </div>

      <section className="ui-card space-y-3 p-4">
        <h2 className="text-sm font-semibold">{t("crm.scoring.history")}</h2>
        <ul className="space-y-2 text-sm">
          {scoreEvents.map((ev) => (
            <li key={ev.id} className="flex items-center justify-between border-b pb-2">
              <span>{t(`crm.scoreAction.${ev.action_key}` as "crm.scoreAction.website_inquiry")}</span>
              <span className="font-medium">+{ev.points}</span>
            </li>
          ))}
          {scoreEvents.length === 0 ? <li className="text-muted-foreground">{t("crm.scoring.empty")}</li> : null}
        </ul>
        <div className="space-y-1 text-xs text-muted-foreground">
          {Object.entries(CRM_SCORE_ACTIONS).map(([key, pts]) => (
            <div key={key}>
              {t(`crm.scoreAction.${key}` as "crm.scoreAction.website_inquiry")}: +{pts}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Meta({
  label,
  value,
  className,
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm">{value}</div>
    </div>
  );
}

function formatLeadDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}
