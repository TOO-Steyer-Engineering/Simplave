/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";

describe("TaskAssigneeSelect", () => {
  it("zeigt im Trigger Nicht zugewiesen statt des Sentinel-Werts", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <TaskAssigneeSelect
          value=""
          onChange={() => {}}
          options={[
            { userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", displayName: "Anna", tier: "member" },
          ]}
        />
      </I18nProvider>,
    );

    expect(screen.getByText("Nicht zugewiesen")).toBeTruthy();
    expect(screen.queryByText("__unassigned__")).toBeNull();
  });

  it("zeigt Namen, keine Benutzer-IDs", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <TaskAssigneeSelect
          value="11111111-1111-1111-1111-111111111111"
          onChange={() => {}}
          options={[
            {
              userId: "11111111-1111-1111-1111-111111111111",
              displayName: "11111111-1111-1111-1111-111111111111",
              tier: "member",
            },
          ]}
        />
      </I18nProvider>,
    );

    expect(screen.getByText("Ohne Namen")).toBeTruthy();
    expect(screen.queryByText("11111111-1111-1111-1111-111111111111")).toBeNull();
  });
});
