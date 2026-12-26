/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { TimeTrackingPunchDialog } from "../TimeTrackingPunchDialog";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/app/(main)/dashboard/self-service/timetracking/PunchClockClient", () => ({
  PunchClockClient: () => <div data-testid="punch-clock" />,
}));

describe("TimeTrackingPunchDialog", () => {
  it("lädt die Stempeluhr nicht bei geschlossenem Sheet", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <TimeTrackingPunchDialog open={false} onOpenChange={() => undefined} employeeId="emp-1" />
      </I18nProvider>,
    );
    expect(screen.queryByTestId("punch-clock")).toBeNull();
  });

  it("lädt die Stempeluhr erst wenn das Sheet offen ist", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <TimeTrackingPunchDialog open={true} onOpenChange={() => undefined} employeeId="emp-1" />
      </I18nProvider>,
    );
    expect(await screen.findByTestId("punch-clock")).toBeTruthy();
  });
});
