/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  ProjectDetailFolderToolbar,
  ProjectDetailFolderToolbarProvider,
  useProjectDetailFolderToolbarRender,
} from "../ProjectDetailFolderToolbar";
import {
  ShellHeaderInset,
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";

function FolderSlot() {
  const inset = useProjectDetailFolderToolbarRender();
  return <div data-testid="folder-row">{inset}</div>;
}

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("ProjectDetailFolderToolbar", () => {
  it("legt Tools in die Ordnerzeile, nicht in den Sticky-Header", () => {
    render(
      <ShellHeaderInsetProvider>
        <ProjectDetailFolderToolbarProvider>
          <HeaderSlot />
          <FolderSlot />
          <ShellHeaderInset order={0}>
            <span>Header-Rest</span>
          </ShellHeaderInset>
          <ProjectDetailFolderToolbar>
            <button type="button">Liste</button>
          </ProjectDetailFolderToolbar>
        </ProjectDetailFolderToolbarProvider>
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByTestId("folder-row").textContent).toContain("Liste");
    expect(screen.getByTestId("subheader").textContent).not.toContain("Liste");
    expect(screen.getByTestId("subheader").textContent).toContain("Header-Rest");
  });
});
