"use client";

import * as React from "react";
import { Video, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount } from "@/lib/mail/types";
import { mailAccountsForCompose } from "@/lib/mail/account-access";
import { isWritableCalendar, type MailCalendarListItem } from "@/lib/mail/calendar-list";
import { formatMailAccountOptionLabel } from "@/lib/mail/mailbox-signature";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { defaultEventSlot } from "@/lib/mail/calendar-utils";
import {
  isUsableOnlineMeetingUrl,
  onlineMeetingBodyHtml,
  onlineMeetingCopy,
  onlineMeetingDisplayHost,
} from "@/lib/mail/online-meeting-url";
import {
  CalendarAttendeeInput,
  type CalendarAttendee,
} from "@/components/mail/calendar/CalendarAttendeeInput";

export type CalendarComposePrefill = {
  accountId?: string;
  startsAt?: string;
  endsAt?: string;
  subject?: string;
  location?: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: MailAccount[];
  calendars?: MailCalendarListItem[];
  prefill: CalendarComposePrefill | null;
  focusDate: Date;
  /** Vorbelegtes Datum; ohne den Prop verhält sich der Dialog wie bisher. */
  initialDate?: Date;
  /** Gesetztes Event wird per PATCH gespeichert statt neu angelegt. */
  eventId?: string | null;
  onCreated: (createdId?: string) => void;
};

