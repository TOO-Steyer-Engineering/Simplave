export const HR_ASSETS_BROWSE_COL_WIDTHS = {
  assetNumber: 120,
  category: 140,
  name: 200,
  serialNumber: 130,
  status: 110,
  assignedTo: 160,
  purchaseDate: 110,
  warrantyUntil: 110,
  purchasePrice: 110,
  actions: 120,
} as const;

export const HR_ASSETS_BROWSE_COL_MIN_WIDTHS = {
  assetNumber: 90,
  category: 100,
  name: 120,
  serialNumber: 90,
  status: 90,
  assignedTo: 100,
  purchaseDate: 90,
  warrantyUntil: 90,
  purchasePrice: 90,
  actions: 90,
} as const;

export type HrAssetsBrowseColumnId = keyof typeof HR_ASSETS_BROWSE_COL_WIDTHS;

export const HR_ASSET_STATUS_VALUES = [
  "AVAILABLE",
  "ASSIGNED",
  "MAINTENANCE",
  "DISPOSED",
  "LOST",
] as const;

export type HrAssetStatus = (typeof HR_ASSET_STATUS_VALUES)[number];
