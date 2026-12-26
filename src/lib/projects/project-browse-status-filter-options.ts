type Translate = (key: string) => string;

export function projectBrowseStatusFilterOptions(t: Translate) {
  return [
    { value: "", label: t("projects.list.statusAll") },
    { value: "ACTIVE", label: t("projects.list.filterActive") },
    { value: "COMPLETED", label: t("projects.list.statusCompleted") },
    { value: "ON_HOLD", label: t("projects.list.statusOnHold") },
    { value: "CANCELLED", label: t("projects.list.statusCancelled") },
  ];
}
