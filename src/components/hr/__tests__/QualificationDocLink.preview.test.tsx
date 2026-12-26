/** @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { QualificationDocLink } from "@/app/(main)/dashboard/hr/hr-plus-qualifications/QualificationDocUpload";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

it("oeffnet den Dialog statt /dashboard/office", async () => {
  render(
    <I18nProvider locale="de" messages={de}>
      <QualificationDocLink qualificationId="q-1" path="zeugnis.pdf" />
    </I18nProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: de.dashboard.personnel.hrPlus.qualifications.documentView,
    }),
  );
  const dialog = await screen.findByRole("dialog");
  const frame = dialog.querySelector("iframe");
  expect(frame?.getAttribute("src")).toContain(
    "/dashboard/hr/hr-plus-qualifications/download?id=q-1",
  );
  expect(push).not.toHaveBeenCalled();
});
