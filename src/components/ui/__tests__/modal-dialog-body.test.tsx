/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ModalDialogBody } from "@/components/ui/modal-dialog-body";

describe("ModalDialogBody", () => {
  it("does not keep view-dialog padding on the form variant outer shell", () => {
    const { container } = render(
      <ModalDialogBody variant="form">Inhalt</ModalDialogBody>,
    );
    const outer = container.firstElementChild;

    expect(outer).not.toBeNull();
    expect(outer?.className).not.toMatch(/\bpx-7\b/);
    expect(outer?.className).not.toMatch(/\bsm:px-8\b/);
    expect(outer?.className).not.toMatch(/\bpy-6\b/);
    expect(outer?.className).not.toMatch(/\bsm:py-8\b/);
  });

  it("puts a ring-3 buffer on the form scroll layer so field focus rings are not clipped", () => {
    const { container } = render(
      <ModalDialogBody variant="form">Inhalt</ModalDialogBody>,
    );
    const outer = container.firstElementChild;
    const scroll = outer?.firstElementChild;

    expect(scroll).not.toBeNull();
    expect(scroll?.className).toMatch(/\boverflow-y-auto\b/);
    expect(scroll?.className).toMatch(/\bp-1\b/);
    expect(outer?.className).not.toMatch(/\bpy-0\.5\b/);
  });

  it("aligns sheet form inset with SheetHeader/Footer p-4", () => {
    const { container } = render(
      <ModalDialogBody variant="form" inset="sheet">
        Inhalt
      </ModalDialogBody>,
    );
    const scroll = container.firstElementChild?.firstElementChild;

    expect(scroll).not.toBeNull();
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className).toMatch(/\bpt-1\b/);
    expect(scroll?.className).toMatch(/\bpb-6\b/);
    expect(scroll?.className.split(/\s+/)).not.toContain("p-1");
  });

  it("keeps view-dialog padding on the default view variant", () => {
    const { container } = render(<ModalDialogBody>Inhalt</ModalDialogBody>);
    const outer = container.firstElementChild;

    expect(outer).not.toBeNull();
    expect(outer?.className).toMatch(/\bpx-7\b/);
    expect(outer?.className).toMatch(/\bsm:px-8\b/);
  });
});
