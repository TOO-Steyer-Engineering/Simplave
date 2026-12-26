"use client";

import * as React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount } from "@/lib/mail/types";
import type { MailCalendarKind } from "@/lib/mail/calendar-list";
import { CALENDAR_COLOR_PALETTE, calendarColorNameKey } from "@/lib/mail/calendar-colors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";

const KINDS: MailCalendarKind[] = ["local", "ics", "person", "group"];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: MailAccount[];
  onCreated: () => void;
};

export function CalendarAddDialog({ open, onOpenChange, accounts, onCreated }: Props) {
  const { t } = useI18n();
  const graphAccounts = accounts.filter((account) => account.provider === "microsoft365_graph" && account.status === "active");
  const [kind, setKind] = React.useState<MailCalendarKind>("local");
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<string>(CALENDAR_COLOR_PALETTE[0]);
  const [icsUrl, setIcsUrl] = React.useState("");
  const [personEmail, setPersonEmail] = React.useState("");
  const [groupId, setGroupId] = React.useState("");
  const [accountId, setAccountId] = React.useState(graphAccounts[0]?.id ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setKind("local");
    setName("");
    setColor(CALENDAR_COLOR_PALETTE[0]);
    setIcsUrl("");
    setPersonEmail("");
    setGroupId("");
    setAccountId(graphAccounts[0]?.id ?? "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Formular nur beim Öffnen zurücksetzen
  }, [open]);

  async function handleSubmit() {
    if (!name.trim()) {
      setError(t("mail.calendar.calendarName"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          name: name.trim(),
          color,
          accountId: kind === "person" || kind === "group" ? accountId : null,
          icsUrl: kind === "ics" ? icsUrl.trim() : null,
          personEmail: kind === "person" ? personEmail.trim() : null,
          groupId: kind === "group" ? groupId.trim() : null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? t("common.error"));
        return;
      }
      onOpenChange(false);
      onCreated();
    } finally {
      setSaving(false);
    }
  }

  const kindItems = KINDS.map((item) => ({ value: item, label: t(`mail.calendar.kind${item[0].toUpperCase()}${item.slice(1)}`) }));

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("mail.calendar.addCalendar")}</SheetTitle>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.selectCalendar")}</Label>
            <Select value={kind} onValueChange={(value) => value && setKind(value as MailCalendarKind)} items={kindItems}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {kindItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.calendarName")}</Label>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          {kind === "local" ? (
            <div className="flex flex-wrap gap-2">
              {CALENDAR_COLOR_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={t(calendarColorNameKey(swatch))}
                  className="size-6 rounded-full border-2"
                  style={{ backgroundColor: swatch, borderColor: color === swatch ? "var(--shell-text-primary)" : "transparent" }}
                  onClick={() => setColor(swatch)}
                />
              ))}
            </div>
          ) : null}
          {kind === "ics" ? (
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.icsUrl")}</Label>
              <Input value={icsUrl} onChange={(event) => setIcsUrl(event.target.value)} placeholder="https://" />
            </div>
          ) : null}
          {kind === "person" || kind === "group" ? (
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.account")}</Label>
              <Select value={accountId} onValueChange={(value) => value && setAccountId(value)} items={graphAccounts.map((account) => ({ value: account.id, label: account.email_address }))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {graphAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.email_address}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {kind === "person" ? (
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.personEmail")}</Label>
              <Input value={personEmail} onChange={(event) => setPersonEmail(event.target.value)} />
            </div>
          ) : null}
          {kind === "group" ? (
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.groupId")}</Label>
              <Input value={groupId} onChange={(event) => setGroupId(event.target.value)} />
            </div>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        </div>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" disabled={saving} onClick={() => void handleSubmit()}>
            {t("mail.calendar.subscribe")}
          </Button>
        </SheetFooter>
      </div>
    </CreateSideSheet>
  );
}
