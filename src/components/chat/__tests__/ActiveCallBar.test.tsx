/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import type { ChatLivekitUiState } from "@/lib/chat/livekit-connection-state";
import { ActiveCallBar } from "../ActiveCallBar";

function sampleCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return {
    callId: "call-1",
    roomId: "room-1",
    callerId: "user-caller",
    calleeId: "user-callee",
    livekitRoom: "lk-room-1",
    status: "active",
    startedAt: "2026-09-09T10:01:00.000Z",
    endedAt: null,
    endedReason: null,
    createdAt: "2026-09-09T10:00:00.000Z",
    callerName: "Jonas Weber",
    calleeName: "Max Mustermann",
    ...overrides,
  };
}

function renderBar(props: {
  call: ChatCall;
  onHangup: (callId: string) => void;
  setMuted: (muted: boolean) => void;
  connectionState?: ChatLivekitUiState;
  playbackBlocked?: boolean;
  resumeAudio?: () => Promise<boolean | void>;
}) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <ActiveCallBar
        {...props}
        connectionState={props.connectionState ?? "connected"}
        playbackBlocked={props.playbackBlocked ?? false}
        resumeAudio={props.resumeAudio ?? vi.fn()}
      />
    </I18nProvider>,
  );
}

describe("ActiveCallBar", () => {
  it("zeigt Stumm und Auflegen bei aktivem Anruf", () => {
    const onHangup = vi.fn();
    const setMuted = vi.fn();

    renderBar({ call: sampleCall(), onHangup, setMuted });

    expect(screen.getByTestId("active-call-bar")).toBeTruthy();
    expect(screen.getByRole("button", { name: de.dashboard.internalChat.call.mute })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.dashboard.internalChat.call.hangup })).toBeTruthy();
  });

  it("ruft onHangup mit callId beim Klick auf Auflegen auf", () => {
    const onHangup = vi.fn();
    const setMuted = vi.fn();

    renderBar({ call: sampleCall(), onHangup, setMuted });

    fireEvent.click(screen.getByRole("button", { name: de.dashboard.internalChat.call.hangup }));

    expect(onHangup).toHaveBeenCalledWith("call-1");
  });

  it("schaltet Stumm lokal um und ruft setMuted auf", () => {
    const onHangup = vi.fn();
    const setMuted = vi.fn();

    renderBar({ call: sampleCall(), onHangup, setMuted });

    const muteButton = screen.getByRole("button", { name: de.dashboard.internalChat.call.mute });
    fireEvent.click(muteButton);

    expect(screen.getByRole("button", { name: de.dashboard.internalChat.call.unmute })).toBeTruthy();
    expect(setMuted).toHaveBeenCalledWith(true);
    expect(onHangup).not.toHaveBeenCalled();
  });

  it.each([
    ["connecting", de.dashboard.internalChat.call.connection.connecting],
    ["connected", de.dashboard.internalChat.call.connection.connected],
    ["reconnecting", de.dashboard.internalChat.call.connection.reconnecting],
    ["failed", de.dashboard.internalChat.call.connection.failed],
  ] as const)("zeigt den übersetzten Status %s in einer Live-Region", (state, label) => {
    renderBar({
      call: sampleCall(),
      connectionState: state,
      onHangup: vi.fn(),
      setMuted: vi.fn(),
    });

    const status = screen.getByText(label);
    expect(status.getAttribute("aria-live")).toBe("polite");
  });

  it("ist im MainShell durch den globalen Provider-Host ersetzt", () => {
    const mainShell = readFileSync(
      join(process.cwd(), "src/app/(main)/MainShell.tsx"),
      "utf8",
    );
    const callHost = readFileSync(
      join(process.cwd(), "src/components/chat/InternalChatCallHost.tsx"),
      "utf8",
    );

    expect(mainShell).toContain("InternalChatCallHost");
    expect(mainShell).not.toContain("<ActiveCallBar");
    expect(callHost).toContain("<StartAudio");
  });

  it("zeigt bei blockiertem Autoplay einen direkt klickbaren Audio-Start", async () => {
    const resumeAudio = vi.fn().mockResolvedValue(true);
    renderBar({
      call: sampleCall(),
      onHangup: vi.fn(),
      setMuted: vi.fn(),
      playbackBlocked: true,
      resumeAudio,
    });

    const button = screen.getByRole("button", {
      name: de.dashboard.internalChat.call.startAudio,
    });
    fireEvent.click(button);

    expect(resumeAudio).toHaveBeenCalledTimes(1);
  });
});
