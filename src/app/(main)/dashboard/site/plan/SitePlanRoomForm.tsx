"use client";

import * as React from "react";
import { Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { PlanRoomTradeInput } from "@/app/(main)/dashboard/site/plan-actions";
import { preferredTemplateOrder, type PlanRoom } from "@/lib/site-field/site-plan-rooms";
import type { SitePlanTemplate } from "@/lib/site-field/site-plan-types";
import { cn } from "@/lib/utils";

type NewTrade = { key: string; trade: string; templateId: string; contractor: string };

const inputClass =
  "h-10 w-full rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2.5 text-sm text-[var(--shell-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]";

/** Gewerke, die im Innenausbau fast immer vorkommen; die übrigen zeigt „Weitere Gewerke“. */
const COMMON_TRADES = new Set(
  ["rohbau", "trockenbau", "elektro", "sanitär", "heizung/klima", "boden", "maler", "dämmung"],
);

function fold(value: string): string {
  return value.trim().toLocaleLowerCase("de");
}

export type SitePlanRoomFormSubmit =
  | { mode: "create"; name: string; trades: PlanRoomTradeInput[] }
  | {
      mode: "edit";
      name: string;
      contractors: Record<string, string | null>;
      addTrades: PlanRoomTradeInput[];
      removeSectionIds: string[];
    };

/** Raum anlegen (nach dem Aufziehen) oder bearbeiten: Bezeichnung, Gewerke, Phasen aus Vorlage, Firma. */
export function SitePlanRoomForm({
  room,
  templates,
  saving,
  onSubmit,
  onDelete,
  onCancel,
}: {
  room: PlanRoom | null;
  templates: SitePlanTemplate[];
  saving: boolean;
  onSubmit: (value: SitePlanRoomFormSubmit) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = React.useState(room?.name ?? "");
  const [contractors, setContractors] = React.useState<Record<string, string>>(() =>
    Object.fromEntries((room?.trades ?? []).map((trade) => [trade.sectionId, trade.contractor ?? ""])),
  );
  const [removed, setRemoved] = React.useState<Set<string>>(new Set());
  const [added, setAdded] = React.useState<NewTrade[]>([]);
  const [custom, setCustom] = React.useState("");
  const [allTrades, setAllTrades] = React.useState(false);

  // Ein Gewerk je Vorlage; eigene Vorlagen kommen vor den Systemvorlagen.
  const tradeOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const tpl of templates) if (!seen.has(fold(tpl.trade))) seen.set(fold(tpl.trade), tpl.trade);
    return [...seen.values()];
  }, [templates]);

  const present = new Set([
    ...(room?.trades ?? []).filter((tr) => !removed.has(tr.sectionId)).map((tr) => fold(tr.trade ?? "")),
    ...added.map((a) => fold(a.trade)),
  ]);

  function templatesFor(trade: string) {
    return preferredTemplateOrder(templates.filter((tpl) => fold(tpl.trade) === fold(trade)));
  }

  function addTrade(trade: string) {
    const clean = trade.trim();
    if (!clean || present.has(fold(clean))) return;
    setAdded((prev) => [
      ...prev,
      { key: `${Date.now()}:${clean}`, trade: clean, templateId: templatesFor(clean)[0]?.id ?? "", contractor: "" },
    ]);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const addTrades = added.map((a) => ({
      trade: a.trade,
      templateId: a.templateId || null,
      contractor: a.contractor || null,
    }));
    if (!room) {
      onSubmit({ mode: "create", name, trades: addTrades });
      return;
    }
    onSubmit({
      mode: "edit",
      name,
      contractors: Object.fromEntries(
        room.trades
          .filter((tr) => !removed.has(tr.sectionId) && (contractors[tr.sectionId] ?? "") !== (tr.contractor ?? ""))
          .map((tr) => [tr.sectionId, contractors[tr.sectionId] || null]),
      ),
      addTrades,
      removeSectionIds: [...removed],
    });
  }

  const tradeCount = (room?.trades.length ?? 0) - removed.size + added.length;

  return (
    <form data-site-plan-room-form className="flex flex-col gap-4" onSubmit={submit}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold">
          {room ? t("sitePlan.form.editTitle") : t("sitePlan.form.newTitle")}
        </h2>
        <button
          type="button"
          aria-label={t("common.cancel")}
          className="flex size-10 items-center justify-center rounded-[5px] text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
          onClick={onCancel}
        >
          <X className="size-5" strokeWidth={1.5} />
        </button>
      </div>

      <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
        {t("sitePlan.form.name")}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("sitePlan.form.namePlaceholder")}
          autoFocus={!room}
          className={inputClass}
        />
      </label>

      <div className="grid gap-2">
        <span className="text-xs text-[var(--shell-text-secondary)]">{t("sitePlan.form.trades")}</span>
        {(room?.trades ?? []).map((trade) => {
          const isRemoved = removed.has(trade.sectionId);
          return (
            <div key={trade.sectionId} className={cn("grid gap-1.5 rounded-[6px] bg-[var(--shell-muted-bg)] p-2", isRemoved && "opacity-50")}>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {trade.trade ?? t("sitePlan.noTrade")}
                  <span className="font-normal text-[var(--shell-text-secondary)]">
                    {" · "}
                    {t("sitePlan.form.phaseCount", { n: String(trade.phases.length) })}
                  </span>
                </span>
                <button
                  type="button"
                  className="h-8 rounded-[5px] px-2 text-xs text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
                  onClick={() =>
                    setRemoved((prev) => {
                      const next = new Set(prev);
                      if (next.has(trade.sectionId)) next.delete(trade.sectionId);
                      else next.add(trade.sectionId);
                      return next;
                    })
                  }
                >
                  {isRemoved ? t("sitePlan.form.keepTrade") : t("sitePlan.form.removeTrade")}
                </button>
              </div>
              {!isRemoved ? (
                <input
                  value={contractors[trade.sectionId] ?? ""}
                  onChange={(e) => setContractors((prev) => ({ ...prev, [trade.sectionId]: e.target.value }))}
                  placeholder={t("sitePlan.form.contractor")}
                  aria-label={t("sitePlan.form.contractorFor", { trade: trade.trade ?? "" })}
                  className={inputClass}
                />
              ) : null}
            </div>
          );
        })}
        {added.map((a) => {
          const options = templatesFor(a.trade);
          return (
            <div key={a.key} className="grid gap-1.5 rounded-[6px] bg-[var(--theme-tint)] p-2">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--theme-ink)]">{a.trade}</span>
                <button
                  type="button"
                  aria-label={t("sitePlan.form.removeTrade")}
                  className="flex size-8 items-center justify-center rounded-[5px] text-[var(--shell-text-secondary)]"
                  onClick={() => setAdded((prev) => prev.filter((x) => x.key !== a.key))}
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>
              <select
                value={a.templateId}
                aria-label={t("sitePlan.form.template")}
                onChange={(e) =>
                  setAdded((prev) => prev.map((x) => (x.key === a.key ? { ...x, templateId: e.target.value } : x)))
                }
                className={inputClass}
              >
                <option value="">{t("sitePlan.form.noTemplate")}</option>
                {options.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} · {t("sitePlan.form.phaseCount", { n: String(tpl.phaseCount) })}
                  </option>
                ))}
              </select>
              <input
                value={a.contractor}
                onChange={(e) =>
                  setAdded((prev) => prev.map((x) => (x.key === a.key ? { ...x, contractor: e.target.value } : x)))
                }
                placeholder={t("sitePlan.form.contractor")}
                aria-label={t("sitePlan.form.contractorFor", { trade: a.trade })}
                className={inputClass}
              />
            </div>
          );
        })}
        <div className="flex flex-wrap gap-1.5">
          {tradeOptions
            .filter((trade) => !present.has(fold(trade)))
            .filter((trade) => allTrades || COMMON_TRADES.has(fold(trade)))
            .map((trade) => (
              <button
                key={trade}
                type="button"
                data-site-plan-add-trade={trade}
                className="flex h-8 items-center gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] px-2.5 text-xs hover:bg-[var(--shell-nav-hover-bg)]"
                onClick={() => addTrade(trade)}
              >
                <Plus className="size-3.5" strokeWidth={1.5} aria-hidden />
                {trade}
              </button>
            ))}
        </div>
        {!allTrades ? (
          <button type="button" className="ui-link w-fit text-xs" onClick={() => setAllTrades(true)}>
            {t("sitePlan.form.moreTrades")}
          </button>
        ) : null}
        <div className="flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder={t("sitePlan.form.customTrade")}
            className={inputClass}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTrade(custom);
                setCustom("");
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-10 shrink-0"
            disabled={!custom.trim()}
            onClick={() => {
              addTrade(custom);
              setCustom("");
            }}
          >
            {t("sitePlan.form.add")}
          </Button>
        </div>
        <p className="text-xs text-[var(--shell-text-secondary)]">{t("sitePlan.form.templateHint")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving || !name.trim() || tradeCount === 0}>
          {room ? t("sitePlan.form.save") : t("sitePlan.form.create")}
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        {room && onDelete ? (
          <Button type="button" variant="ghost" className="ml-auto text-[var(--status-bad)]" disabled={saving} onClick={onDelete}>
            <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
            {t("sitePlan.form.deleteRoom")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
