"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { appToast } from "@/lib/ui/app-toast";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/useT";

const LEAVE_API = "/dashboard/self-service/leave/api";

type LeaveType = {
  id: string;
  name: string;
  category: string;
  requires_reason: boolean;
};

type LeaveBalance = {
  year: number;
  entitlement: number;
  used: number;
  carried_over: number;
  adjustment: number;
  // Supabase embeds the related row under the table name.
  hr_core_leave_types: { name: string; category: string } | null;
};

function diffDaysInclusive(start: string, end: string): number {
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

export function LeaveRequestWidgetBody() {
  const t = useT();
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(LEAVE_API);
      if (!res.ok) return;
      const json = (await res.json()) as {
        leaveTypes?: LeaveType[];
        balances?: LeaveBalance[];
      };
      if (cancelled) return;
      setTypes(json.leaveTypes ?? []);
      setBalances(json.balances ?? []);
      setTypeId((prev) => prev ?? json.leaveTypes?.[0]?.id ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const available = useMemo(() => {
    const year = new Date().getFullYear();
    const paid = balances.find(
      (b) => b.year === year && b.hr_core_leave_types?.category === "PAID"
    );
    return paid
      ? paid.entitlement + paid.carried_over + paid.adjustment - paid.used
      : null;
  }, [balances]);

  const selectedType = types.find((x) => x.id === typeId) ?? null;

  const submit = () =>
    startTransition(async () => {
      const days_count = diffDaysInclusive(start, end);
      if (!typeId || days_count <= 0) {
        appToast.error(t("dashboard.panels.leaveForm.invalid"));
        return;
      }
      if (selectedType?.requires_reason && !reason.trim()) {
        appToast.error(t("dashboard.panels.leaveForm.reasonRequired"));
        return;
      }
      const formData = new FormData();
      formData.append("request_type", "leave");
      formData.append("leave_type_id", typeId);
      formData.append("start_date", start);
      formData.append("end_date", end);
      formData.append("days_count", String(days_count));
      if (reason.trim()) formData.append("reason", reason.trim());
      if (selectedType?.requires_reason && reason.trim()) {
        formData.append("special_reason", reason.trim());
      }

      let ok = false;
      try {
        const res = await fetch(LEAVE_API, { method: "POST", body: formData });
        const result = (await res.json().catch(() => null)) as
          | { success?: boolean }
          | null;
        ok = res.ok && Boolean(result?.success);
      } catch {
        ok = false;
      }

      if (!ok) {
        appToast.error(t("dashboard.panels.leaveForm.error"));
        return;
      }
      appToast.success(t("dashboard.panels.leaveForm.submitted"));
      setStart("");
      setEnd("");
      setReason("");
    });

  return (
    <div className="flex flex-col gap-3">
      {available !== null ? (
        <div className="text-sm text-[var(--shell-text-secondary)]">
          {t("dashboard.panels.leaveForm.remaining")}:{" "}
          <strong>{available}</strong>
        </div>
      ) : null}

      <Select
        items={types.map((x) => ({ value: x.id, label: x.name }))}
        value={typeId}
        onValueChange={(value) => setTypeId(value)}
      >
        <SelectTrigger size="sm" className="w-full">
          <SelectValue placeholder={t("dashboard.panels.leaveForm.selectType")}>
            {selectedType?.name}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {types.map((x) => (
            <SelectItem key={x.id} value={x.id}>
              {x.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex gap-2">
        <input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          aria-label={t("dashboard.panels.leaveForm.from")}
          className="w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2 py-1 text-sm"
        />
        <input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          aria-label={t("dashboard.panels.leaveForm.to")}
          className="w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2 py-1 text-sm"
        />
      </div>

      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t("dashboard.panels.leaveForm.reason")}
        className="w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2 py-1 text-sm"
      />

      <Button type="button" disabled={pending} onClick={submit}>
        {t("dashboard.panels.leaveForm.submit")}
      </Button>
    </div>
  );
}
