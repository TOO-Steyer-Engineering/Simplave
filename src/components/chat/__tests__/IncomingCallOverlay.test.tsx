/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { ChatCall, ChatCallParticipant } from "@/lib/chat/chat-call-types";
import { IncomingCallOverlay } from "../IncomingCallOverlay";
import { INCOMING_CALL_I18N } from "../incoming-call-i18n";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const participantBase = {
  invitedAt: "2026-09-20T10:00:00.000Z",
  joinedAt: null,
  leftAt: null,
  lastSeenAt: null,
} satisfies Omit<ChatCallParticipant, "userId" | "displayName" | "state">;

function sampleCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return {
    callId: "call-1",
    roomId: "room-1",
    callerId: "user-caller",
    calleeId: "user-callee",
    livekitRoom: "lk-room-1",
    status: "ringing",
    startedAt: null,
    endedAt: null,
    endedReason: null,
    createdAt: "2026-09-09T10:00:00.000Z",
    callerName: "Jonas Weber",
    calleeName: "Max Mustermann",
    ...overrides,
  };
}

function groupCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return sampleCall({
    callId: "call-group",
    roomKind: "group",
    roomTitle: "Team Chat",
    initiatedBy: "user-caller",
    initiatorName: "Jonas Weber",
    mediaMode: "video",
    participants: [
      {
        userId: "user-caller",
        displayName: "Jonas Weber",
        state: "joined",
        ...participantBase,
      },
      {
        userId: "user-callee",
        displayName: "Max Mustermann",
        state: "invited",
        ...participantBase,
      },
      {
        userId: "user-anna",
        displayName: "Anna Schmidt",
        state: "invited",
        ...participantBase,
      },
    ],
    ...overrides,
  });
}

function dmCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return sampleCall({
    callId: "call-dm",
    roomKind: "dm",
    roomTitle: null,
    initiatedBy: "user-caller",
    initiatorName: "Max Mustermann",
    mediaMode: "audio",
    participants: [
      {
        userId: "user-caller",
        displayName: "Max Mustermann",
        state: "joined",
        ...participantBase,
      },
      {
        userId: "user-callee",
        displayName: "Ich",
        state: "invited",
        ...participantBase,
      },
    ],
    ...overrides,
  });
}

type OverlayProps = {
  call: ChatCall;
  onJoin?: (callId: string) => void;
  onDecline?: (callId: string) => void;
  onAccept?: (callId: string) => void;
  onReject?: (callId: string) => void;
};

function renderOverlay(props: OverlayProps) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <IncomingCallOverlay {...props} />
    </I18nProvider>,
  );
}

function joinLabel() {
  return "Beitreten";
}

function declineLabel() {
  return "Ablehnen";
}

