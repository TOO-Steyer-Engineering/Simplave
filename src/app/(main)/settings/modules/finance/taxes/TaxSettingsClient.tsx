"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/useT";
import type { TaxProfileRow, TaxRateRow } from "@/lib/finance/tax/tax-profiles.server";
import type { TaxCategoryCode } from "@/lib/finance/tax/tax-templates";
import {
  formDialogContentClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import {
  addTaxProfileAction,
  deleteTaxProfileAction,
  loadDachTemplatesAction,
  saveTaxProfileAction,
  setCompanyTaxProfileAction,
  type TaxActionResult,
  type TaxRateInput,
} from "./actions";

const S = "settings.taxes";
const CATEGORY_OPTIONS: TaxCategoryCode[] = ["S", "AA", "E", "AE", "K", "G", "Z", "O"];

type Props = {
  profiles: TaxProfileRow[];
  rates: TaxRateRow[];
  companyProfileId: string | null;
  countries: { code: string; name: string }[];
  templateCountries: string[];
  canConfigure: boolean;
};

type EditRate = TaxRateInput & { key: string };

function percent(rateBp: number): string {
  return `${(rateBp / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} %`;
}

function toEditRates(rates: TaxRateRow[]): EditRate[] {
  return rates.map((rate) => ({
    key: rate.id,
    id: rate.id,
    label: rate.label,
    category: rate.category_code as TaxCategoryCode,
    ratePercent: rate.rate_bp / 100,
    isDefault: rate.is_default,
    isActive: rate.is_active,
    invoiceNote: rate.invoice_note,
  }));
}

export function TaxSettingsClient({
  profiles,
  rates,
  companyProfileId,
  countries,
  templateCountries,
  canConfigure,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addCountry, setAddCountry] = useState("");

  const countryName = useMemo(() => new Map(countries.map((c) => [c.code, c.name])), [countries]);
  const existingCountries = new Set(profiles.map((p) => p.country_code));
  const templateSet = new Set(templateCountries);
  const ratesByProfile = useMemo(() => {
    const map = new Map<string, TaxRateRow[]>();
    for (const rate of rates) {
      const list = map.get(rate.tax_profile_id) ?? [];
      list.push(rate);
      map.set(rate.tax_profile_id, list);
    }
    return map;
  }, [rates]);

  function errorText(code: string): string {
    const key = `${S}.errors.${code}`;
    const text = t(key);
    return text === key ? code : text;
  }

  function run(action: () => Promise<TaxActionResult>, okMsg: string, after?: () => void) {
    setBanner(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setBanner({ type: "error", msg: errorText(result.error) });
        return;
      }
      setBanner({ type: "ok", msg: okMsg });
      after?.();
      router.refresh();
    });
  }

  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get("country") ?? "");
    const rate = form.get("rate");
    run(
      () => addTaxProfileAction({ countryCode: code, ratePercent: rate != null ? Number(String(rate).replace(",", ".")) : null }),
      t(`${S}.added`),
      () => {
        setAddOpen(false);
        setAddCountry("");
      },
    );
  }

  const addable = countries
    .filter((c) => !existingCountries.has(c.code))
    .sort((a, b) => Number(templateSet.has(b.code)) - Number(templateSet.has(a.code)) || a.name.localeCompare(b.name));

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t(`${S}.title`)}
        showSearch={false}
        searchValue=""
        onSearchChange={() => {}}
        trailing={
          canConfigure ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => run(() => loadDachTemplatesAction(), t(`${S}.dachLoaded`))}
              >
                {t(`${S}.loadDach`)}
              </Button>
              <BrowseHeaderPrimaryButton
                onClick={() => setAddOpen(true)}
                label={t(`${S}.addCountry`)}
                shortLabel={t("common.newShort")}
              />
            </div>
          ) : null
        }
      />

      {banner ? (
        <div
          role="status"
          className={cn(
            "rounded-[5px] border px-4 py-3 text-sm",
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad",
          )}
        >
          {banner.msg}
        </div>
      ) : null}

      <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 py-3 text-sm">
        <p className="font-medium">{t(`${S}.ruleTitle`)}</p>
        <p className="text-muted-foreground">{t(`${S}.ruleText`)}</p>
        {profiles.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Label htmlFor="tax-company-profile">{t(`${S}.companyProfile`)}</Label>
            <NativeSelect
              id="tax-company-profile"
              className="w-56"
              value={companyProfileId ?? ""}
              disabled={!canConfigure || pending}
              onChange={(event) =>
                run(() => setCompanyTaxProfileAction(event.target.value), t(`${S}.companyProfileSaved`))
              }
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {countryName.get(p.country_code) ?? p.name} ({p.country_code})
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : null}
      </div>

      {profiles.length === 0 ? (
        <p className="rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] px-4 py-8 text-center text-sm text-muted-foreground">
          {t(`${S}.empty`)}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              rates={ratesByProfile.get(profile.id) ?? []}
              name={countryName.get(profile.country_code) ?? profile.name}
              isCompany={profile.id === companyProfileId}
              editing={editingId === profile.id}
              canConfigure={canConfigure}
              pending={pending}
              onEdit={() => setEditingId(profile.id)}
              onCancel={() => setEditingId(null)}
              onSave={(input) => run(() => saveTaxProfileAction(input), t(`${S}.saved`), () => setEditingId(null))}
              onDelete={() => run(() => deleteTaxProfileAction(profile.id), t(`${S}.deleted`))}
            />
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className={formDialogContentClass}>
          <form onSubmit={onAdd} className={formDialogFormClass}>
            <DialogHeader>
              <DialogTitle>{t(`${S}.addCountry`)}</DialogTitle>
            </DialogHeader>
            <ModalDialogBody className={formDialogFieldStackClass}>
              <div className="space-y-1">
                <Label htmlFor="tax-add-country">{t(`${S}.country`)}</Label>
                <NativeSelect
                  id="tax-add-country"
                  name="country"
                  className="w-full"
                  required
                  value={addCountry}
                  onChange={(event) => setAddCountry(event.target.value)}
                >
                  <option value="" disabled>
                    {t(`${S}.chooseCountry`)}
                  </option>
                  {addable.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                      {templateSet.has(c.code) ? ` · ${t(`${S}.withTemplate`)}` : ""}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              {addCountry && !templateSet.has(addCountry) ? (
                <div className="space-y-1">
                  <Label htmlFor="tax-add-rate">{t(`${S}.standardRatePercent`)}</Label>
                  <Input id="tax-add-rate" name="rate" inputMode="decimal" required placeholder="20" />
                  <p className="text-xs text-muted-foreground">{t(`${S}.noTemplateHint`)}</p>
                </div>
              ) : addCountry ? (
                <p className="text-xs text-muted-foreground">{t(`${S}.templateHint`)}</p>
              ) : null}
            </ModalDialogBody>
            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={pending || !addCountry}>
                {t(`${S}.addCountry`)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </ListBrowsePageFrame>
  );
}

function ProfileCard({
  profile,
  rates,
  name,
  isCompany,
  editing,
  canConfigure,
  pending,
  onEdit,
  onCancel,
  onSave,
  onDelete,
}: {
  profile: TaxProfileRow;
  rates: TaxRateRow[];
  name: string;
  isCompany: boolean;
  editing: boolean;
  canConfigure: boolean;
  pending: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (input: { profileId: string; smallBusiness: boolean; smallBusinessNote: string | null; rates: TaxRateInput[] }) => void;
  onDelete: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState<EditRate[]>(() => toEditRates(rates));
  const [smallBusiness, setSmallBusiness] = useState(profile.small_business);
  const [note, setNote] = useState(profile.small_business_note ?? "");

  function startEdit() {
    setDraft(toEditRates(rates));
    setSmallBusiness(profile.small_business);
    setNote(profile.small_business_note ?? "");
    onEdit();
  }

  function patch(key: string, change: Partial<EditRate>) {
    setDraft((prev) =>
      prev.map((rate) => {
        if (change.isDefault && rate.key !== key) return { ...rate, isDefault: false };
        return rate.key === key ? { ...rate, ...change } : rate;
      }),
    );
  }

  const shownRates = editing ? draft : toEditRates(rates.filter((r) => r.is_active));

  return (
    <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">{name}</h2>
          <span className="text-xs text-muted-foreground">{profile.country_code}</span>
          {isCompany ? <Badge variant="outline">{t(`${S}.companyBadge`)}</Badge> : null}
          {profile.small_business ? <Badge variant="neutral">{t(`${S}.smallBusiness`)}</Badge> : null}
        </div>
        {canConfigure && !editing ? (
          <div className="flex gap-2">
            {!isCompany ? (
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onDelete}>
                {t("common.delete")}
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={startEdit}>
              {t("common.edit")}
            </Button>
          </div>
        ) : null}
      </header>

      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">{t(`${S}.standard`)}</th>
              <th className="px-4 py-2 font-medium">{t(`${S}.label`)}</th>
              <th className="px-4 py-2 font-medium">{t(`${S}.category`)}</th>
              <th className="px-4 py-2 text-right font-medium">{t(`${S}.rate`)}</th>
              {editing ? <th className="px-4 py-2 font-medium">{t("common.active")}</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--shell-border-subtle)]">
            {shownRates.length === 0 ? (
              <tr>
                <td colSpan={editing ? 5 : 4} className="px-4 py-4 text-center text-xs text-muted-foreground">
                  {t(`${S}.noRates`)}
                </td>
              </tr>
            ) : null}
            {shownRates.map((rate) =>
              editing ? (
                <tr key={rate.key} className="align-top">
                  <td className="px-4 py-2">
                    <input
                      type="radio"
                      name={`default-${profile.id}`}
                      aria-label={t(`${S}.standard`)}
                      checked={rate.isDefault}
                      onChange={() => patch(rate.key, { isDefault: true })}
                    />
                  </td>
                  <td className="space-y-1 px-4 py-2">
                    <Input
                      aria-label={t(`${S}.label`)}
                      value={rate.label}
                      onChange={(e) => patch(rate.key, { label: e.target.value })}
                    />
                    <Input
                      aria-label={t(`${S}.invoiceNote`)}
                      placeholder={t(`${S}.invoiceNote`)}
                      value={rate.invoiceNote ?? ""}
                      onChange={(e) => patch(rate.key, { invoiceNote: e.target.value })}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <NativeSelect
                      aria-label={t(`${S}.category`)}
                      value={rate.category}
                      onChange={(e) => patch(rate.key, { category: e.target.value as TaxCategoryCode })}
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c} · {t(`${S}.category.${c}`)}
                        </option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="px-4 py-2">
                    <Input
                      aria-label={t(`${S}.rate`)}
                      className="w-24 text-right"
                      inputMode="decimal"
                      value={String(rate.ratePercent)}
                      onChange={(e) => patch(rate.key, { ratePercent: Number(e.target.value.replace(",", ".")) })}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <Switch
                      aria-label={t("common.active")}
                      checked={rate.isActive}
                      onCheckedChange={(checked) => patch(rate.key, { isActive: Boolean(checked) })}
                    />
                  </td>
                </tr>
              ) : (
                <tr key={rate.key}>
                  <td className="px-4 py-2">{rate.isDefault ? <Badge variant="outline">{t(`${S}.standard`)}</Badge> : null}</td>
                  <td className="px-4 py-2">
                    {rate.label}
                    {rate.invoiceNote ? <span className="block text-xs text-muted-foreground">{rate.invoiceNote}</span> : null}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{rate.category}</td>
                  <td className="px-4 py-2 text-right font-mono">{percent(Math.round(rate.ratePercent * 100))}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 border-t border-[var(--shell-border-subtle)] px-4 py-3 text-sm">
        <div className="flex items-start gap-3">
          <Switch
            id={`small-business-${profile.id}`}
            checked={editing ? smallBusiness : profile.small_business}
            disabled={!editing}
            onCheckedChange={(checked) => setSmallBusiness(Boolean(checked))}
          />
          <div className="min-w-0 flex-1">
            <Label htmlFor={`small-business-${profile.id}`}>{t(`${S}.smallBusiness`)}</Label>
            <p className="text-xs text-muted-foreground">{t(`${S}.smallBusinessHint`)}</p>
            {editing ? (
              <Input
                className="mt-2"
                aria-label={t(`${S}.smallBusinessNote`)}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            ) : profile.small_business_note ? (
              <p className="mt-1 text-xs">„{profile.small_business_note}“</p>
            ) : null}
          </div>
        </div>
        {editing ? (
          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft((prev) => [
                  ...prev,
                  {
                    key: `new-${prev.length}-${Date.now()}`,
                    id: null,
                    label: "",
                    category: "AA",
                    ratePercent: 0,
                    isDefault: false,
                    isActive: true,
                    invoiceNote: null,
                  },
                ])
              }
            >
              {t(`${S}.addRate`)}
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={pending}>
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={() =>
                  onSave({
                    profileId: profile.id,
                    smallBusiness,
                    smallBusinessNote: note,
                    rates: draft.map(({ key: _key, ...rate }) => rate),
                  })
                }
              >
                {t("common.save")}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
