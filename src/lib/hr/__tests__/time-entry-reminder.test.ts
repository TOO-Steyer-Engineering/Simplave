import { beforeEach, describe, expect, it, vi } from "vitest";

const created: { userIds: string[]; sourceId?: string | null; body?: string | null }[] = [];
let tables: Record<string, Record<string, unknown>[]> = {};

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: vi.fn(async () => fakeService()),
}));
vi.mock("@/lib/notifications/create-in-app-notifications", () => ({
  createInAppNotifications: vi.fn(async (_s: unknown, input: { userIds: string[]; sourceId?: string; body?: string }) => {
    created.push(input);
    return input.userIds.length;
  }),
}));
vi.mock("@/i18n/server", () => ({
  getServerTranslatorForLocale: vi.fn(async () => ({
    t: (key: string, p?: Record<string, unknown>) => (p ? `${key}:${JSON.stringify(p)}` : key),
  })),
}));

import { reminderDue, runTimeEntryRemindersOnce, type ReminderRow } from "../time-entry-reminder.server";

/** Minimaler Abfrage-Nachbau: eq/in/gte/lte/lt filtern die Zeilen der Tabelle. */
function fakeService() {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
        in: (k: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[k]))), q),
        gte: (k: string, v: string) => ((rows = rows.filter((r) => String(r[k]) >= v)), q),
        lte: (k: string, v: string) => ((rows = rows.filter((r) => String(r[k]) <= v)), q),
        maybeSingle: async () => ({ data: rows[0] ?? null }),
        then: (resolve: (v: { data: unknown[] }) => unknown) => resolve({ data: rows }),
      };
      return q;
    },
  };
}

const row = (over: Partial<ReminderRow> = {}): ReminderRow => ({
  user_id: "u1",
  tenant_id: "t1",
  remind_at: "17:00:00",
  time_zone: "Europe/Berlin",
  last_claude_checkin_day: null,
  ...over,
});

describe("reminderDue", () => {
  // Mittwoch, 13.01.2027, 16:30 UTC = 17:30 in Berlin = 21:30 in Almaty
  const now = new Date("2027-01-13T16:30:00Z");

  it("uses the person's own time zone", () => {
    expect(reminderDue(row(), now)).toEqual({ due: true, day: "2027-01-13" });
    expect(reminderDue(row({ remind_at: "18:00" }), now).due).toBe(false);
    expect(reminderDue(row({ time_zone: "America/New_York" }), now).due).toBe(false);
  });

  it("stays quiet when Claude already asked that day", () => {
    expect(reminderDue(row({ last_claude_checkin_day: "2027-01-13" }), now).due).toBe(false);
    expect(reminderDue(row({ last_claude_checkin_day: "2027-01-12" }), now).due).toBe(true);
  });
});

describe("runTimeEntryRemindersOnce", () => {
  const now = new Date("2027-01-13T16:30:00Z");

  beforeEach(() => {
    created.length = 0;
    tables = {
      hr_time_entry_reminders: [{ ...row(), enabled: true }],
      hr_core_employees: [{ id: "e1", user_id: "u1", tenant_id: "t1", is_active: true }],
      hr_core_employee_work_schedules: [],
      hr_core_leave_requests: [],
      hr_core_work_sessions: [],
      tenant_settings: [{ tenant_id: "t1", default_locale: "de" }],
    };
  });

  it("reminds once per day and counts earlier missing work days", async () => {
    tables.hr_core_work_sessions = [{ employee_id: "e1", work_date: "2027-01-12" }];
    expect(await runTimeEntryRemindersOnce(now)).toBe(1);
    expect(created[0]).toMatchObject({ userIds: ["u1"], sourceId: "t1:2027-01-13" });
    // 30.12.–11.01. ohne Wochenenden = 9 Arbeitstage ohne Eintrag (12.01. ist gebucht)
    expect(created[0].body).toBe('timeReminder.bodyWithEarlier:{"count":9}');
  });

  it("does nothing when today is already booked, on leave or a day off", async () => {
    tables.hr_core_work_sessions = [{ employee_id: "e1", work_date: "2027-01-13" }];
    expect(await runTimeEntryRemindersOnce(now)).toBe(0);

    tables.hr_core_work_sessions = [];
    tables.hr_core_leave_requests = [
      { employee_id: "e1", start_date: "2027-01-11", end_date: "2027-01-15", status: "APPROVED" },
    ];
    expect(await runTimeEntryRemindersOnce(now)).toBe(0);

    tables.hr_core_leave_requests = [];
    expect(await runTimeEntryRemindersOnce(new Date("2027-01-16T16:30:00Z"))).toBe(0); // Samstag
  });

  it("skips disabled settings and people without an active employee profile", async () => {
    tables.hr_time_entry_reminders = [{ ...row(), enabled: false }];
    expect(await runTimeEntryRemindersOnce(now)).toBe(0);
    tables.hr_time_entry_reminders = [{ ...row(), enabled: true }];
    tables.hr_core_employees = [{ id: "e1", user_id: "u1", tenant_id: "t1", is_active: false }];
    expect(await runTimeEntryRemindersOnce(now)).toBe(0);
  });
});

describe("notificationSourceUuid", () => {
  it("keeps UUIDs and maps other keys to a stable UUID", async () => {
    const { notificationSourceUuid } =
      await vi.importActual<typeof import("@/lib/notifications/create-in-app-notifications")>(
        "@/lib/notifications/create-in-app-notifications",
      );
    const id = "3F2504E0-4F89-41D3-9A0C-0305E82C3301";
    expect(await notificationSourceUuid(id)).toBe(id.toLowerCase());
    const a = await notificationSourceUuid("t1:2027-01-13");
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await notificationSourceUuid("t1:2027-01-13")).toBe(a);
    expect(await notificationSourceUuid("t1:2027-01-14")).not.toBe(a);
  });
});
