/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

describe("Heute/Leitstand Create-Dialoge", () => {
  it("mountet Alltags-Dialoge statt Rechnung im Default-Gate", () => {
    const host = src("src/components/shell/ShellCreateMenuHost.tsx");
    const defaultGate = host.slice(host.indexOf("default:"));
    expect(defaultGate).toContain("AreaCreateDialogsAufgaben");
    expect(defaultGate).toContain("AreaCreateDialogsMail");
    expect(defaultGate).toContain("AreaCreateDialogsProjekte");
    expect(defaultGate).toContain("AreaCreateDialogsCrm");
    expect(defaultGate).not.toContain("AreaCreateDialogsVertrieb");
  });
});
