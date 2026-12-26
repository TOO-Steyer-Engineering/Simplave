/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../I18nProvider";
import { useT } from "../useT";

function Probe() {
  const t = useT();
  return <span>{t("settings.access.audit.actions.managed_user.profile_updated")}</span>;
}

describe("I18nProvider", () => {
  it("resolves message object keys that contain dots", () => {
    render(
      <I18nProvider
        locale="de-DE"
        messages={{
          settings: {
            access: {
              audit: {
                actions: {
                  "managed_user.profile_updated": "Profil aktualisiert",
                },
              },
            },
          },
        }}
      >
        <Probe />
      </I18nProvider>,
    );

    expect(screen.getByText("Profil aktualisiert")).toBeTruthy();
  });

  it("nimmt gebündelte de-Messages ohne messages-Prop", () => {
    function NavProbe() {
      const t = useT();
      return <span>{t("nav.simplave.modules")}</span>;
    }
    render(
      <I18nProvider locale="de-AT">
        <NavProbe />
      </I18nProvider>,
    );
    expect(screen.getByText("Module")).toBeTruthy();
  });
});