export function CalendarComposeDialog({
  open,
  onOpenChange,
  accounts,
  calendars = [],
  prefill,
  focusDate,
  initialDate,
  eventId = null,
  onCreated,
}: Props) {
  const { t } = useI18n();
  const activeAccounts = React.useMemo(
    () => mailAccountsForCompose(accounts).filter((a) => a.status === "active"),
    [accounts]
  );
  const defaults = defaultEventSlot(initialDate ?? focusDate);
  const writableCalendars = React.useMemo(
    () => calendars.filter((calendar) => calendar.visible && isWritableCalendar(calendar.kind)),
    [calendars],
  );
  const [accountId, setAccountId] = React.useState(activeAccounts[0]?.id ?? "");
  const [calendarId, setCalendarId] = React.useState(writableCalendars[0]?.id ?? "");
  const [subject, setSubject] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [startsAt, setStartsAt] = React.useState(defaults.startsAt);
  const [endsAt, setEndsAt] = React.useState(defaults.endsAt);
  const [attendees, setAttendees] = React.useState<CalendarAttendee[]>([]);
  const [sendInvitations, setSendInvitations] = React.useState(true);
  const [addTeamsMeeting, setAddTeamsMeeting] = React.useState(false);
  const [meetingUrl, setMeetingUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const accountItems = React.useMemo(
    () =>
      activeAccounts.map((a) => ({
        value: a.id,
        label: formatMailAccountOptionLabel(a),
      })),
    [activeAccounts]
  );

  React.useEffect(() => {
    if (!open) return;
    const slot = defaultEventSlot(initialDate ?? focusDate);
    setAccountId(prefill?.accountId ?? activeAccounts[0]?.id ?? "");
    setCalendarId(writableCalendars[0]?.id ?? "");
    setSubject(prefill?.subject ?? "");
    setLocation(prefill?.location ?? "");
    setStartsAt(prefill?.startsAt ?? slot.startsAt);
    setEndsAt(prefill?.endsAt ?? slot.endsAt);
    setAttendees([]);
    setSendInvitations(true);
    setAddTeamsMeeting(false);
    setMeetingUrl("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Formular nur beim Öffnen zurücksetzen
  }, [open, prefill]);

  async function handleSave() {
    const selectedCalendar = writableCalendars.find((calendar) => calendar.id === calendarId) ?? null;
    if (!subject.trim() || !startsAt || !endsAt || (!eventId && !selectedCalendar && !accountId)) {
      setError(t("mail.calendar.formIncomplete"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (eventId) {
        const res = await fetch(`/api/calendar/events/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: subject.trim(),
            location: location.trim() || null,
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? t("common.error"));
          return;
        }
        onOpenChange(false);
        onCreated();
        return;
      }
      const storedMeetingUrl = addTeamsMeeting ? meetingUrl.trim() : "";
      const usableMeeting = isUsableOnlineMeetingUrl(storedMeetingUrl);
      const res = await fetch("/api/calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: selectedCalendar?.account_id ?? accountId,
          calendarId: selectedCalendar?.id,
          subject: subject.trim(),
          location: location.trim() || null,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          attendees: attendees.map((a) => ({ address: a.address, name: a.name })),
          sendInvitations: attendees.length > 0 && sendInvitations,
          isOnlineMeeting: addTeamsMeeting,
          onlineMeetingUrl: usableMeeting ? storedMeetingUrl : undefined,
          bodyHtml: usableMeeting
            ? onlineMeetingBodyHtml(storedMeetingUrl, t(onlineMeetingCopy(storedMeetingUrl).joinKey))
            : undefined,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? t("common.error"));
        return;
      }
      const data = (await res.json()) as { id?: string };
      onOpenChange(false);
      onCreated(typeof data.id === "string" ? data.id : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{eventId ? t("common.edit") : t("mail.calendar.newEvent")}</SheetTitle>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="space-y-3">
          {eventId ? null : writableCalendars.length > 0 ? (
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.selectCalendar")}</Label>
            <Select
              value={calendarId}
              onValueChange={(value) => value && setCalendarId(value)}
              items={writableCalendars.map((calendar) => ({ value: calendar.id, label: calendar.name }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("mail.calendar.selectCalendar")} />
              </SelectTrigger>
              <SelectContent>
                {writableCalendars.map((calendar) => (
                  <SelectItem key={calendar.id} value={calendar.id}>
                    {calendar.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          ) : (
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.account")}</Label>
            <Select
              value={accountId}
              onValueChange={(v) => v && setAccountId(v)}
              items={accountItems}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("mail.calendar.account")} />
              </SelectTrigger>
              <SelectContent>
                {activeAccounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {formatMailAccountOptionLabel(a)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          )}
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.subject")}</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.location")}</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.startsAt")}</Label>
              <Input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("mail.calendar.endsAt")}</Label>
              <Input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>
          {eventId ? null : (
          <>
          <div className="space-y-1.5">
            <Label>{t("mail.calendar.attendees")}</Label>
            <CalendarAttendeeInput
              attendees={attendees}
              onChange={setAttendees}
              placeholder={t("mail.calendar.attendeesHint")}
            />
          </div>
          {attendees.length > 0 ? (
            <div className="flex items-start gap-2 rounded-lg border border-dashed border-input px-3 py-2.5">
              <Checkbox
                id="calendar-send-invitations"
                checked={sendInvitations}
                onCheckedChange={(checked) => setSendInvitations(Boolean(checked))}
                className="mt-0.5"
              />
              <div className="space-y-0.5">
                <Label htmlFor="calendar-send-invitations" className="cursor-pointer font-normal">
                  {t("mail.calendar.sendInvitations")}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t("mail.calendar.sendInvitationsHint")}
                </p>
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-[auto_1fr] items-start gap-x-2 gap-y-2 rounded-lg border border-dashed border-input px-3 py-2.5">
            <Checkbox
              id="calendar-meeting-link"
              checked={addTeamsMeeting}
              onCheckedChange={(checked) => setAddTeamsMeeting(Boolean(checked))}
              className="mt-0.5"
            />
            <Label htmlFor="calendar-meeting-link" className="cursor-pointer font-normal">
              {t("mail.calendar.meetingUrl")}
            </Label>
            {addTeamsMeeting ? (
              <MeetingLinkField
                url={meetingUrl}
                onChange={setMeetingUrl}
                placeholder={t("mail.calendar.meetingUrlPlaceholder")}
                inputLabel={t("mail.calendar.meetingUrl")}
                removeLabel={t("common.remove")}
                caption={meetingLinkCaption(meetingUrl, t)}
              />
            ) : null}
          </div>
          </>
          )}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        </div>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" disabled={saving} onClick={() => void handleSave()}>
            {t("common.save")}
          </Button>
        </SheetFooter>
      </div>
    </CreateSideSheet>
  );
}

function meetingLinkCaption(url: string, t: (key: string) => string): string | null {
  if (!isUsableOnlineMeetingUrl(url)) return null;
  const copy = onlineMeetingCopy(url);
  if (copy.providerKey) return t(copy.providerKey);
  return onlineMeetingDisplayHost(url);
}

function MeetingLinkField({
  url,
  onChange,
  placeholder,
  inputLabel,
  removeLabel,
  caption,
}: {
  url: string;
  onChange: (value: string) => void;
  placeholder: string;
  inputLabel: string;
  removeLabel: string;
  caption: string | null;
}) {
  if (caption) {
    return (
      <div
        className="col-span-2 flex min-w-0 items-center gap-2 rounded-md border border-input bg-background px-2.5 py-1.5"
        title={url}
      >
        <Video className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm">{caption}</span>
        <button
          type="button"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={removeLabel}
          onClick={() => onChange("")}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <Input
      className="col-span-2"
      value={url}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={inputLabel}
    />
  );
}
