"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  assignOrdersToProject,
  loadProjectsForOrders,
  type ProjectPickOption,
} from "@/app/(main)/dashboard/finance/finance-core-orders/_actions/orders-to-project";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

export type OrderForProject = {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string | null;
  subject: string | null;
  order_date: string | null;
  total_gross_minor: number;
  currency_code: string;
};

type Mode = "new" | "existing";

/** Projektname: Kunde – Betreffe (gekürzt). */
function suggestName(orders: OrderForProject[]): string {
  const customer = orders.find((o) => o.customer_name)?.customer_name ?? "";
  const subjects = [...new Set(orders.map((o) => o.subject?.trim()).filter(Boolean) as string[])];
  const tail = subjects.join(" / ") || orders.map((o) => o.order_number).join(", ");
  const name = customer ? `${customer} – ${tail}` : tail;
  return name.length > 120 ? `${name.slice(0, 117)}…` : name;
}

/**
 * „In Projekt übernehmen“: eine oder mehrere ABs in ein neues oder bestehendes Projekt;
 * danach öffnet sich das Projekt.
 */
export function OrdersToProjectDialog({
  orders,
  open,
  onOpenChange,
  formatMoney,
}: {
  orders: OrderForProject[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formatMoney: (minor: number, currency: string) => string;
}) {
  const t = useT();
  const router = useRouter();
  // Stabil über die IDs: die Aufrufer reichen die Liste teils bei jedem Rendern neu herein.
  const ordersKey = orders.map((o) => o.id).join(",");
  const customers = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of orders) if (o.customer_id) map.set(o.customer_id, o.customer_name ?? "—");
    return [...map].map(([id, name]) => ({ id, name }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- über ordersKey
  }, [ordersKey]);
  const [mode, setMode] = useState<Mode>("new");
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [projects, setProjects] = useState<ProjectPickOption[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode("new");
    setName(suggestName(orders));
    setCustomerId(customers[0]?.id ?? "");
    const dates = orders.map((o) => o.order_date).filter(Boolean) as string[];
    setStartDate(dates.length ? dates.sort()[0]! : new Date().toISOString().slice(0, 10));
    setProjectId("");
    setProjects(null);
    void loadProjectsForOrders(customers.map((c) => c.id)).then((res) => {
      if (res.ok) setProjects(res.projects);
    });
    // Nur beim Öffnen bzw. bei anderer Auswahl neu vorbelegen, nicht bei jedem Rendern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ordersKey]);

  const currency = orders[0]?.currency_code ?? "EUR";
  const sameCurrency = orders.every((o) => o.currency_code === currency);
  const total = orders.reduce((sum, o) => sum + o.total_gross_minor, 0);
  const customerIds = new Set(customers.map((c) => c.id));
  const ownProjects = (projects ?? []).filter((p) => p.customerId && customerIds.has(p.customerId));
  const otherProjects = (projects ?? []).filter((p) => !(p.customerId && customerIds.has(p.customerId)));

  async function submit() {
    if (mode === "existing" && !projectId) {
      appToast.error(t("financeOrders.toProject.pickProject"));
      return;
    }
    setBusy(true);
    const res = await assignOrdersToProject({
      orderIds: orders.map((o) => o.id),
      target:
        mode === "new"
          ? { mode: "new", name, customerId: customerId || null, startDate: startDate || null }
          : { mode: "existing", projectId },
    });
    setBusy(false);
    if (!res.ok) {
      appToast.error(t(res.error));
      return;
    }
    appToast.success(t("financeOrders.toProject.done", { count: orders.length }));
    onOpenChange(false);
    router.push(Routes.projects.project(res.projectId));
  }

  const optionClass = (active: boolean) =>
    cn(
      "rounded-[5px] border p-3",
      active
        ? "border-[var(--theme-brand-primary)] bg-[var(--theme-badge-soft-bg)] shadow-[inset_0_0_0_1px_var(--theme-brand-primary)]"
        : "border-[var(--shell-border-subtle)]",
    );
  const fieldRow = "grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm";

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg" data-orders-to-project>
        <DialogHeader>
          <DialogTitle>{t("financeOrders.toProject.title", { count: orders.length })}</DialogTitle>
          <p className="m-0 text-sm text-[var(--shell-text-secondary)]">
            {[
              customers.map((c) => c.name).join(", "),
              sameCurrency ? t("financeOrders.toProject.gross", { amount: formatMoney(total, currency) }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </DialogHeader>

        {customers.length > 1 ? (
          <p className="m-0 rounded-[5px] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
            {t("financeOrders.toProject.mixedCustomers")}
          </p>
        ) : null}

        <div className="grid gap-2.5" role="radiogroup">
          <div className={optionClass(mode === "new")}>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="radio"
                name="orders-to-project-mode"
                className="accent-[var(--theme-brand-primary)]"
                checked={mode === "new"}
                onChange={() => setMode("new")}
                data-to-project-mode="new"
              />
              {t("financeOrders.toProject.newProject")}
            </label>
            {mode === "new" ? (
              <div className={cn(fieldRow, "mt-3")}>
                <label htmlFor="to-project-name" className="text-[var(--shell-text-secondary)]">
                  {t("financeOrders.toProject.name")}
                </label>
                <Input id="to-project-name" value={name} onChange={(e) => setName(e.target.value)} data-to-project-name />
                <label htmlFor="to-project-customer" className="text-[var(--shell-text-secondary)]">
                  {t("nav.customers")}
                </label>
                <NativeSelect id="to-project-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="">{t("financeOrders.toProject.noCustomer")}</option>
                </NativeSelect>
                <span className="text-[var(--shell-text-secondary)]">{t("financeOrders.toProject.number")}</span>
                <span className="text-[var(--shell-text-muted)]">{t("financeOrders.toProject.numberAuto")}</span>
                <label htmlFor="to-project-start" className="text-[var(--shell-text-secondary)]">
                  {t("financeOrders.toProject.start")}
                </label>
                <DatePicker id="to-project-start" value={startDate} onChange={(v) => setStartDate(v ?? "")} />
              </div>
            ) : null}
          </div>

          <div className={optionClass(mode === "existing")}>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="radio"
                name="orders-to-project-mode"
                className="accent-[var(--theme-brand-primary)]"
                checked={mode === "existing"}
                onChange={() => setMode("existing")}
                data-to-project-mode="existing"
              />
              {t("financeOrders.toProject.existingProject")}
            </label>
            {mode === "existing" ? (
              <div className={cn(fieldRow, "mt-3")}>
                <label htmlFor="to-project-pick" className="text-[var(--shell-text-secondary)]">
                  {t("financeOrders.toProject.project")}
                </label>
                <NativeSelect
                  id="to-project-pick"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  disabled={projects === null}
                  data-to-project-pick
                >
                  <option value="">{projects === null ? t("common.loading") : t("common.selectPlaceholder")}</option>
                  {ownProjects.length > 0 ? (
                    <optgroup label={t("financeOrders.toProject.customerProjects")}>
                      {ownProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {[p.code, p.name].filter(Boolean).join(" · ")}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {otherProjects.length > 0 ? (
                    <optgroup label={t("financeOrders.toProject.otherProjects")}>
                      {otherProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {[p.code, p.name].filter(Boolean).join(" · ")}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </NativeSelect>
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" disabled={busy} onClick={() => void submit()} data-to-project-submit>
            {t("financeOrders.toProject.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
