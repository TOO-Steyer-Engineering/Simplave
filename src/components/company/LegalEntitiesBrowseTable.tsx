"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { Building2, Pencil, Star, Trash2 } from "lucide-react";
import type {
  LegalEntity,
  LegalFormCatalogItem,
} from "@/app/(main)/company/legal-entities/CompanyLegalEntitiesClient";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { useT } from "@/i18n/useT";
import { listBrowseTableColGroup, type ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { legalEntityRowActions } from "@/lib/company/primary-legal-entity-identity";
import { primaryStarClassName } from "@/lib/company/primary-star-class";
import { Routes } from "@/lib/routes";

export type LegalEntityBrowseColumnId =
  | "name"
  | "country"
  | "legalForm"
  | "registrationNo"
  | "vatId"
  | "city"
  | "status"
  | "actions";

function resolveLang(locale: string): string {
  if (locale.startsWith("de")) return "de";
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("fr")) return "fr";
  if (locale.startsWith("es")) return "es";
  if (locale.startsWith("it")) return "it";
  if (locale.startsWith("nl")) return "nl";
  if (locale.startsWith("pl")) return "pl";
  if (locale.startsWith("ru")) return "ru";
  return "en";
}

export function legalFormDisplay(
  entity: LegalEntity,
  legalForms: LegalFormCatalogItem[],
  locale: string,
): string {
  if (entity.legal_form_other?.trim()) return entity.legal_form_other.trim();
  if (!entity.legal_form_code) return "—";
  const lang = resolveLang(locale);
  const found = legalForms.find(
    (f) => f.code === entity.legal_form_code && f.country_code === entity.country,
  );
  return found ? ((found.label_i18n as Record<string, string>)[lang] ?? entity.legal_form_code) : entity.legal_form_code;
}

type Props = {
  entities: LegalEntity[];
  legalForms: LegalFormCatalogItem[];
  locale: string;
  emptyMessage: string;
  layout: ListBrowseTableLayout<LegalEntityBrowseColumnId>;
  nameFilter: string;
  onNameFilterChange: (value: string) => void;
  countryFilter: string;
  countryFilterOptions: { value: string; label: string }[];
  onCountryFilterChange: (value: string) => void;
  registrationFilter: string;
  onRegistrationFilterChange: (value: string) => void;
  statusFilter: string;
  statusFilterOptions: { value: string; label: string }[];
  onStatusFilterChange: (value: string) => void;
  pending?: boolean;
  onEdit: (entity: LegalEntity) => void;
  onDelete: (id: string) => void;
  onPromote: (id: string) => void;
};

