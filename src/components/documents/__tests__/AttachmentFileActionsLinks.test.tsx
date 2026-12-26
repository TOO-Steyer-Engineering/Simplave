/** @vitest-environment jsdom */

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AttachmentFileActionsLinks } from "../AttachmentFileActionsLinks";

describe("AttachmentFileActionsLinks", () => {
  it("renders download link before preview link when both URLs exist (stable order)", () => {
    const { container } = render(
      <AttachmentFileActionsLinks
        downloadUrl="https://example.com/dl"
        previewUrl="https://example.com/pv"
        downloadLabel="DL"
        previewLabel="PV"
      />
    );
    const links = container.querySelectorAll("a[href]");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://example.com/dl");
    expect(links[0].textContent).toBe("DL");
  });

  it("ruft onPreview statt Office-Workspace", () => {
    const onPreview = vi.fn();
    const { container } = render(
      <AttachmentFileActionsLinks
        attachmentId="file-9"
        downloadUrl="https://example.com/dl"
        previewUrl="https://example.com/pv"
        fileName="Brief.docx"
        downloadLabel="DL"
        previewLabel="PV"
        onPreview={onPreview}
      />,
    );
    const links = container.querySelectorAll("a[href]");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://example.com/dl");
    fireEvent.click(screen.getByRole("button", { name: "PV" }));
    expect(onPreview).toHaveBeenCalledTimes(1);
    expect(container.querySelector("a[href*='/dashboard/office']")).toBeNull();
  });

  it("zeigt keine Vorschau-Aktion fuer ZIP", () => {
    render(
      <AttachmentFileActionsLinks
        attachmentId="file-9"
        fileName="archiv.zip"
        downloadUrl={null}
        previewUrl={null}
        downloadLabel="DL"
        previewLabel="PV"
        onPreview={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: "PV" })).toBeNull();
  });

  it("renders nothing when no URLs", () => {
    const { container } = render(
      <AttachmentFileActionsLinks
        downloadUrl={null}
        previewUrl={null}
        downloadLabel="DL"
        previewLabel="PV"
      />
    );
    expect(container.querySelectorAll("a")).toHaveLength(0);
  });

  it("öffnet über Same-Origin-API wenn nur die Attachment-ID da ist", () => {
    const { container } = render(
      <AttachmentFileActionsLinks
        attachmentId="file-9"
        downloadUrl={null}
        previewUrl={null}
        downloadLabel="DL"
        previewLabel="PV"
      />,
    );
    const links = container.querySelectorAll("a[href]");
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect([...links].some((link) => (link.getAttribute("href") ?? "").includes("/api/documents/attachments/file-9/file"))).toBe(
      true,
    );
  });
});
