import path from "node:path";

/** ERP-Schema-Quelle im Repo (Migrationen, Seeds). */
export const REPO_DATABASE_DIR = path.join(process.cwd(), "database");

export const REPO_DATABASE_MIGRATIONS_DIR = path.join(REPO_DATABASE_DIR, "migrations");

/** Historische SQL-Dateien nach einem Schema-Squash. Der Installer liest diesen Ordner nicht. */
export const REPO_DATABASE_MIGRATIONS_ARCHIVE_DIR = path.join(
  REPO_DATABASE_DIR,
  "migrations_archive",
);