export function LegalEntitiesBrowseTable({
  entities,
  legalForms,
  locale,
  emptyMessage,
  layout,
  nameFilter,
  onNameFilterChange,
  countryFilter,
  countryFilterOptions,
  onCountryFilterChange,
  registrationFilter,
  onRegistrationFilterChange,
  statusFilter,
  statusFilterOptions,
  onStatusFilterChange,
  pending = false,
  onEdit,
  onDelete,
  onPromote,
}: Props) {
  const t = useT();

  const resize = (id: LegalEntityBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as LegalEntityBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader
              title={t("company.legalEntities.fields.name")}
              sortable={false}
              filterActive={Boolean(nameFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={nameFilter}
                  onChange={onNameFilterChange}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          {layout.isColumnVisible("country") ? (
            <AppTableHead onResizeStart={resize("country")}>
              <AppTableColumnHeader
                title={t("company.legalEntities.fields.country")}
                sortable={false}
                filterValue={countryFilter}
                filterOptions={countryFilterOptions}
                onFilterChange={onCountryFilterChange}
                filterActive={Boolean(countryFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("legalForm") ? (
            <AppTableHead onResizeStart={resize("legalForm")}>
              <AppTableColumnHeader title={t("company.legalForm.title")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("registrationNo") ? (
            <AppTableHead onResizeStart={resize("registrationNo")}>
              <AppTableColumnHeader
                title={t("company.legalEntities.fields.registrationNo")}
                sortable={false}
                filterActive={Boolean(registrationFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={registrationFilter}
                    onChange={onRegistrationFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("vatId") ? (
            <AppTableHead onResizeStart={resize("vatId")}>
              <AppTableColumnHeader title={t("company.legalEntities.fields.vatId")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("city") ? (
            <AppTableHead onResizeStart={resize("city")}>
              <AppTableColumnHeader title={t("company.legalEntities.fields.city")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader
                title={t("common.status")}
                sortable={false}
                filterValue={statusFilter}
                filterOptions={statusFilterOptions}
                onFilterChange={onStatusFilterChange}
                filterActive={Boolean(statusFilter)}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {entities.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          entities.map((entity) => {
            const formLabel = legalFormDisplay(entity, legalForms, locale);
            const allowed = legalEntityRowActions(entity.is_primary);
            const rowActions: ListTableRowAction[] = [];
            if (allowed.includes("profile")) {
              rowActions.push({
                id: "profile",
                label: t("company.legalEntities.editInProfile"),
                icon: <Building2 className="size-4" aria-hidden />,
                onSelect: () => {
                  window.location.assign(Routes.company.profile);
                },
                disabled: pending,
              });
            }
            if (allowed.includes("edit")) {
              rowActions.push({
                id: "edit",
                label: t("common.edit"),
                icon: <Pencil className="size-4" aria-hidden />,
                onSelect: () => onEdit(entity),
                disabled: pending,
              });
            }
            if (allowed.includes("promote")) {
              rowActions.push({
                id: "promote",
                label: t("company.legalEntities.promoteToPrimary"),
                icon: (
                  <Star
                    className={primaryStarClassName(entity.is_primary)}
                    aria-hidden
                  />
                ),
                onSelect: () => onPromote(entity.id),
                disabled: pending,
              });
            }
            if (allowed.includes("delete")) {
              rowActions.push({
                id: "delete",
                label: t("common.delete"),
                icon: <Trash2 className="size-4" aria-hidden />,
                onSelect: () => onDelete(entity.id),
                variant: "destructive",
                separatorBefore: true,
                disabled: pending,
              });
            }

            return (
            <AppTableContextRow key={entity.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol()}>
                <span className="flex w-full min-w-0 items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate font-medium" title={entity.name}>
                    {entity.name}
                  </span>
                  {entity.is_primary ? (
                    <Badge variant="secondary" className="shrink-0 text-[0.65rem]">
                      {t("company.legalEntities.badgePrimary")}
                    </Badge>
                  ) : null}
                </span>
              </AppTableCell>
              {layout.isColumnVisible("country") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  <span className="ui-badge-brand-soft">{entity.country}</span>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("legalForm") ? (
                <AppTableCell className={listTableCellCol("", "muted")} title={formLabel}>
                  <span className="block truncate">{formLabel}</span>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("registrationNo") ? (
                <AppTableCell className={listTableCellCol("", "mono")}>
                  {entity.registration_no?.trim() ? entity.registration_no : "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("vatId") ? (
                <AppTableCell className={listTableCellCol("", "mono")}>
                  {entity.vat_id?.trim() ? entity.vat_id : "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("city") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  {entity.address_city?.trim() ? entity.address_city : "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  <Badge
                    variant={entityStatusBadgeVariant(entity.is_active ? "active" : "blocked")}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {entity.is_active ? t("common.active") : t("common.inactive")}
                  </Badge>
                </AppTableCell>
              ) : null}
              <AppTableCell className="py-2">
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {allowed.includes("profile") ? (
                    <ButtonLink
                      href={Routes.company.profile}
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("company.legalEntities.editInProfile")}
                      title={t("company.legalEntities.editInProfile")}
                    >
                      <Building2 className="size-4" aria-hidden />
                    </ButtonLink>
                  ) : null}
                  {allowed.includes("edit") ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(entity)}
                      disabled={pending}
                      aria-label={t("common.edit")}
                      title={t("common.edit")}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                  ) : null}
                  {allowed.includes("promote") ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onPromote(entity.id)}
                      disabled={pending}
                      aria-label={t("company.legalEntities.promoteToPrimary")}
                      title={t("company.legalEntities.promoteToPrimary")}
                    >
                      <Star
                        className={primaryStarClassName(entity.is_primary)}
                        aria-hidden
                      />
                    </Button>
                  ) : null}
                  {allowed.includes("delete") ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onDelete(entity.id)}
                      disabled={pending}
                      aria-label={t("common.delete")}
                      title={t("common.delete")}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
