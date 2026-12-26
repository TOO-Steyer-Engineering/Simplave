import { describe, expect, it } from "vitest";
import type { InfiniteData } from "@tanstack/react-query";

import type { MailMessagesPage } from "../mail-api.client";
import { findMailListItem, omitMessageFromMailPages } from "../optimistic-list";

function pages(
  ...ids: string[][]
): InfiniteData<MailMessagesPage> {
  return {
    pageParams: ids.map((_, index) => index * 2),
    pages: ids.map((pageIds) => ({
      messages: pageIds.map((id) => ({ id }) as MailMessagesPage["messages"][number]),
    })),
  };
}

describe("omitMessageFromMailPages", () => {
  it("entfernt die Mail aus allen Seiten sofort", () => {
    const data = pages(["a", "b"], ["c", "d"]);
    const next = omitMessageFromMailPages(data, "c");
    expect(next?.pages.map((page) => page.messages.map((row) => row.id))).toEqual([
      ["a", "b"],
      ["d"],
    ]);
    expect(data.pages[1]?.messages.map((row) => row.id)).toEqual(["c", "d"]);
  });

  it("laesst undefined unveraendert", () => {
    expect(omitMessageFromMailPages(undefined, "a")).toBeUndefined();
  });
});

describe("findMailListItem", () => {
  it("findet die Mail ueber Seiten hinweg", () => {
    const data = pages(["a"], ["b"]);
    expect(findMailListItem(data, "b")?.id).toBe("b");
    expect(findMailListItem(data, "z")).toBeUndefined();
  });
});
