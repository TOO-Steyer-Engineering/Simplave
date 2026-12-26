"use client";

import Link from "next/link";
import {
  addOpportunityCompetitor,
  createOfferFromOpportunityForm,
  updateOpportunity,
} from "@/app/(main)/dashboard/crm/actions";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import type { CrmCompetitor, CrmOpportunityRow, CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import { Routes } from "@/lib/routes";
import { financeDocumentHref } from "@/lib/finance/finance-document-href";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

type Props = {
  opportunity: CrmOpportunityRow;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  competitors: CrmCompetitor[];
  canWrite: boolean;
};

export function OpportunityDetailClient({
  opportunity,
  stages,
  ownerOptions,
  competitors,
  canWrite,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  return (
    <div className="w-full min-w-0 space-y-6">
      <ShellPageTitle
        title={opportunity.name}
        description={opportunity.lead_company ?? undefined}
        trailing={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <form action={createOfferFromOpportunityForm}>
                <input type="hidden" name="opportunity_id" value={opportunity.id} />
                <button type="submit" className={buttonClasses({ variant: "default", size: "sm" })}>
                  {t("crm.opportunities.createOffer")}
                </button>
              </form>
              {opportunity.offer_id ? (
                <Link
                  href={financeDocumentHref("offer", opportunity.offer_id)}
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  {t("crm.opportunities.viewOffer")}
                </Link>
              ) : null}
            </div>
          ) : undefined
        }
      />

      <div className="ui-card grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
        <Meta label={t("crm.leads.stage")} value={opportunity.stage_label ?? "—"} />
        <Meta
          label={t("crm.opportunities.value")}
          value={fmt.currency(Number(opportunity.value_minor))}
        />
        <Meta label={t("crm.opportunities.probability")} value={`${opportunity.probability}%`} />
        <Meta
          label={t("common.status")}
          value={<Badge>{t(`crm.status.${opportunity.status}`)}</Badge>}
        />
        <Meta
          label={t("crm.opportunities.expectedClose")}
          value={opportunity.expected_close ?? "—"}
        />
        {opportunity.lead_id ? (
          <Meta
            label={t("crm.opportunities.lead")}
            value={
              <Link href={Routes.crm.lead(opportunity.lead_id)} className="ui-link">
                {opportunity.lead_company ?? `LD-${opportunity.lead_id.replace(/-/g, "").slice(0, 8).toUpperCase()}`}
              </Link>
            }
          />
        ) : null}
      </div>

      {canWrite ? (
        <div className="ui-card space-y-4 p-4">
          <h2 className="text-sm font-semibold">{t("common.edit")}</h2>
          <form action={updateOpportunity} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <input type="hidden" name="id" value={opportunity.id} />
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="name">{t("common.name")}</Label>
              <Input id="name" name="name" defaultValue={opportunity.name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stage_id">{t("crm.leads.stage")}</Label>
              <select id="stage_id" name="stage_id" className="ui-input w-full" defaultValue={opportunity.stage_id}>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="value_minor">{t("crm.opportunities.value")}</Label>
              <Input
                id="value_minor"
                name="value_minor"
                defaultValue={(Number(opportunity.value_minor) / 100).toFixed(2)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="probability">{t("crm.opportunities.probability")}</Label>
              <Input id="probability" name="probability" type="number" min={0} max={100} defaultValue={opportunity.probability} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expected_close">{t("crm.opportunities.expectedClose")}</Label>
              <Input id="expected_close" name="expected_close" type="date" defaultValue={opportunity.expected_close ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner_user_id">{t("crm.leads.owner")}</Label>
              <select id="owner_user_id" name="owner_user_id" className="ui-input w-full" defaultValue={opportunity.owner_user_id ?? ""}>
                <option value="">—</option>
                {ownerOptions.map((o) => (
                  <option key={o.user_id} value={o.user_id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="risk_notes">{t("crm.opportunities.risks")}</Label>
              <Textarea id="risk_notes" name="risk_notes" rows={3} defaultValue={opportunity.risk_notes ?? ""} />
            </div>
            <div>
              <Button type="submit" variant="default" size="sm">
                {t("common.save")}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="ui-card space-y-4 p-4">
        <h2 className="text-sm font-semibold">{t("crm.opportunities.competitors")}</h2>
        <ul className="space-y-2 text-sm">
          {competitors.map((c) => (
            <li key={c.id} className="border-b pb-2">
              <p className="font-medium">{c.name}</p>
              {c.notes ? <p className="text-muted-foreground">{c.notes}</p> : null}
            </li>
          ))}
          {competitors.length === 0 ? (
            <li className="text-muted-foreground">{t("crm.opportunities.noCompetitors")}</li>
          ) : null}
        </ul>
        {canWrite ? (
          <form action={addOpportunityCompetitor} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input type="hidden" name="opportunity_id" value={opportunity.id} />
            <div className="space-y-2">
              <Label htmlFor="competitor_name">{t("crm.opportunities.competitorName")}</Label>
              <Input id="competitor_name" name="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="competitor_notes">{t("crm.leads.notes")}</Label>
              <Input id="competitor_notes" name="notes" />
            </div>
            <div>
              <Button type="submit" variant="outline" size="sm">
                {t("common.add")}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm">{value}</div>
    </div>
  );
}
