export type SaveDatabaseConfigState = {
  status: "idle" | "success" | "warning" | "error";
  message: string | null;
  savedConfig: boolean;
};

export const initialSaveDatabaseConfigState: SaveDatabaseConfigState = {
  status: "idle",
  message: null,
  savedConfig: false,
};
