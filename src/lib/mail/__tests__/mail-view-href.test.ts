import { describe, expect, it } from "vitest";

import { buildMailViewHref, parseMailViewSearch } from "../mail-view-href";

describe("mail-view-href", () => {
  it("schreibt Ungelesen-Filter und Mail in die URL", () => {
    expect(
      buildMailViewHref({
        folderId: "fold-1",
        messageId: "msg-1",
        search: "",
        filter: { unread: true },
      }),
    ).toBe("/dashboard/mail?folder=fold-1&message=msg-1&unread=1");
  });

  it("liest denselben Stand wieder aus", () => {
    const parsed = parseMailViewSearch({
      folder: "fold-1",
      message: "msg-1",
      unread: "1",
      tag: "Nachverfolgung",
    });
    expect(parsed.folderId).toBe("fold-1");
    expect(parsed.messageId).toBe("msg-1");
    expect(parsed.filter.unread).toBe(true);
    expect(parsed.filter.tag).toBe("Nachverfolgung");
    expect(buildMailViewHref(parsed)).toContain("tag=Nachverfolgung");
  });

  it("laesst die Basis-URL leer, wenn nichts gesetzt ist", () => {
    expect(
      buildMailViewHref({
        folderId: null,
        messageId: null,
        search: "  ",
        filter: {},
      }),
    ).toBe("/dashboard/mail");
  });
});
