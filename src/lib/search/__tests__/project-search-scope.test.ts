import { describe, expect, it } from "vitest";
import { sanitizeFolderKey } from "@/lib/files/cases-space";
import {
  parseGlobalSearchProjectIdParam,
  parseProjectSearchScope,
  projectFileSearchHref,
  resolveProjectIdForFilesKey,
  splitProjectSpacePath,
} from "../project-search-scope";
import { searchFileEntityId } from "../search-file-entity-id.server";

const ID = "11111111-1111-4111-8111-111111111111";

describe("parseProjectSearchScope", () => {
  it("liest die UUID der Projektakte", () => {
    expect(parseProjectSearchScope(`/dashboard/projects/${ID}`)).toBe(ID);
    expect(parseProjectSearchScope(`/dashboard/projects/${ID}/photo`)).toBe(ID);
  });

  it("ignoriert Listen ohne UUID", () => {
    expect(parseProjectSearchScope("/dashboard/projects/list")).toBeNull();
    expect(parseProjectSearchScope("/dashboard/projects/favorites")).toBeNull();
    expect(parseProjectSearchScope("/dashboard/projects/members")).toBeNull();
    expect(parseProjectSearchScope("/dashboard/projects/site-logs")).toBeNull();
    expect(parseProjectSearchScope("/dashboard")).toBeNull();
  });
});

describe("parseGlobalSearchProjectIdParam", () => {
  it("akzeptiert nur eine UUID", () => {
    expect(parseGlobalSearchProjectIdParam(ID)).toBe(ID);
    expect(parseGlobalSearchProjectIdParam("list")).toBeNull();
    expect(parseGlobalSearchProjectIdParam("")).toBeNull();
    expect(parseGlobalSearchProjectIdParam(null)).toBeNull();
  });
});

describe("searchFileEntityId", () => {
  it("UUID v5 ist stabil", () => {
    expect(searchFileEntityId("drive1!fileA")).toBe("6b3c3ff3-7e76-5fc2-870b-da0577ec976d");
    expect(searchFileEntityId("drive1!fileA")).toBe(searchFileEntityId("drive1!fileA"));
    expect(searchFileEntityId("drive1!fileB")).not.toBe(searchFileEntityId("drive1!fileA"));
  });
});

describe("splitProjectSpacePath", () => {
  it("splitProjectSpacePath nur unter Projekte/{key}/…", () => {
    expect(splitProjectSpacePath("Projekte/Haus-A/Mail/a.pdf")).toEqual({
      projectKey: "Haus-A",
      relative: "Mail/a.pdf",
    });
    expect(splitProjectSpacePath("Projekte/Haus-A")).toEqual({
      projectKey: "Haus-A",
      relative: "",
    });
    expect(splitProjectSpacePath("Mail/a.pdf")).toBeNull();
    expect(splitProjectSpacePath("Projekte")).toBeNull();
  });
});

describe("projectFileSearchHref", () => {
  it("setzt tab, path, preview", () => {
    const nested = new URLSearchParams();
    nested.set("tab", "dateien");
    nested.set("path", "Mail");
    nested.set("preview", "a.pdf");
    expect(projectFileSearchHref(ID, "Mail/a.pdf")).toBe(
      `/dashboard/projects/${ID}?${nested.toString()}`,
    );
    const root = new URLSearchParams();
    root.set("tab", "dateien");
    root.set("path", "");
    root.set("preview", "a.pdf");
    expect(projectFileSearchHref(ID, "a.pdf")).toBe(`/dashboard/projects/${ID}?${root.toString()}`);
  });
});

describe("resolveProjectIdForFilesKey", () => {
  it("nur bei eindeutigem Key", () => {
    const key = sanitizeFolderKey("Haus A");
    expect(resolveProjectIdForFilesKey([{ id: "a", name: "Haus A" }, { id: "b", name: "Andere" }], key)).toBe(
      "a",
    );
    expect(resolveProjectIdForFilesKey([{ id: "a", name: "X" }], key)).toBeNull();
    expect(
      resolveProjectIdForFilesKey(
        [
          { id: "a", name: "Haus A" },
          { id: "b", name: "Haus A" },
        ],
        key,
      ),
    ).toBeNull();
  });
});
