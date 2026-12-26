import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildGraphSubscriptionBodies,
  createOrRenewGraphSubscriptions,
  graphSubscriptionExpirationIso,
  graphSubscriptionIdsForRenew,
  graphSubscriptionRenewRunAt,
} from "./graph-subscriptions.js";

describe("buildGraphSubscriptionBodies", () => {
  const notificationUrl = "https://simplave.example.com/api/mail/graph/notifications";
  const clientState = "a".repeat(64);
  const expirationDateTime = "2026-08-28T18:00:00.000Z";

  it("builds inbox messages and events resources for /me", () => {
    const bodies = buildGraphSubscriptionBodies({
      mailboxRoot: "/me",
      notificationUrl,
      clientState,
      expirationDateTime,
    });
    expect(bodies.mail).toEqual({
      changeType: "created,updated,deleted",
      notificationUrl,
      resource: "/me/mailFolders/inbox/messages",
      expirationDateTime,
      clientState,
    });
    expect(bodies.calendar).toEqual({
      changeType: "created,updated,deleted",
      notificationUrl,
      resource: "/me/events",
      expirationDateTime,
      clientState,
    });
  });

  it("uses shared mailbox root for delegated mailbox", () => {
    const root = "/users/team%40contoso.com";
    const bodies = buildGraphSubscriptionBodies({
      mailboxRoot: root,
      notificationUrl,
      clientState,
      expirationDateTime,
    });
    expect(bodies.mail.resource).toBe(`${root}/mailFolders/inbox/messages`);
    expect(bodies.calendar.resource).toBe(`${root}/events`);
  });
});

describe("graphSubscriptionExpirationIso", () => {
  it("expires 4000 minutes from now", () => {
    const now = new Date("2026-08-28T12:00:00.000Z");
    expect(graphSubscriptionExpirationIso(now)).toBe("2026-08-31T06:40:00.000Z");
  });
});

describe("graphSubscriptionRenewRunAt", () => {
  it("schedules renew 6 hours before expiry", () => {
    const expiresAt = new Date("2026-08-31T06:40:00.000Z");
    expect(graphSubscriptionRenewRunAt(expiresAt).toISOString()).toBe("2026-08-31T00:40:00.000Z");
  });
});

describe("graphSubscriptionIdsForRenew", () => {
  it("reuses existing subscription ids when client state is present", () => {
    expect(
      graphSubscriptionIdsForRenew({
        graph_client_state_encrypted: "enc-state",
        graph_subscription_mail_id: "mail-1",
        graph_subscription_calendar_id: "cal-1",
      }),
    ).toEqual({ existingMailId: "mail-1", existingCalendarId: "cal-1" });
  });

  it("clears existing ids when client state is missing", () => {
    expect(
      graphSubscriptionIdsForRenew({
        graph_client_state_encrypted: null,
        graph_subscription_mail_id: "mail-1",
        graph_subscription_calendar_id: "cal-1",
      }),
    ).toEqual({ existingMailId: null, existingCalendarId: null });
  });
});

describe("createOrRenewGraphSubscriptions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs new subscriptions and returns ids on 201", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/subscriptions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { resource: string };
        const id = body.resource.includes("/events") ? "cal-sub" : "mail-sub";
        return new Response(
          JSON.stringify({ id, expirationDateTime: "2026-09-24T06:40:00.000Z" }),
          { status: 201 },
        );
      }
      return new Response("unexpected", { status: 500 });
    });

    const result = await createOrRenewGraphSubscriptions(
      {
        accessToken: "token",
        mailboxRoot: "/me",
        notificationUrl: "https://simplave.example.com/api/mail/graph/notifications",
        clientState: "state",
        existingMailId: null,
        existingCalendarId: null,
        expirationDateTime: "2026-09-24T06:40:00.000Z",
      },
      fetchImpl as typeof fetch,
    );

    expect(result).toEqual({
      mailId: "mail-sub",
      calendarId: "cal-sub",
      expiresAt: new Date("2026-09-24T06:40:00.000Z"),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("falls back to POST when PATCH returns 410", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/subscriptions/mail-old") && init?.method === "PATCH") {
        return new Response("gone", { status: 410 });
      }
      if (url.endsWith("/subscriptions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { resource: string };
        const id = body.resource.includes("/events") ? "cal-new" : "mail-new";
        return new Response(
          JSON.stringify({ id, expirationDateTime: "2026-09-24T06:40:00.000Z" }),
          { status: 201 },
        );
      }
      if (url.includes("/subscriptions/cal-old") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "cal-old", expirationDateTime: "2026-09-24T06:40:00.000Z" }), {
          status: 200,
        });
      }
      return new Response("unexpected", { status: 500 });
    });

    const result = await createOrRenewGraphSubscriptions(
      {
        accessToken: "token",
        mailboxRoot: "/me",
        notificationUrl: "https://simplave.example.com/api/mail/graph/notifications",
        clientState: "state",
        existingMailId: "mail-old",
        existingCalendarId: "cal-old",
        expirationDateTime: "2026-09-24T06:40:00.000Z",
      },
      fetchImpl as typeof fetch,
    );

    expect(result.mailId).toBe("mail-new");
    expect(result.calendarId).toBe("cal-old");
    const postCalls = fetchImpl.mock.calls.filter(
      ([, init]) => (init as RequestInit | undefined)?.method === "POST",
    );
    expect(postCalls).toHaveLength(1);
  });

  it("falls back to POST when PATCH returns 404", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/subscriptions/mail-old") && init?.method === "PATCH") {
        return new Response("not found", { status: 404 });
      }
      if (url.endsWith("/subscriptions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { resource: string };
        const id = body.resource.includes("/events") ? "cal-new" : "mail-new";
        return new Response(
          JSON.stringify({ id, expirationDateTime: "2026-09-24T06:40:00.000Z" }),
          { status: 201 },
        );
      }
      if (url.includes("/subscriptions/cal-old") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "cal-old", expirationDateTime: "2026-09-24T06:40:00.000Z" }), {
          status: 200,
        });
      }
      return new Response("unexpected", { status: 500 });
    });

    const result = await createOrRenewGraphSubscriptions(
      {
        accessToken: "token",
        mailboxRoot: "/me",
        notificationUrl: "https://simplave.example.com/api/mail/graph/notifications",
        clientState: "state",
        existingMailId: "mail-old",
        existingCalendarId: "cal-old",
        expirationDateTime: "2026-09-24T06:40:00.000Z",
      },
      fetchImpl as typeof fetch,
    );

    expect(result.mailId).toBe("mail-new");
    expect(result.calendarId).toBe("cal-old");
    const postCalls = fetchImpl.mock.calls.filter(
      ([, init]) => (init as RequestInit | undefined)?.method === "POST",
    );
    expect(postCalls).toHaveLength(1);
  });
});
