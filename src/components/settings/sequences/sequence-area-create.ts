import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";

/** Page-local Erstellen-Eintrag für Nummernkreis-Listen (Admin-Hub + Settings). */
export const SEQUENCE_CREATE_ACTION: AreaCreateAction = {
  id: "company.sequence",
  areaKey: "company",
  labelKey: "financeSequences.newSequence",
  permissionAnyOf: [],
};
