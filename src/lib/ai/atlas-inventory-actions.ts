import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";

export function everydayInventoryActions(): AtlasBriefingAction[] {
  return [
    {
      id: "inventory-article-create",
      label: "Artikel anlegen",
      followUp: {
        kind: "open_dialog",
        label: "Artikel anlegen",
        dialogId: "inventory_article_create",
      },
    },
    {
      id: "inventory-movement-create",
      label: "Lagerbewegung",
      followUp: {
        kind: "open_dialog",
        label: "Lagerbewegung",
        dialogId: "inventory_movement_create",
      },
    },
  ];
}
