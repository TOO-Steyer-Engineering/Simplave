/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { InternalAnnouncementComposeForm } from "../InternalAnnouncementComposeForm";

const sendInternalAnnouncement = vi.fn();

vi.mock("@/app/(main)/dashboard/notifications/actions", () => ({
  sendInternalAnnouncement: (...args: unknown[]) => sendInternalAnnouncement(...args),
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn() },
}));

const members = [
  { userId: "u-anna", displayName: "Anna Becker" },
  { userId: "u-ben", displayName: "Ben Koch" },
];

function renderForm(onCancel?: () => void) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <InternalAnnouncementComposeForm members={members} onCancel={onCancel} />
    </I18nProvider>,
  );
}

describe("InternalAnnouncementComposeForm", () => {
  beforeEach(() => {
    sendInternalAnnouncement.mockReset().mockResolvedValue({ ok: true, sentCount: 1 });
  });

  it("sendet an ausgewählte Kollegen", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText(de.dashboard.notifications.compose.titleLabel), {
      target: { value: "Neuer Kollege" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Anna Becker" }));
    fireEvent.click(screen.getByRole("button", { name: de.dashboard.notifications.compose.submit }));

    await waitFor(() => expect(sendInternalAnnouncement).toHaveBeenCalledTimes(1));
    expect(sendInternalAnnouncement).toHaveBeenCalledWith({
      title: "Neuer Kollege",
      body: "",
      link: "",
      scope: "selected",
      selectedUserIds: ["u-anna"],
    });
  });

  it("sendet an alle im Mandanten ohne Einzelauswahl", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText(de.dashboard.notifications.compose.titleLabel), {
      target: { value: "Betriebsausflug" },
    });
    fireEvent.click(screen.getByRole("switch", { name: de.dashboard.notifications.compose.allColleagues }));
    fireEvent.click(screen.getByRole("button", { name: de.dashboard.notifications.compose.submit }));

    await waitFor(() => expect(sendInternalAnnouncement).toHaveBeenCalledTimes(1));
    expect(sendInternalAnnouncement).toHaveBeenCalledWith({
      title: "Betriebsausflug",
      body: "",
      link: "",
      scope: "tenant",
      selectedUserIds: [],
    });
  });

  it("zeichnet Titel- und Link-Felder mit sichtbarer Shell-Kante", () => {
    renderForm();
    const title = document.getElementById("internal-announcement-title");
    const link = document.getElementById("internal-announcement-link");
    expect(title?.className).toContain("!border-[color:var(--shell-border-strong)]");
    expect(link?.className).toContain("!border-[color:var(--shell-border-strong)]");
  });

  it("zeigt Abbrechen im Dialog-Footer", () => {
    const onCancel = vi.fn();
    renderForm(onCancel);
    fireEvent.click(screen.getByRole("button", { name: de.common.cancel }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("erlaubt im Formular nur senkrechten Scroll", () => {
    renderForm();
    const vertical = [...document.querySelectorAll("*")].filter((el) => {
      const className = typeof el.className === "string" ? el.className : "";
      return className.includes("overflow-y-auto");
    });
    expect(vertical.length).toBeGreaterThan(0);
    for (const el of vertical) {
      const className = typeof el.className === "string" ? el.className : "";
      expect(className).toContain("overflow-x-hidden");
      expect(className).not.toMatch(/(?:^|\s)overflow-x-auto(?:\s|$)/);
    }
  });
});
