/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { CompactPagesMenu } from "@/components/nav/CompactPagesMenu";
import type { NavSiblingGroup } from "@/lib/nav/collect-nav-siblings";

const group: NavSiblingGroup = {
  parentHref: "/dashboard/mail",
  currentHref: "/dashboard/mail/inbox",
  siblings: [
    { href: "/dashboard/mail/inbox", label: "Posteingang" },
    { href: "/dashboard/mail/sent", label: "Gesendet" },
    { href: "/dashboard/mail/drafts", label: "Entwürfe" },
  ],
};

function renderMenu(embedded?: boolean) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <CompactPagesMenu group={group} embedded={embedded} />
    </I18nProvider>,
  );
}

describe("CompactPagesMenu", () => {
  it("zeigt alle Geschwister nebeneinander statt eines Aufklappmenüs", () => {
    renderMenu();

    expect(screen.getByRole("link", { name: "Posteingang" }).getAttribute("href")).toBe(
      "/dashboard/mail/inbox",
    );
    expect(screen.getByRole("link", { name: "Gesendet" }).getAttribute("href")).toBe(
      "/dashboard/mail/sent",
    );
    expect(screen.getByRole("link", { name: "Entwürfe" }).getAttribute("href")).toBe(
      "/dashboard/mail/drafts",
    );
    expect(screen.getByRole("link", { name: "Posteingang" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/Seiten ·/)).toBeNull();
  });

  it("setzt bei eingebetteter Leiste einen Trennstrich hinter die Seiten", () => {
    const { container } = renderMenu(true);

    const separator = container.querySelector("[data-slot=pages-separator]");
    expect(separator).toBeTruthy();
    expect(separator?.getAttribute("aria-hidden")).toBe("true");
    const inbox = screen.getByRole("link", { name: "Posteingang" });
    expect(inbox.compareDocumentPosition(separator!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("hat alleinstehend keinen Trennstrich", () => {
    const { container } = renderMenu();
    expect(container.querySelector("[data-slot=pages-separator]")).toBeNull();
  });
});
