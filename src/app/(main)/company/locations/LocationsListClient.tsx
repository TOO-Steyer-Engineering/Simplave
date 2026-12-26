"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  createLocation,
  deleteLocation,
  updateLocation,
} from "@/app/(main)/company/locations/actions";
import { LocationsBrowseTable, LOCATION_TYPE_VALUES } from "@/components/company/LocationsBrowseTable";
import { CompanyFormField } from "@/components/company/CompanyPage";
import { CountryComboboxField } from "@/components/system/CountryComboboxField";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { useLocationsBrowseLayout } from "@/lib/company/use-locations-browse-layout";
import { cn } from "@/lib/utils";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { Routes } from "@/lib/routes";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import type { LocationBrowseColumnId } from "@/components/company/LocationsBrowseTable";

export type LocationRow = {
  id: string;
  tenant_id: string;
  name: string;
  type: string | null;
  code: string | null;
  city: string | null;
  country: string | null;
  postal_code: string | null;
  street: string | null;
  house_no: string | null;
  legal_entity_id: string | null;
  created_at: string;
};

export type LegalEntity = { id: string; name: string; is_primary: boolean };

type Props = {
  locations: LocationRow[];
  legalEntities: LegalEntity[];
};

export function LocationsListClient({ locations, legalEntities }: Props) {
  const t = useT();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [typeFilter, setTypeFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationRow | null>(null);
  const tableLayout = useLocationsBrowseLayout();
  useAreaCreateActionBridge("company.location", () => setCreateOpen(true));

  const typeFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      ...LOCATION_TYPE_VALUES.map((type) => ({
        value: type,
        label:
          type === "branch"
            ? t("company.locationType.branch")
            : type === "office"
              ? t("company.locationType.office")
              : type === "warehouse"
                ? t("company.locationType.warehouse")
                : type === "project_site"
                  ? t("company.locationType.projectSite")
                  : t("company.locationType.other"),
      })),
      { value: "hq", label: t("company.locationType.hq") },
    ],
    [t],
  );

  const sortedLocations = useMemo(
    () =>
      [...locations].sort((a, b) => {
        const ah = a.type === "hq" ? 0 : 1;
        const bh = b.type === "hq" ? 0 : 1;
        if (ah !== bh) return ah - bh;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      }),
    [locations],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedLocations.filter((row) => {
      if (typeFilter && (row.type ?? "") !== typeFilter) return false;
      if (!q) return true;
      const entityName =
        legalEntities.find((e) => e.id === row.legal_entity_id)?.name ?? "";
      const hay = [row.name, row.code, row.city, row.type, entityName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sortedLocations, query, typeFilter, legalEntities]);

  const browseFiltersActive = Boolean(query.trim() || typeFilter);

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setTypeFilter("");
  };

  const locationsPageHint = useMemo(
    () => ({
      title: t("company.addressesAndLocations.title"),
      body: [
        t("company.addressesAndLocations.desc"),
        t("company.addressesAndLocations.hqInProfileBanner"),
        t("company.addressesAndLocations.additionalLocationsFocus"),
      ].join("\n\n"),
    }),
    [t],
  );

  return (
    <>
      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          title={t("company.addressesAndLocations.table.sectionTitle")}
          hint={locationsPageHint}
          searchId="company-locations-search"
          searchValue={query}
          onSearchChange={() => {}}
          searchPlaceholder={`${t("company.addressesAndLocations.table.name")}, ${t("company.addressesAndLocations.table.city")}…`}
          grow={false}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={(id, visible) =>
                tableLayout.setColumnVisible(id as LocationBrowseColumnId, visible)
              }
            />
          }
        />

        <ListBrowseTableSlot>
          <LocationsBrowseTable
            locations={filtered}
            legalEntities={legalEntities}
            emptyMessage={t("org.noLocations")}
            layout={tableLayout}
            typeFilter={typeFilter}
            typeFilterOptions={typeFilterOptions}
            onTypeFilterChange={setTypeFilter}
            onEdit={setEditingLocation}
          />
        </ListBrowseTableSlot>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {filtered.length} / {locations.length} · {t("company.locations.count", { count: String(locations.length) })}
          </span>
          <Link href={Routes.company.legalEntities} className="ui-link">
            {t("company.addressesAndLocations.linkLegalEntities")}
          </Link>
        </div>
      </ListBrowsePageFrame>

      {createOpen ? (
        <LocationCreateDialog legalEntities={legalEntities} onClose={() => setCreateOpen(false)} />
      ) : null}

      {editingLocation ? (
        <LocationEditDialog
          location={editingLocation}
          legalEntities={legalEntities}
          onClose={() => setEditingLocation(null)}
        />
      ) : null}
    </>
  );
}

