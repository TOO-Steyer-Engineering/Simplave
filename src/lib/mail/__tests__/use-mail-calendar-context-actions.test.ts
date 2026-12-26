import { describe, expect, it, vi } from "vitest";

import { buildMailCalendarContextActions } from "@/lib/mail/use-mail-calendar-context-actions";

function build(overrides: Partial<Parameters<typeof buildMailCalendarContextActions>[0]> = {}) {
  return buildMailCalendarContextActions({
    eventId: "e1",
    t: (key: string) => key,
    onOpen: vi.fn(),
    onRespond: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  });
}

function byId(actions: ReturnType<typeof build>, id: string) {
  return actions.find((a) => a.id === id);
}

describe("buildMailCalendarContextActions", () => {
  it("offers open, all three invitation responses, and delete — none hidden", () => {
    for (const id of ["open", "accept", "tentative", "decline", "delete"]) {
      expect(byId(build(), id)!.hidden).toBeFalsy();
    }
  });

  it("marks delete as destructive", () => {
    expect(byId(build(), "delete")!.variant).toBe("destructive");
  });

  it("passes the accepted response through to onRespond", () => {
    const onRespond = vi.fn();
    byId(build({ onRespond }), "accept")!.onSelect!();
    expect(onRespond).toHaveBeenCalledWith("accepted");
  });

  it("passes the tentative response through to onRespond", () => {
    const onRespond = vi.fn();
    byId(build({ onRespond }), "tentative")!.onSelect!();
    expect(onRespond).toHaveBeenCalledWith("tentative");
  });

  it("passes the declined response through to onRespond", () => {
    const onRespond = vi.fn();
    byId(build({ onRespond }), "decline")!.onSelect!();
    expect(onRespond).toHaveBeenCalledWith("declined");
  });

  it("wires open and delete to distinct handlers, each firing only its own", () => {
    const onOpen = vi.fn();
    const onDelete = vi.fn();
    const actions = build({ onOpen, onDelete });

    byId(actions, "open")!.onSelect!();
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();

    byId(actions, "delete")!.onSelect!();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
