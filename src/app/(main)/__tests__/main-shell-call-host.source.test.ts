import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const mainShell = readFileSync(join(root, "src/app/(main)/MainShell.tsx"), "utf8");
const host = readFileSync(
  join(root, "src/components/chat/InternalChatCallHost.tsx"),
  "utf8",
);

describe("MainShell global call host wiring", () => {
  it("hält MainShell dünn und rendert den extrahierten Host mit userId", () => {
    expect(mainShell).toContain(
      'import { InternalChatCallHost } from "@/components/chat/InternalChatCallHost"',
    );
    expect(mainShell).toContain("<InternalChatCallHost userId={aiUserId}");
    expect(mainShell).not.toContain("function InternalChatCallHost(");
    expect(mainShell).not.toContain("useLivekitAudio");
    expect(mainShell).not.toContain("ActiveCallBar");
  });

  it("verdrahtet Provider, Stage, Controls, Join, Leave und Heartbeat im Host", () => {
    expect(host).toContain("ChatCallProvider");
    expect(host).toContain("CallStage");
    expect(host).toContain("CallControlsBar");
    expect(host).toContain("joinChatCallAction");
    expect(host).toContain("leaveChatCallAction");
    expect(host).toContain("heartbeatChatCallAction");
    expect(host).toContain("CHAT_CALL_HEARTBEAT_MS");
    expect(host).toContain("beaconLeaveChatCall");
    expect(host).toContain("StartAudio");
    expect(host).not.toContain("useLivekitAudio");
  });
});
