import { describe, expect, it } from "vitest";
import {
  addTenantTaskFileLink,
  formatTaskFileCellLabel,
  taskFileCellHasFiles,
} from "@/lib/tasks/tenant-task-file-links";

describe("addTenantTaskFileLink", () => {
  it("lehnt Ordner ab ohne Insert", async () => {
    const inserted: unknown[] = [];
    const client = {
      from: () => ({
        insert: (row: unknown) => {
          inserted.push(row);
          return {
            select: () => ({
              single: () => Promise.resolve({ data: row, error: null }),
            }),
          };
        },
      }),
    };
    const result = await addTenantTaskFileLink(
      client as never,
      {
        tenantId: "ten",
        taskId: "t1",
        createdBy: "u1",
        kind: "ocis",
        driveId: "d",
        path: "docs/a.pdf",
        displayName: "a.pdf",
        isFolder: true,
      },
      0,
    );
    expect(result).toEqual({ ok: false, error: "folder_not_allowed" });
    expect(inserted).toHaveLength(0);
  });

  it("lehnt das 21. Link ab", async () => {
    const result = await addTenantTaskFileLink(
      {} as never,
      {
        tenantId: "ten",
        taskId: "t1",
        createdBy: "u1",
        kind: "project_document",
        projectDocumentId: "pdoc",
        displayName: "X",
      },
      20,
    );
    expect(result).toEqual({ ok: false, error: "file_link_limit" });
  });
});

describe("formatTaskFileCellLabel", () => {
  it("schreibt in der Tabelle nie Dateinamen", () => {
    expect(formatTaskFileCellLabel(0, [], null)).toBe("");
    expect(formatTaskFileCellLabel(1, [], "Brief.pdf")).toBe("");
    expect(
      formatTaskFileCellLabel(
        0,
        [
          {
            id: "l1",
            taskId: "t1",
            kind: "ocis",
            driveId: "d",
            path: "docs/a.pdf",
            itemId: null,
            projectDocumentId: null,
            displayName: "Vertrag.pdf",
          },
        ],
        null,
      ),
    ).toBe("");
  });
});

describe("taskFileCellHasFiles", () => {
  it("ist wahr sobald ein Anhang oder Link existiert", () => {
    expect(
      taskFileCellHasFiles({ attachmentCount: 0, attachmentNames: [], links: [] }),
    ).toBe(false);
    expect(
      taskFileCellHasFiles({
        attachmentCount: 2,
        attachmentNames: ["a.pdf", "b.pdf"],
        links: [],
      }),
    ).toBe(true);
  });
});
