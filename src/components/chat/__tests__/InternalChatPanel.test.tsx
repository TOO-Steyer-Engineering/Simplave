/** @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { ChatCallSession } from "@/components/chat/ChatCallProvider";
import {
  InternalChatBridgeProvider,
  useInternalChatBridge,
} from "@/lib/chat/internal-chat-bridge-context";
import { openChatEvent } from "@/lib/chat/open-chat-event";
import { appToast } from "@/lib/ui/app-toast";
import { InternalChatPanel } from "../InternalChatPanel";

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

let bridgeState: {
  callSession: ChatCallSession | null;
} = { callSession: null };
let setBridgeCallSession:
  | ((session: ChatCallSession | null) => void)
  | null = null;

function BridgeProbe() {
  const { callSession, setCallSession } = useInternalChatBridge();
  bridgeState = { callSession };
  setBridgeCallSession = setCallSession;
  return null;
}

const dialogMock = vi.hoisted(() => ({ useReal: false }));

vi.mock("../CallStartDialog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../CallStartDialog")>();
  type Props = {
    open: boolean;
    roomName: string;
    memberCount: number;
    initialMode: "audio" | "video";
    pending?: boolean;
    onOpenChange(open: boolean): void;
    onStart(selection: {
      mediaMode: "audio" | "video";
      microphoneDeviceId: string | null;
      cameraDeviceId: string | null;
    }): void;
  };

  function CallStartDialog(props: Props) {
    if (dialogMock.useReal) {
      const ActualCallStartDialog = actual.CallStartDialog;
      return <ActualCallStartDialog {...props} />;
    }
    return props.open ? (
      <div
        data-testid="call-start-dialog"
        data-room-name={props.roomName}
        data-member-count={String(props.memberCount)}
        data-initial-mode={props.initialMode}
        aria-busy={props.pending ? "true" : "false"}
      >
        <button
          type="button"
          data-testid="mock-call-start-submit"
          disabled={props.pending}
          onClick={() =>
            props.onStart({
              mediaMode: props.initialMode,
              microphoneDeviceId: "mic-1",
              cameraDeviceId: props.initialMode === "video" ? "cam-1" : null,
            })
          }
        >
          start
        </button>
        <button
          type="button"
          data-testid="mock-call-start-close"
          onClick={() => props.onOpenChange(false)}
        >
          close
        </button>
      </div>
    ) : null;
  }

  return { ...actual, CallStartDialog };
});

const layoutMock = vi.hoisted(() => ({ value: "desktop" }));

const listChatRoomsAction = vi.fn();
const listChatMessagesAction = vi.fn();
const listChatMembersAction = vi.fn();
const listChatCandidatesAction = vi.fn();
const addChatMemberAction = vi.fn();
const removeChatMemberAction = vi.fn();
const leaveChatRoomAction = vi.fn();
const chatUnreadCountAction = vi.fn();
const incomingChatCallsAction = vi.fn();
const markChatReadAction = vi.fn();
const ensureDmAction = vi.fn();
const startChatCallAction = vi.fn();
const endChatCallForAllAction = vi.fn();
const toggleChatReactionAction = vi.fn();

const defaultHealthResponse = {
  configured: true,
  signalingReachable: true,
};

function mockCallsHealthFetch(snapshot = defaultHealthResponse) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/chat/calls/health")) {
        return {
          ok: true,
          json: async () => snapshot,
        } as Response;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }),
  );
}

vi.mock("@/app/(main)/dashboard/chat/actions", () => ({
  listChatRoomsAction: (...args: unknown[]) => listChatRoomsAction(...args),
  listChatMessagesAction: (...args: unknown[]) => listChatMessagesAction(...args),
  listChatMembersAction: (...args: unknown[]) => listChatMembersAction(...args),
  listChatCandidatesAction: (...args: unknown[]) => listChatCandidatesAction(...args),
  addChatMemberAction: (...args: unknown[]) => addChatMemberAction(...args),
  removeChatMemberAction: (...args: unknown[]) => removeChatMemberAction(...args),
  leaveChatRoomAction: (...args: unknown[]) => leaveChatRoomAction(...args),
  sendChatMessageAction: vi.fn(),
  markChatReadAction: (...args: unknown[]) => markChatReadAction(...args),
  ensureDmAction: (...args: unknown[]) => ensureDmAction(...args),
  createGroupAction: vi.fn(),
  startChatCallAction: (...args: unknown[]) => startChatCallAction(...args),
  endChatCallForAllAction: (...args: unknown[]) => endChatCallForAllAction(...args),
  toggleChatReactionAction: (...args: unknown[]) => toggleChatReactionAction(...args),
}));

vi.mock("@/lib/chat/chat-poll-client", () => ({
  fetchChatUnreadCount: (...args: unknown[]) => chatUnreadCountAction(...args),
  fetchIncomingChatCalls: (...args: unknown[]) => incomingChatCallsAction(...args),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useSimplaveLayout: () => layoutMock.value,
}));

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

function renderPanel() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <InternalChatBridgeProvider enabled>
        <BridgeProbe />
        <InternalChatPanel userId="user-1" />
      </InternalChatBridgeProvider>
    </I18nProvider>,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return { promise, resolve, reject };
}

function callFixture(callId: string, roomId: string) {
  return {
    callId,
    roomId,
    callerId: "user-1",
    calleeId: "user-2",
    livekitRoom: `lk-${callId}`,
    status: "ringing" as const,
    startedAt: null,
    endedAt: null,
    endedReason: null,
    createdAt: new Date().toISOString(),
    callerName: "Ich",
    calleeName: "Jonas Weber",
  };
}

function sessionFixture(callId: string, roomId: string): ChatCallSession {
  return {
    call: { ...callFixture(callId, roomId), status: "active" },
    url: "wss://livekit.example",
    token: `${callId}-token`,
    devices: { microphoneDeviceId: null, cameraDeviceId: null },
  };
}

describe("InternalChatPanel", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.useRealTimers();
    mockCallsHealthFetch();
    listChatRoomsAction.mockReset();
    listChatMessagesAction.mockReset();
    listChatMembersAction.mockReset();
    listChatCandidatesAction.mockReset();
    addChatMemberAction.mockReset();
    removeChatMemberAction.mockReset();
    leaveChatRoomAction.mockReset();
    chatUnreadCountAction.mockReset();
    incomingChatCallsAction.mockReset();
    markChatReadAction.mockReset();
    ensureDmAction.mockReset();
    startChatCallAction.mockReset();
    endChatCallForAllAction.mockReset();
    toggleChatReactionAction.mockReset();
    bridgeState = { callSession: null };
    setBridgeCallSession = null;
    layoutMock.value = "desktop";
    dialogMock.useReal = false;
    vi.mocked(appToast.error).mockReset();
    chatUnreadCountAction.mockResolvedValue({ ok: true, count: 0 });
    incomingChatCallsAction.mockResolvedValue({ ok: true, calls: [] });
    markChatReadAction.mockResolvedValue({ ok: true });
    ensureDmAction.mockResolvedValue({ ok: true, id: "dm-new" });
    listChatRoomsAction.mockResolvedValue({ ok: true, rooms: [] });
    listChatMessagesAction.mockResolvedValue({ ok: true, messages: [] });
    listChatMembersAction.mockResolvedValue({ ok: true, members: [] });
    listChatCandidatesAction.mockResolvedValue({ ok: true, candidates: [] });
    addChatMemberAction.mockResolvedValue({ ok: true, id: "room-1" });
    removeChatMemberAction.mockResolvedValue({ ok: true, id: "room-1" });
    endChatCallForAllAction.mockResolvedValue({ ok: true, id: "call-ended" });
    toggleChatReactionAction.mockResolvedValue({ ok: true });
  });

  it("rendert den Titel wenn das Panel offen ist", async () => {
    renderPanel();
    window.dispatchEvent(openChatEvent("room-1"));

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: de.dashboard.internalChat.title })).toBeTruthy();
    });
    expect(screen.getByText(de.dashboard.internalChat.title)).toBeTruthy();
  });

  it("lädt Räume nach openChatEvent", async () => {
    renderPanel();
    window.dispatchEvent(openChatEvent("room-1"));

    await waitFor(() => {
      expect(listChatRoomsAction).toHaveBeenCalled();
    });
  });

  it("lädt Nachrichten für roomId nach openChatEvent", async () => {
    renderPanel();
    window.dispatchEvent(openChatEvent("room-1"));

    await waitFor(() => {
      expect(listChatMessagesAction).toHaveBeenCalledWith("room-1");
    });
  });

  it("Desktop-Panel ist floating Atlas-Karte statt Sheet", async () => {
    renderPanel();
    window.dispatchEvent(openChatEvent("room-1"));

    const panel = await screen.findByTestId("internal-chat-panel");
    expect(panel.className).toMatch(/rounded-3xl/);
    expect(panel.className).toMatch(/fixed/);
    expect(panel.getAttribute("data-fit")).toBeNull();
    expect(panel.getAttribute("data-side")).toBeNull();
  });

  it("zeigt den Gesprächspartner in Header und Raumliste ohne Thread-Titelzeile", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    await waitFor(() => {
      expect(screen.getAllByText("Jonas Weber").length).toBeGreaterThan(0);
    });
    expect(screen.queryByTestId("internal-chat-thread-title")).toBeNull();
    const roomButton = screen.getByRole("button", { name: /Jonas Weber/ });
    expect(roomButton).toBeTruthy();
    expect(roomButton.querySelector('[data-slot="avatar"]')).toBeTruthy();
  });

  it("nimmt den Mitgliedsnamen wenn peerName fehlt", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockResolvedValue({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "user-2", displayName: "Jonas Weber" },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Jonas Weber/ })).toBeTruthy();
    });
  });

  it("nutzt ScrollArea für die Raumliste und Message-Bubbles im Thread", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMessagesAction.mockResolvedValue({
      ok: true,
      messages: [
        {
          id: "msg-1",
          authorId: "user-2",
          authorName: "Jonas Weber",
          body: "hi",
          createdAt: new Date().toISOString(),
          seen: true,
          kind: "text",
          reactions: [{ emoji: "👍", count: 1, mine: false }],
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    await waitFor(() => {
      expect(screen.getByTestId("internal-chat-room-list")).toBeTruthy();
    });
    const thread = await screen.findByTestId("internal-chat-thread");
    expect(thread.querySelector('[data-slot="bubble"]')).toBeTruthy();
    const reaction = screen.getByTestId("internal-chat-reaction-msg-1-👍");
    expect(reaction).toBeTruthy();
    expect(reaction.className).toContain("border-transparent");
    expect(reaction.className).not.toMatch(/border-\[var\(--color-divider/);
    const bubble = thread.querySelector('[data-slot="bubble"]');
    const content = thread.querySelector('[data-slot="bubble-content"]');
    const cluster = thread.querySelector('[data-slot="bubble-reactions"]');
    const trigger = screen.getByTestId("internal-chat-react-trigger-msg-1");
    expect(cluster?.getAttribute("data-corner")).toBe("content-end");
    expect(cluster?.className).toContain("rounded-full");
    expect(cluster?.className).toContain("w-max");
    expect(cluster?.className).toContain("translate-y-1/2");
    expect(content?.contains(cluster)).toBe(false);
    expect(content?.contains(trigger)).toBe(false);
    expect(bubble?.contains(cluster)).toBe(true);
    expect(bubble?.contains(trigger)).toBe(true);
    expect(trigger.className).toContain("right-full");
    expect(trigger.className).toContain("left-full");
    expect(screen.queryByTestId("internal-chat-reaction-picker-msg-1")).toBeNull();
  });

  it("zeigt Reaktionszähler in Gruppenchats auch bei einer Reaktion", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "group-1",
          kind: "group",
          title: "Team",
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMessagesAction.mockResolvedValue({
      ok: true,
      messages: [
        {
          id: "msg-g1",
          authorId: "user-2",
          authorName: "Jonas Weber",
          body: "hi",
          createdAt: new Date().toISOString(),
          seen: true,
          kind: "text",
          reactions: [{ emoji: "👍", count: 1, mine: false }],
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("group-1"));

    const reaction = await screen.findByTestId("internal-chat-reaction-msg-g1-👍");
    expect(reaction.textContent).toContain("1");
  });

  it.each([
    ["dm", "dm-1", "Jonas Weber"],
    ["group", "group-1", "Team Alpha"],
  ] as const)(
    "legt Audio- und Video-Entry-Points in %s-Räumen in die Composer-Zeile",
    async (kind, roomId, label) => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId,
          kind,
          title: kind === "group" ? label : null,
          peerName: kind === "dm" ? label : null,
          peerUserId: kind === "dm" ? "user-2" : null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent(roomId));

    const form = await screen.findByTestId("internal-chat-composer");
    const audio = await screen.findByTestId("internal-chat-call-audio");
    const video = await screen.findByTestId("internal-chat-call-video");
    expect(form.contains(audio)).toBe(true);
    expect(form.contains(video)).toBe(true);
    expect(screen.queryByTestId("internal-chat-call")).toBeNull();
  });

  it("hält das Eingabefeld schmal genug für den Senden-Button in der Form", async () => {
    renderPanel();
    window.dispatchEvent(openChatEvent("room-1"));
    const form = await screen.findByTestId("internal-chat-composer");
    const send = screen.getByTestId("internal-chat-send");
    expect(form.contains(send)).toBe(true);
    const field = screen.getByTestId("internal-chat-composer-field");
    expect(form.contains(field)).toBe(true);
    expect(field.className).toMatch(/flex-1/);
    expect(field.className).toMatch(/min-w-0/);
  });

  it("lädt die Raumliste beim Nachrichten-Poll nicht erneut", async () => {
    vi.useFakeTimers({ toFake: ["setInterval"] });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    await waitFor(() => {
      expect(listChatMessagesAction).toHaveBeenCalledWith("dm-1");
    });
    await waitFor(() => {
      expect(listChatRoomsAction.mock.calls.length).toBeGreaterThanOrEqual(1);
    });
    const roomsAfterOpen = listChatRoomsAction.mock.calls.length;

    await vi.advanceTimersByTimeAsync(5000);
    expect(listChatRoomsAction.mock.calls.length).toBe(roomsAfterOpen);
    expect(listChatMessagesAction.mock.calls.length).toBeGreaterThan(1);
  });

  it("lädt Mitglieder und ruft add/remove für Gruppen auf", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "group-1",
          kind: "group",
          title: "Team Alpha",
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockResolvedValue({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "user-2", displayName: "Kollege" },
      ],
    });
    listChatCandidatesAction.mockResolvedValue({
      ok: true,
      candidates: [{ userId: "user-3", displayName: "Neu" }],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("group-1"));

    await waitFor(() => {
      expect(listChatMembersAction).toHaveBeenCalledWith("group-1");
      expect(screen.getByTestId("internal-chat-group-members")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: de.dashboard.internalChat.addMember }));
    await waitFor(() => {
      expect(listChatCandidatesAction).toHaveBeenCalledWith("group-1");
    });

    fireEvent.click(screen.getByRole("button", { name: "Neu" }));
    await waitFor(() => {
      expect(addChatMemberAction).toHaveBeenCalledWith("group-1", "user-3");
    });

    fireEvent.click(screen.getByLabelText(de.dashboard.internalChat.removeMember));
    await waitFor(() => {
      expect(removeChatMemberAction).toHaveBeenCalledWith("group-1", "user-2");
    });
  });

  it.each([
    ["audio", "internal-chat-call-audio"],
    ["video", "internal-chat-call-video"],
  ] as const)(
    "öffnet den Startdialog im %s-Modus mit Raum und geladener Mitgliederzahl",
    async (mode, testId) => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "group-1",
          kind: "group",
          title: "Team Alpha",
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockResolvedValue({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "user-2", displayName: "Kollege" },
        { userId: "user-3", displayName: "Kollegin" },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("group-1"));

    await waitFor(() => {
      expect(screen.getByTestId("internal-chat-group-members")).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId(testId));

    const dialog = await screen.findByTestId("call-start-dialog");
    expect(dialog.getAttribute("data-initial-mode")).toBe(mode);
    expect(dialog.getAttribute("data-room-name")).toBe("Team Alpha");
    expect(dialog.getAttribute("data-member-count")).toBe("3");
  });

  it("übergibt Modus und Geräte exakt und setzt die kanonische Session", async () => {
    const mockCall = {
      callId: "call-1",
      roomId: "dm-1",
      callerId: "user-1",
      calleeId: "user-2",
      livekitRoom: "lk-room-1",
      status: "ringing" as const,
      startedAt: null,
      endedAt: null,
      endedReason: null,
      createdAt: new Date().toISOString(),
      callerName: "Ich",
      calleeName: "Jonas Weber",
    };
    startChatCallAction.mockResolvedValue({
      ok: true,
      call: mockCall,
      token: "tok-1",
      livekitUrl: "wss://livekit.example",
    });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    const callButton = await screen.findByTestId("internal-chat-call-video");
    await waitFor(() => {
      expect((callButton as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(callButton);
    fireEvent.click(await screen.findByTestId("mock-call-start-submit"));

    await waitFor(() => {
      expect(startChatCallAction).toHaveBeenCalledWith("dm-1", "video");
      expect(bridgeState.callSession).toEqual({
        call: mockCall,
        url: "wss://livekit.example",
        token: "tok-1",
        devices: {
          microphoneDeviceId: "mic-1",
          cameraDeviceId: "cam-1",
        },
      });
    });
    expect(screen.queryByTestId("call-start-dialog")).toBeNull();
    expect(appToast.error).not.toHaveBeenCalled();
  });

  it("sperrt beide Entry-Points bis LiveKit gesund ist", async () => {
    mockCallsHealthFetch({ configured: true, signalingReachable: false });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    const audioButton = await screen.findByTestId("internal-chat-call-audio");
    const videoButton = await screen.findByTestId("internal-chat-call-video");
    await waitFor(() => {
      expect((audioButton as HTMLButtonElement).disabled).toBe(true);
      expect((videoButton as HTMLButtonElement).disabled).toBe(true);
    });
    expect(audioButton.getAttribute("title")).toBe(
      de.dashboard.internalChat.call.failures.livekitUnreachable,
    );
    expect(videoButton.getAttribute("title")).toBe(
      de.dashboard.internalChat.call.failures.livekitUnreachable,
    );
  });

  it("lässt Textchat zu wenn Anrufe gesperrt sind", async () => {
    mockCallsHealthFetch({ configured: false, signalingReachable: false });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    const composer = await screen.findByTestId("internal-chat-composer");
    const field = await screen.findByTestId("internal-chat-composer-field");
    expect((field as HTMLInputElement).disabled).not.toBe(true);
    expect(composer.querySelector('[data-testid="internal-chat-call-audio"]')).toBeTruthy();
    expect(composer.querySelector('[data-testid="internal-chat-call-video"]')).toBeTruthy();
  });

  it("ruft bei unhealthy auch bei UI-Bypass keine Start-Action auf", async () => {
    mockCallsHealthFetch({ configured: true, signalingReachable: false });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    const callButton = await screen.findByTestId("internal-chat-call-audio");
    await waitFor(() => {
      expect((callButton as HTMLButtonElement).disabled).toBe(true);
    });
    (callButton as HTMLButtonElement).disabled = false;
    fireEvent.click(callButton);

    await waitFor(() => {
      expect(startChatCallAction).not.toHaveBeenCalled();
    });
  });

  it("sperrt beide Entry-Points bei bestehender Call-Session", async () => {
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));
    await screen.findByTestId("internal-chat-call-audio");

    act(() => {
      setBridgeCallSession?.({
        call: {
          callId: "active-call",
          roomId: "other-room",
          callerId: "user-1",
          calleeId: "user-2",
          livekitRoom: "lk-active",
          status: "active",
          startedAt: new Date().toISOString(),
          endedAt: null,
          endedReason: null,
          createdAt: new Date().toISOString(),
          callerName: "Ich",
          calleeName: "Jonas",
        },
        url: "wss://livekit.example",
        token: "active-token",
        devices: { microphoneDeviceId: null, cameraDeviceId: null },
      });
    });

    expect((screen.getByTestId("internal-chat-call-audio") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("internal-chat-call-video") as HTMLButtonElement).disabled).toBe(true);
  });

  it("behält den Dialog bei Action-Fehler offen und setzt keine Session", async () => {
    startChatCallAction.mockResolvedValue({ ok: false, error: "call_full" });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));
    fireEvent.click(await screen.findByTestId("internal-chat-call-audio"));
    fireEvent.click(await screen.findByTestId("mock-call-start-submit"));

    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalled();
    });
    expect(bridgeState.callSession).toBeNull();
    expect(screen.getByTestId("call-start-dialog")).toBeTruthy();
  });

  it("fängt Action-Rejections und verhindert parallele Starts", async () => {
    let rejectStart: ((error: Error) => void) | undefined;
    startChatCallAction.mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectStart = reject;
        }),
    );
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));
    fireEvent.click(await screen.findByTestId("internal-chat-call-audio"));
    const submit = await screen.findByTestId("mock-call-start-submit");
    act(() => {
      submit.click();
      submit.click();
    });

    expect(startChatCallAction).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId("internal-chat-call-audio") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("internal-chat-call-video") as HTMLButtonElement).disabled).toBe(true);
    rejectStart?.(new Error("network"));
    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalled();
    });
    expect(bridgeState.callSession).toBeNull();
  });

  it("überschreibt keine parallel gesetzte Session und kompensiert den gestarteten Call", async () => {
    const pendingStart = deferred<{
      ok: true;
      call: ReturnType<typeof callFixture>;
      token: string;
      livekitUrl: string;
    }>();
    const startedCall = callFixture("started-call", "dm-1");
    const existingSession = sessionFixture("existing-call", "other-room");
    startChatCallAction.mockReturnValue(pendingStart.promise);
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockResolvedValue({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "user-2", displayName: "Jonas Weber" },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));
    const audio = await screen.findByTestId("internal-chat-call-audio");
    await waitFor(() => expect((audio as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(audio);
    fireEvent.click(await screen.findByTestId("mock-call-start-submit"));

    act(() => setBridgeCallSession?.(existingSession));
    pendingStart.resolve({
      ok: true,
      call: startedCall,
      token: "started-token",
      livekitUrl: "wss://livekit.example",
    });

    await waitFor(() => {
      expect(endChatCallForAllAction).toHaveBeenCalledWith("started-call");
      expect(appToast.error).toHaveBeenCalled();
    });
    expect(bridgeState.callSession).toEqual(existingSession);
  });

  it.each(["close", "room-change"] as const)(
    "kompensiert einen veralteten Start nach %s",
    async (staleKind) => {
      const pendingStart = deferred<{
        ok: true;
        call: ReturnType<typeof callFixture>;
        token: string;
        livekitUrl: string;
      }>();
      startChatCallAction.mockReturnValue(pendingStart.promise);
      listChatRoomsAction.mockResolvedValue({
        ok: true,
        rooms: [
          {
            roomId: "dm-1",
            kind: "dm",
            title: null,
            peerName: "Jonas",
            peerUserId: "user-2",
            lastMessageAt: null,
            lastAuthorId: null,
            lastReadAt: new Date().toISOString(),
            unread: false,
          },
          {
            roomId: "dm-2",
            kind: "dm",
            title: null,
            peerName: "Clara",
            peerUserId: "user-3",
            lastMessageAt: null,
            lastAuthorId: null,
            lastReadAt: new Date().toISOString(),
            unread: false,
          },
        ],
      });
      listChatMembersAction.mockResolvedValue({
        ok: true,
        members: [
          { userId: "user-1", displayName: "Ich" },
          { userId: "user-2", displayName: "Jonas" },
        ],
      });

      renderPanel();
      window.dispatchEvent(openChatEvent("dm-1"));
      const audio = await screen.findByTestId("internal-chat-call-audio");
      await waitFor(() => expect((audio as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(audio);
      fireEvent.click(await screen.findByTestId("mock-call-start-submit"));

      if (staleKind === "close") {
        fireEvent.click(screen.getByTestId("mock-call-start-close"));
      } else {
        window.dispatchEvent(openChatEvent("dm-2"));
        await waitFor(() => {
          expect(listChatMembersAction).toHaveBeenCalledWith("dm-2");
        });
      }

      pendingStart.resolve({
        ok: true,
        call: callFixture(`stale-${staleKind}`, "dm-1"),
        token: "stale-token",
        livekitUrl: "wss://livekit.example",
      });

      await waitFor(() => {
        expect(endChatCallForAllAction).toHaveBeenCalledWith(`stale-${staleKind}`);
      });
      expect(bridgeState.callSession).toBeNull();
    },
  );

  it("ignoriert verspätete Mitglieder alter Räume und sperrt Calls bis zum aktuellen Resultat", async () => {
    const oldMembers = deferred<{
      ok: true;
      members: Array<{ userId: string; displayName: string }>;
    }>();
    const newMembers = deferred<{
      ok: true;
      members: Array<{ userId: string; displayName: string }>;
    }>();
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "group-old",
          kind: "group",
          title: "Altes Team",
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
        {
          roomId: "group-new",
          kind: "group",
          title: "Neues Team",
          peerName: null,
          peerUserId: null,
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockImplementation((targetRoomId: string) =>
      targetRoomId === "group-old" ? oldMembers.promise : newMembers.promise,
    );

    renderPanel();
    window.dispatchEvent(openChatEvent("group-old"));
    await waitFor(() => {
      expect(listChatMembersAction).toHaveBeenCalledWith("group-old");
    });
    window.dispatchEvent(openChatEvent("group-new"));
    await waitFor(() => {
      expect(listChatMembersAction).toHaveBeenCalledWith("group-new");
    });

    const video = await screen.findByTestId("internal-chat-call-video");
    expect((video as HTMLButtonElement).disabled).toBe(true);

    oldMembers.resolve({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "old-1", displayName: "Alt 1" },
        { userId: "old-2", displayName: "Alt 2" },
        { userId: "old-3", displayName: "Alt 3" },
      ],
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect((video as HTMLButtonElement).disabled).toBe(true);

    newMembers.resolve({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "new-1", displayName: "Neu" },
      ],
    });
    await waitFor(() => expect((video as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(video);

    const dialog = await screen.findByTestId("call-start-dialog");
    expect(dialog.getAttribute("data-room-name")).toBe("Neues Team");
    expect(dialog.getAttribute("data-member-count")).toBe("2");
    expect(screen.queryByText("Alt 1")).toBeNull();
  });

  it("schließt den echten Video-Dialog nach Erfolg und stoppt alle Preview-Tracks", async () => {
    dialogMock.useReal = true;
    const audioTrack = {
      kind: "audio",
      stop: vi.fn(),
      getSettings: () => ({ deviceId: "mic-real" }),
    } as unknown as MediaStreamTrack;
    const videoTrack = {
      kind: "video",
      stop: vi.fn(),
      getSettings: () => ({ deviceId: "cam-real" }),
    } as unknown as MediaStreamTrack;
    const stream = {
      getTracks: () => [audioTrack, videoTrack],
      getAudioTracks: () => [audioTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    const devices = [
      {
        deviceId: "mic-real",
        kind: "audioinput",
        label: "Real Microphone",
        groupId: "g1",
      },
      {
        deviceId: "cam-real",
        kind: "videoinput",
        label: "Real Camera",
        groupId: "g2",
      },
    ] as MediaDeviceInfo[];
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(stream),
        enumerateDevices: vi.fn().mockResolvedValue(devices),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const startedCall = callFixture("real-call", "dm-1");
    startChatCallAction.mockResolvedValue({
      ok: true,
      call: startedCall,
      token: "real-token",
      livekitUrl: "wss://livekit.example",
    });
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });
    listChatMembersAction.mockResolvedValue({
      ok: true,
      members: [
        { userId: "user-1", displayName: "Ich" },
        { userId: "user-2", displayName: "Jonas Weber" },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));
    const videoButton = await screen.findByTestId("internal-chat-call-video");
    await waitFor(() => expect((videoButton as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(videoButton);

    await waitFor(() => {
      const preview = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(preview.srcObject).toBe(stream);
    });
    fireEvent.click(screen.getByTestId("call-start-submit"));

    await waitFor(() => {
      expect(screen.queryByTestId("call-start-dialog")).toBeNull();
      expect(audioTrack.stop).toHaveBeenCalled();
      expect(videoTrack.stop).toHaveBeenCalled();
    });
    expect(startChatCallAction).toHaveBeenCalledWith("dm-1", "video");
    expect(bridgeState.callSession).toEqual({
      call: startedCall,
      url: "wss://livekit.example",
      token: "real-token",
      devices: {
        microphoneDeviceId: "mic-real",
        cameraDeviceId: "cam-real",
      },
    });
  });

  it("behält die Call-Entry-Points im mobilen WIP-Composer", async () => {
    layoutMock.value = "mobile";
    listChatRoomsAction.mockResolvedValue({
      ok: true,
      rooms: [
        {
          roomId: "dm-1",
          kind: "dm",
          title: null,
          peerName: "Jonas Weber",
          peerUserId: "user-2",
          lastMessageAt: null,
          lastAuthorId: null,
          lastReadAt: new Date().toISOString(),
          unread: false,
        },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("dm-1"));

    const composer = await screen.findByTestId("internal-chat-composer");
    // Die Anruf-Knöpfe erscheinen erst nach dem Laden des Raums: warten statt sofort suchen.
    expect(composer.contains(await screen.findByTestId("internal-chat-call-audio"))).toBe(true);
    expect(composer.contains(await screen.findByTestId("internal-chat-call-video"))).toBe(true);
  });

  it("zeigt Personen als Zeilen in der linken Leiste statt im Modal", async () => {
    listChatCandidatesAction.mockResolvedValue({
      ok: true,
      candidates: [
        { userId: "u-2", displayName: "Max Mustermann" },
        { userId: "u-3", displayName: "Jonas Weber" },
      ],
    });

    renderPanel();
    window.dispatchEvent(openChatEvent("unused"));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: de.dashboard.internalChat.newDm })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: de.dashboard.internalChat.newDm }));

    await waitFor(() => {
      expect(screen.getByTestId("internal-chat-picker")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Max Mustermann" })).toBeTruthy();
    });
    expect(screen.queryByRole("dialog", { name: de.dashboard.internalChat.newDm })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Max Mustermann" }));
    await waitFor(() => {
      expect(ensureDmAction).toHaveBeenCalledWith("u-2");
    });
  });
});
