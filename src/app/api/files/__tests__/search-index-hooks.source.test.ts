import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("files search index hooks", () => {
  it("entry, upload und Mail-Copy rufen den Datei-Index", () => {
    const entry = readFileSync(resolve(process.cwd(), "src/app/api/files/entry/route.ts"), "utf8");
    const upload = readFileSync(
      resolve(process.cwd(), "src/app/api/files/upload/[sessionId]/route.ts"),
      "utf8",
    );
    const mail = readFileSync(
      resolve(process.cwd(), "src/lib/mail/copy-mail-attachments-to-project.server.ts"),
      "utf8",
    );
    expect(entry).toMatch(/syncProjectFileSearchIndex|syncSpacePathAfterWrite/);
    expect(upload).toMatch(/syncSpacePathAfterWrite/);
    expect(mail).toMatch(/syncSpacePathAfterWrite/);
  });
});