describe("IncomingCallOverlay", () => {
  it("zeigt Gruppenraumtitel, Initiator und eingeladene Teilnehmer", () => {
    renderOverlay({
      call: groupCall(),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.getByTestId("incoming-call-overlay")).toBeTruthy();
    expect(screen.getByText("Team Chat")).toBeTruthy();
    expect(screen.getByTestId("incoming-call-initiator").textContent).toContain("Jonas Weber lädt ein");
    expect(screen.getByTestId("incoming-call-invited-count").textContent).toContain("2 eingeladen");
  });

  it("zeigt Audio- und Video-Badge mit sinnvoller Kennzeichnung", () => {
    const { rerender } = renderOverlay({
      call: dmCall(),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    const audioBadge = screen.getByTestId("incoming-call-media-badge");
    expect(audioBadge.textContent).toContain("Audio");
    expect(audioBadge.getAttribute("aria-label")).toBe("Audioanruf");

    rerender(
      <I18nProvider locale="de" messages={de}>
        <IncomingCallOverlay call={groupCall()} onJoin={vi.fn()} onDecline={vi.fn()} />
      </I18nProvider>,
    );

    const videoBadge = screen.getByTestId("incoming-call-media-badge");
    expect(videoBadge.textContent).toContain("Video");
    expect(videoBadge.getAttribute("aria-label")).toBe("Videoanruf");
  });

  it("nutzt für Direktchats den Initiatornamen als Überschrift", () => {
    renderOverlay({
      call: dmCall(),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.getByText("Max Mustermann")).toBeTruthy();
    expect(screen.queryByTestId("incoming-call-initiator")).toBeNull();
    expect(screen.queryByTestId("incoming-call-invited-count")).toBeNull();
  });

  it("fällt für fehlenden Initiator auf den Legacy-callerName zurück", () => {
    renderOverlay({
      call: dmCall({ initiatorName: "", callerName: "Legacy Caller" }),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.getByText("Legacy Caller")).toBeTruthy();
  });

  it("ruft onJoin und onDecline mit callId auf", async () => {
    const onJoin = vi.fn();
    const onDecline = vi.fn();

    renderOverlay({ call: groupCall(), onJoin, onDecline });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    const declineButton = screen.getByRole("button", { name: declineLabel() });

    fireEvent.click(joinButton);
    await waitFor(() => {
      expect(onJoin).toHaveBeenCalledWith("call-group");
      expect(joinButton.hasAttribute("disabled")).toBe(false);
    });

    fireEvent.click(declineButton);

    expect(onDecline).toHaveBeenCalledWith("call-group");
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);
  });

  it("bevorzugt onJoin/onDecline gegenüber deprecated onAccept/onReject", async () => {
    const onJoin = vi.fn();
    const onDecline = vi.fn();
    const onAccept = vi.fn();
    const onReject = vi.fn();

    renderOverlay({
      call: groupCall(),
      onJoin,
      onDecline,
      onAccept,
      onReject,
    });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    const declineButton = screen.getByRole("button", { name: declineLabel() });

    fireEvent.click(joinButton);
    await waitFor(() => {
      expect(onJoin).toHaveBeenCalledWith("call-group");
      expect(joinButton.hasAttribute("disabled")).toBe(false);
    });

    fireEvent.click(declineButton);

    expect(onDecline).toHaveBeenCalledWith("call-group");
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(onAccept).not.toHaveBeenCalled();
    expect(onReject).not.toHaveBeenCalled();
  });

  it("unterstützt deprecated onAccept/onReject als Alias", () => {
    const onAccept = vi.fn();
    const onReject = vi.fn();

    renderOverlay({ call: groupCall(), onAccept, onReject });

    fireEvent.click(screen.getByRole("button", { name: joinLabel() }));

    expect(onAccept).toHaveBeenCalledWith("call-group");
    expect(onReject).not.toHaveBeenCalled();
  });

  it("zeigt Gruppen-Invite-Count auch bei 0", () => {
    renderOverlay({
      call: groupCall({
        participants: [
          {
            userId: "user-caller",
            displayName: "Jonas Weber",
            state: "joined",
            ...participantBase,
          },
        ],
      }),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.getByTestId("incoming-call-invited-count").textContent).toContain("0 eingeladen");
  });

  it("nutzt Fallback-Raumtitel und 0 eingeladen ohne participants", () => {
    renderOverlay({
      call: groupCall({ roomTitle: null, participants: undefined }),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.getByText("Gruppenchat")).toBeTruthy();
    expect(screen.getByTestId("incoming-call-invited-count").textContent).toContain("0 eingeladen");
  });

  it("setzt busy nach rejected Join-Promise zurück ohne unhandled rejection", async () => {
    const rejections: unknown[] = [];
    const onUnhandled = (event: PromiseRejectionEvent) => {
      rejections.push(event.reason);
    };
    window.addEventListener("unhandledrejection", onUnhandled);

    const onJoin = vi.fn(() => Promise.reject(new Error("join failed")));
    renderOverlay({ call: groupCall(), onJoin, onDecline: vi.fn() });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    fireEvent.click(joinButton);

    await waitFor(() => {
      expect(joinButton.hasAttribute("disabled")).toBe(false);
    });
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(rejections).toHaveLength(0);

    window.removeEventListener("unhandledrejection", onUnhandled);
  });

  it("blockiert Doppel- und Gegen-Klicks während async Decline", async () => {
    let resolveDecline: (() => void) | undefined;
    const onDecline = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveDecline = resolve;
        }),
    );

    renderOverlay({ call: groupCall(), onJoin: vi.fn(), onDecline });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    const declineButton = screen.getByRole("button", { name: declineLabel() });

    fireEvent.click(declineButton);
    fireEvent.click(declineButton);
    fireEvent.click(joinButton);

    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(joinButton.hasAttribute("disabled")).toBe(true);
    expect(declineButton.hasAttribute("disabled")).toBe(true);

    resolveDecline?.();
    await waitFor(() => {
      expect(joinButton.hasAttribute("disabled")).toBe(false);
      expect(declineButton.hasAttribute("disabled")).toBe(false);
    });
  });

  it("setzt busy nach sync throw im Handler zurück", () => {
    const onJoin = vi.fn(() => {
      throw new Error("boom");
    });

    renderOverlay({ call: groupCall(), onJoin, onDecline: vi.fn() });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    fireEvent.click(joinButton);

    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(joinButton.hasAttribute("disabled")).toBe(false);
  });

  it("bleibt ohne Handler ein No-Op ohne stuck busy state", () => {
    renderOverlay({ call: groupCall() });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    const declineButton = screen.getByRole("button", { name: declineLabel() });

    fireEvent.click(joinButton);
    fireEvent.click(declineButton);

    expect(joinButton.hasAttribute("disabled")).toBe(false);
    expect(declineButton.hasAttribute("disabled")).toBe(false);
  });

  it("verhindert Doppelklicks während eines laufenden Join-Callbacks", async () => {
    let resolveJoin: (() => void) | undefined;
    const onJoin = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveJoin = resolve;
        }),
    );

    renderOverlay({ call: groupCall(), onJoin, onDecline: vi.fn() });

    const joinButton = screen.getByRole("button", { name: joinLabel() });
    fireEvent.click(joinButton);
    fireEvent.click(joinButton);

    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(joinButton.hasAttribute("disabled")).toBe(true);

    resolveJoin?.();
    await waitFor(() => {
      expect(joinButton.hasAttribute("disabled")).toBe(false);
    });
  });

  it("bleibt ein Dialog ohne implizites Schließen per Escape oder Backdrop", () => {
    const onDecline = vi.fn();

    renderOverlay({ call: groupCall(), onJoin: vi.fn(), onDecline });

    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });

    const backdrop = document.querySelector('[data-slot="dialog-overlay"]');
    if (backdrop) {
      fireEvent.click(backdrop);
    }

    expect(screen.getByTestId("incoming-call-overlay")).toBeTruthy();
    expect(onDecline).not.toHaveBeenCalled();
  });

  it("nutzt Fallback-Keys statt Rohschlüssel in der Oberfläche", () => {
    renderOverlay({
      call: groupCall(),
      onJoin: vi.fn(),
      onDecline: vi.fn(),
    });

    expect(screen.queryByText(INCOMING_CALL_I18N.join)).toBeNull();
    expect(screen.getByRole("button", { name: joinLabel() })).toBeTruthy();
    expect(screen.getByRole("button", { name: declineLabel() })).toBeTruthy();
  });
});
