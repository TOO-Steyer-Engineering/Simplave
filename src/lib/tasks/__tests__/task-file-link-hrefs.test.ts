import { describe, expect, it } from "vitest";
import type { TenantTaskFileLink } from "@/lib/tasks/tenant-task-file-links";
import {
  taskFileDownloadHref,
  taskFilePreviewHref,
  taskFileProjectDocumentPageHref,
} from "@/lib/tasks/task-file-link-hrefs";

function link(overrides: Partial<TenantTaskFileLink>): TenantTaskFileLink {
  return {
    id: "link-1",
    taskId: "task-1",
    kind: "ocis",
    driveId: "personal$1",
    path: "Ordner/Brief.pdf",
    itemId: null,
    projectDocumentId: null,
    displayName: "Brief.pdf",
    ...overrides,
  };
}

describe("taskFileDownloadHref", () => {
  it("liefert oCIS-Download ohne inline", () => {
    expect(taskFileDownloadHref(link({}))).toBe(
      "/api/files/download?driveId=personal%241&path=Ordner%2FBrief.pdf",
    );
  });

  it("liefert null fuer project_document", () => {
    expect(
      taskFileDownloadHref(
        link({
          kind: "project_document",
          driveId: null,
          path: null,
          projectDocumentId: "doc-1",
        }),
      ),
    ).toBeNull();
  });
});

describe("taskFilePreviewHref", () => {
  it("haengt inline=1 an oCIS-Download", () => {
    expect(taskFilePreviewHref(link({}))).toBe(
      "/api/files/download?driveId=personal%241&path=Ordner%2FBrief.pdf&inline=1",
    );
  });

  it("liefert null fuer project_document", () => {
    expect(
      taskFilePreviewHref(
        link({
          kind: "project_document",
          driveId: null,
          path: null,
          projectDocumentId: "doc-1",
        }),
      ),
    ).toBeNull();
  });
});

describe("taskFileProjectDocumentPageHref", () => {
  it("liefert Dashboard-Route nur fuer project_document", () => {
    expect(
      taskFileProjectDocumentPageHref(
        link({
          kind: "project_document",
          driveId: null,
          path: null,
          projectDocumentId: "doc-1",
        }),
      ),
    ).toBe("/dashboard/documents/doc-1");
  });

  it("liefert null fuer oCIS", () => {
    expect(taskFileProjectDocumentPageHref(link({}))).toBeNull();
  });
});
