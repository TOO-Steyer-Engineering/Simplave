/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NotificationHistoryStack } from "@/components/notifications/NotificationHistoryStack";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

const isMobile = vi.hoisted(() => ({ current: false }));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile.current,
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

const baseProps = {
  open: true as const,
  onOpenChange: vi.fn(),
  active: [] as const,
  archived: [] as const,
  formatDateTime: (iso: string) => iso,
  onArchive: vi.fn(),
  onDelete: vi.fn(),
  onMarkAllRead: vi.fn(),
  onArchiveAllRead: vi.fn(),
  onSelectChat: vi.fn(),
  onSelectLink: vi.fn(),
};

describe("NotificationHistoryStack", () => {
  it("zeigt Empty und Region in der rechten Sidebar", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <NotificationHistoryStack {...baseProps} />
      </I18nProvider>,
    );
    expect(screen.getByRole("region", { name: de.dashboard.notifications.title })).toBeTruthy();
    expect(screen.getByText(de.dashboard.notifications.none)).toBeTruthy();
    expect(screen.queryByText(de.dashboard.notifications.filterCurrent)).toBeNull();
    expect(
      screen.queryByRole("button", { name: de.dashboard.notifications.compose.send }),
    ).toBeNull();
  });

  it("zeigt kurze Toolbar-Aktionen nebeneinander und X zum Archivieren", () => {
    const onArchive = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <NotificationHistoryStack
          {...baseProps}
          onArchive={onArchive}
          active={[
            {
              id: "n1",
              category: "INFO",
              categoryLabel: "Info",
              title: "Lead heiß",
              body: null,
              link: null,
              source_type: null,
              source_id: null,
              is_read: false,
              created_at: "2026-09-10T08:00:00.000Z",
              tenantLabel: null,
            },
            {
              id: "n2",
              category: "INFO",
              categoryLabel: "Info",
              title: "Gelesen",
              body: null,
              link: null,
              source_type: null,
              source_id: null,
              is_read: true,
              created_at: "2026-09-10T07:00:00.000Z",
              tenantLabel: null,
            },
          ]}
        />
      </I18nProvider>,
    );
    const markAll = screen.getByRole("button", {
      name: de.dashboard.notifications.markAllRead,
    });
    expect(markAll.textContent).toContain(de.dashboard.notifications.markAllReadShort);
    const archiveAll = screen.getByRole("button", {
      name: de.dashboard.notifications.archiveAllRead,
    });
    expect(archiveAll.textContent).toContain(de.dashboard.notifications.archiveAllReadShort);
    expect(screen.queryByRole("button", { name: de.dashboard.notifications.read })).toBeNull();
    const dismiss = screen.getAllByRole("button", {
      name: de.dashboard.notifications.archive,
    });
    expect(dismiss.length).toBe(2);
    fireEvent.click(dismiss[0]!);
    expect(onArchive).toHaveBeenCalledWith("n1");

    const infoBadge = screen.getAllByText("Info")[0]?.closest("span");
    expect(infoBadge?.className ?? "").toContain("--theme-badge-soft-text");
    expect(infoBadge?.className ?? "").not.toContain("text-company-primary");
  });

  it("ruft onOpenChange(false) wenn Sheet geschlossen wird", () => {
    const onOpenChange = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <NotificationHistoryStack {...baseProps} onOpenChange={onOpenChange} />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: de.common.close }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("öffnet auf Mobile ein Flächenfenster statt Sheet-Modal", () => {
    isMobile.current = true;
    try {
      render(
        <I18nProvider locale="de" messages={de}>
          <NotificationHistoryStack {...baseProps} />
        </I18nProvider>,
      );
      const windowEl = document.querySelector("[data-mobile-app-window]");
      expect(windowEl).not.toBeNull();
      expect(windowEl?.className).not.toContain("rounded-3xl");
      expect(document.querySelector("[data-slot=sheet-overlay]")).toBeNull();
    } finally {
      isMobile.current = false;
    }
  });
});