function LocationCreateDialog({
  legalEntities,
  onClose,
}: {
  legalEntities: LegalEntity[];
  onClose: () => void;
}) {
  const t = useT();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={formDialogContentClass} onClick={(e) => e.stopPropagation()}>
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <DialogTitle>{t("org.newLocation")}</DialogTitle>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </DialogHeader>
        <form action={createLocation} className={cn(formDialogFormClass, "ui-form-grid")}>
          <ModalDialogBody variant="form">
            <CompanyFormField label={t("company.addressesAndLocations.table.name")} htmlFor="loc-create-name">
              <Input className="h-10" id="loc-create-name" name="name" required />
            </CompanyFormField>
            <CompanyFormField label={t("company.locationType.title")} htmlFor="loc-create-type">
              <NativeSelect className="h-10 w-full" id="loc-create-type" name="type">
                <option value="branch">{t("company.locationType.branch")}</option>
                <option value="office">{t("company.locationType.office")}</option>
                <option value="warehouse">{t("company.locationType.warehouse")}</option>
                <option value="project_site">{t("company.locationType.projectSite")}</option>
                <option value="other">{t("company.locationType.other")}</option>
              </NativeSelect>
            </CompanyFormField>
            <CompanyFormField label={t("company.locations.fields.locationCode")} htmlFor="loc-create-code">
              <Input className="h-10" id="loc-create-code" name="code" />
            </CompanyFormField>
            <CompanyFormField label={t("company.locations.fields.legalEntity")} htmlFor="loc-create-le">
              <NativeSelect className="h-10 w-full" id="loc-create-le" name="legal_entity_id">
                <option value="">—</option>
                {legalEntities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </NativeSelect>
              {legalEntities.length === 1 ? (
                <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("company.locations.legalEntity.autoSelectedHint")}</p>
              ) : null}
              {legalEntities.length > 1 ? (
                <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("company.locations.legalEntity.chooseHint")}</p>
              ) : null}
            </CompanyFormField>
            <CompanyFormField label={t("company.locations.placeholders.country")}>
              <CountryComboboxField
                name="country"
                defaultValue="DE"
                ariaLabel={t("company.locations.placeholders.country")}
              />
            </CompanyFormField>
            <CompanyFormField label={t("company.locations.placeholders.postalCode")} htmlFor="loc-create-plz">
              <Input className="h-10" id="loc-create-plz" name="postal_code" />
            </CompanyFormField>
            <CompanyFormField label={t("company.locations.placeholders.city")} htmlFor="loc-create-city">
              <Input className="h-10" id="loc-create-city" name="city" />
            </CompanyFormField>
            <CompanyFormField label={t("company.legalEntities.fields.street")} htmlFor="loc-create-street" span={2}>
              <Input className="h-10" id="loc-create-street" name="street" />
            </CompanyFormField>
            <CompanyFormField label={t("company.profile.hq.fields.houseNo")} htmlFor="loc-create-house">
              <Input className="h-10" id="loc-create-house" name="house_no" />
            </CompanyFormField>
          </ModalDialogBody>
          <DialogFooter className={cn(formDialogFooterClass, "md:col-span-2 sm:justify-start")}>
            <Button type="submit" size="sm">
              {t("org.createLocation")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LocationEditDialog({
  location,
  legalEntities,
  onClose,
}: {
  location: LocationRow;
  legalEntities: LegalEntity[];
  onClose: () => void;
}) {
  const t = useT();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={formDialogContentClass} onClick={(e) => e.stopPropagation()}>
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <DialogTitle>{t("company.addressesAndLocations.editSectionTitle")}</DialogTitle>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </DialogHeader>
        <form action={updateLocation} className={cn(formDialogFormClass, "ui-form-grid")}>
          <ModalDialogBody variant="form">
          <input type="hidden" name="id" value={location.id} />
          <input type="hidden" name="_type" value={location.type ?? ""} />
          <CompanyFormField label={t("company.addressesAndLocations.table.name")} span={2}>
            <Input className="h-10" name="name" defaultValue={location.name} required />
          </CompanyFormField>
          <CompanyFormField label={t("company.locations.fields.locationCode")}>
            <Input className="h-10" name="code" defaultValue={location.code ?? ""} />
          </CompanyFormField>
          <CompanyFormField label={t("company.locationType.title")}>
            <NativeSelect className="h-10 w-full" name="type" defaultValue={location.type ?? "branch"}>
              <option value="branch">{t("company.locationType.branch")}</option>
              <option value="office">{t("company.locationType.office")}</option>
              <option value="warehouse">{t("company.locationType.warehouse")}</option>
              <option value="project_site">{t("company.locationType.projectSite")}</option>
              <option value="other">{t("company.locationType.other")}</option>
            </NativeSelect>
          </CompanyFormField>
          <CompanyFormField label={t("company.locations.fields.legalEntity")}>
            <NativeSelect
              className="h-10 w-full"
              name="legal_entity_id"
              defaultValue={location.legal_entity_id ?? ""}
            >
              <option value="">—</option>
              {legalEntities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </CompanyFormField>
          <CompanyFormField label={t("company.locations.placeholders.country")}>
            <CountryComboboxField
              name="country"
              defaultValue={location.country ?? "DE"}
              ariaLabel={t("company.locations.placeholders.country")}
            />
          </CompanyFormField>
          <CompanyFormField label={t("company.locations.placeholders.postalCode")}>
            <Input className="h-10" name="postal_code" defaultValue={location.postal_code ?? ""} />
          </CompanyFormField>
          <CompanyFormField label={t("company.locations.placeholders.city")}>
            <Input className="h-10" name="city" defaultValue={location.city ?? ""} />
          </CompanyFormField>
          <CompanyFormField label={t("company.legalEntities.fields.street")} span={2}>
            <Input className="h-10" name="street" defaultValue={location.street ?? ""} />
          </CompanyFormField>
          <CompanyFormField label={t("company.profile.hq.fields.houseNo")}>
            <Input className="h-10" name="house_no" defaultValue={location.house_no ?? ""} />
          </CompanyFormField>
          </ModalDialogBody>
          <DialogFooter className={cn(formDialogFooterClass, "md:col-span-2 sm:justify-start")}>
            <Button type="submit" size="sm">
              {t("common.save")}
            </Button>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              formAction={deleteLocation}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              {t("common.delete")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
          </DialogFooter>
        </form>
        <div className="mt-4">
          <EntityNotesPanel entityType="site" entityId={location.id} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
