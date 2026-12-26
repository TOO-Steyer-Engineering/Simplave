/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { EffectiveBankAccountCard } from "../EffectiveBankAccountCard";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

const base = {
  accountLabel: "Kaspi",
  accountHolder: "TOO mustermann engineering",
  iban: "KZ000000000000000000",
  bic: "CASPKZKA",
  bankName: "Kaspi Bank JSC",
  scope: "company" as const,
  selectionSourceLevel: "explicit" as const,
};

it("zeigt EUR-Korrespondenz", () => {
  render(
    <I18nProvider locale="de" messages={de}>
      <EffectiveBankAccountCard
        resolved={base}
        correspondent={{
          currencyCode: "EUR",
          bankName: "RAIFFEISEN ZENTRALBANK OESTERREICH AG, VIENNA, AUSTRIA",
          swift: "RZBAATWW",
          accountNumber: "000-00.000.000",
        }}
      />
    </I18nProvider>,
  );
  expect(screen.getByText(/RZBAATWW/)).toBeTruthy();
  expect(screen.getByText("000-00.000.000")).toBeTruthy();
});

it("rendert Auswahl unter den Kontodaten in derselben Karte", () => {
  render(
    <I18nProvider locale="de" messages={de}>
      <EffectiveBankAccountCard resolved={base} correspondent={null}>
        <div>Bankauswahl</div>
      </EffectiveBankAccountCard>
    </I18nProvider>,
  );
  expect(screen.getByText("Bankauswahl")).toBeTruthy();
  expect(screen.getByText(de.company.bank.effective.title)).toBeTruthy();
});

it("zeigt Hinweis ohne Block", () => {
  render(
    <I18nProvider locale="de" messages={de}>
      <EffectiveBankAccountCard resolved={base} correspondent={null} documentCurrency="EUR" />
    </I18nProvider>,
  );
  expect(
    screen.getByText(de.company.bank.effective.correspondentMissing.replace("{currency}", "EUR")),
  ).toBeTruthy();
});
