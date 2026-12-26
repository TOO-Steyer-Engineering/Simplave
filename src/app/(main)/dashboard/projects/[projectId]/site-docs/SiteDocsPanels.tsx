"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { SITE_MEASURE_STATUSES, type SiteMeasureStatus } from "@/lib/projects/site-docs";
import { cn } from "@/lib/utils";

import {
  addSiteArea,
  addSiteCategory,
  addSiteCompany,
  draftSiteHandover,
  draftSiteReport,
  getSiteDocLookups,
  getSiteHandover,
  listSiteHandovers,
  listSiteMeasures,
  listSiteReports,
  saveSiteHandover,
  saveSiteReport,
  setSiteMeasureStatus,
  type SiteHandover,
  type SiteMeasure,
  type SiteReport,
} from "./actions";

function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString();
}

function excerpt(body: string): string {
  const line = body
    .split("\n")
    .map((part) => part.trim())
    .find(Boolean);
  if (!line) return "";
  return line.length > 90 ? `${line.slice(0, 87)}…` : line;
}

function actionError(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

export function SiteDocsSetup({ projectId }: { projectId: string }) {
  const t = useT();
  const [area, setArea] = useState("");
  const [category, setCategory] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [pending, startTransition] = useTransition();

  function add(kind: "area" | "category" | "company") {
    startTransition(async () => {
      if (kind === "area") {
        await addSiteArea(projectId, area);
        setArea("");
      } else if (kind === "category") {
        await addSiteCategory(projectId, category);
        setCategory("");
      } else {
        await addSiteCompany(projectId, { companyName: company, role });
        setCompany("");
        setRole("");
      }
    });
  }

  return (
    <details className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3">
      <summary className="cursor-pointer text-sm font-medium">{t("siteDocs.setup")}</summary>
      <div className="mt-3 grid gap-2">
        <div className="flex gap-2">
          <Input value={area} placeholder={t("siteDocs.area")} onChange={(e) => setArea(e.target.value)} />
          <Button type="button" disabled={pending || !area.trim()} onClick={() => add("area")}>
            {t("siteDocs.add")}
          </Button>
        </div>
        <div className="flex gap-2">
          <Input
            value={category}
            placeholder={t("siteDocs.category")}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Button type="button" disabled={pending || !category.trim()} onClick={() => add("category")}>
            {t("siteDocs.add")}
          </Button>
        </div>
        <div className="flex gap-2">
          <Input
            value={company}
            placeholder={t("siteDocs.company")}
            onChange={(e) => setCompany(e.target.value)}
          />
          <Input value={role} placeholder={t("siteDocs.role")} onChange={(e) => setRole(e.target.value)} />
          <Button type="button" disabled={pending || !company.trim()} onClick={() => add("company")}>
            {t("siteDocs.add")}
          </Button>
        </div>
      </div>
    </details>
  );
}

export function SiteMeasuresPanel({
  projectId,
  showSetup = false,
}: {
  projectId: string;
  showSetup?: boolean;
}) {
  const t = useT();
  const [rows, setRows] = useState<SiteMeasure[]>([]);
  const [status, setStatus] = useState<SiteMeasureStatus | "all">("all");
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      setRows(await listSiteMeasures(projectId));
    });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const visible = status === "all" ? rows : rows.filter((row) => row.status === status);

  return (
    <div className="flex flex-col gap-3">
      {showSetup ? <SiteDocsSetup projectId={projectId} /> : null}
      <div className="flex gap-2 overflow-x-auto">
        <FilterChip active={status === "all"} label={t("siteDocs.all")} onClick={() => setStatus("all")} />
        {SITE_MEASURE_STATUSES.map((item) => (
          <FilterChip
            key={item}
            active={status === item}
            label={t(`siteDocs.status.${item}`)}
            onClick={() => setStatus(item)}
          />
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.measuresEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((row) => (
            <li
              key={row.id}
              className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3"
            >
              <p className="font-medium">{row.title}</p>
              <p className="text-sm text-[var(--shell-text-secondary)]">
                {[row.assignee_name, row.due_on, t(`siteDocs.priority.${row.priority}`)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {SITE_MEASURE_STATUSES.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    size="xs"
                    variant={row.status === item ? "default" : "outline"}
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        await setSiteMeasureStatus(projectId, row.id, item);
                        load();
                      })
                    }
                  >
                    {t(`siteDocs.status.${item}`)}
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        "min-h-11 shrink-0 rounded-[5px] px-3 text-sm",
        active
          ? "bg-[var(--theme-brand-primary)] text-[var(--fg-on-accent)]"
          : "border border-[var(--shell-border-subtle)]",
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function SiteHandoversPanel({ projectId }: { projectId: string }) {
  const t = useT();
  const [rows, setRows] = useState<SiteHandover[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function loadList() {
    setRows(await listSiteHandovers(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    void listSiteHandovers(projectId)
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice(actionError(error, t("siteDocs.saveFailed")));
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, t]);

  async function openExisting(logDate: string) {
    setNotice(null);
    setPending(true);
    try {
      const existing = await getSiteHandover(projectId, logDate);
      setEditing(logDate);
      setBody(existing?.body ?? "");
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  async function startNew() {
    const logDate = todayIso();
    setNotice(null);
    setPending(true);
    try {
      const existing = await getSiteHandover(projectId, logDate);
      setEditing(logDate);
      setBody(existing?.body || (await draftSiteHandover(projectId, logDate)));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  async function fillFromDiary() {
    if (!editing) return;
    setPending(true);
    setNotice(null);
    try {
      setBody(await draftSiteHandover(projectId, editing));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  async function save() {
    if (!editing) return;
    setPending(true);
    setNotice(null);
    try {
      await saveSiteHandover(projectId, editing, body);
      await loadList();
      setNotice(t("siteDocs.saved"));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  if (editing) {
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className="min-h-11 self-start text-sm text-[var(--shell-text-secondary)]"
          onClick={() => {
            setEditing(null);
            setNotice(null);
          }}
        >
          {t("siteDocs.backToList")}
        </button>
        <label className="text-sm text-[var(--shell-text-secondary)]">
          {t("siteDocs.date")}
          <Input
            type="date"
            value={editing}
            onChange={(event) => {
              const next = event.target.value;
              if (!next) return;
              void openExisting(next);
            }}
          />
        </label>
        <Textarea value={body} rows={10} onChange={(event) => setBody(event.target.value)} />
        {notice ? <p className="text-sm text-[var(--shell-text-secondary)]">{notice}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={() => void fillFromDiary()}>
            {t("siteDocs.fromDiary")}
          </Button>
          <Button type="button" disabled={pending || !body.trim()} onClick={() => void save()}>
            {t("siteDocs.save")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" className="self-start" disabled={pending} onClick={() => void startNew()}>
        {t("siteDocs.newHandover")}
      </Button>
      {notice ? <p className="text-sm text-[var(--shell-text-secondary)]">{notice}</p> : null}
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.handoversEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="flex min-h-11 w-full flex-col items-start rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 py-2 text-left"
                onClick={() => void openExisting(row.log_date)}
              >
                <span className="font-medium">{formatDay(row.log_date)}</span>
                <span className="text-sm text-[var(--shell-text-secondary)]">
                  {excerpt(row.body) || t("siteDocs.open")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SiteReportsPanel({ projectId }: { projectId: string }) {
  const t = useT();
  const [rows, setRows] = useState<SiteReport[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<SiteReport["status"]>("draft");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function loadList() {
    setRows(await listSiteReports(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    void listSiteReports(projectId)
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice(actionError(error, t("siteDocs.saveFailed")));
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, t]);

  function openRow(row: SiteReport) {
    setNotice(null);
    setEditing(row.log_date);
    setBody(row.body);
    setStatus(row.status);
  }

  async function startNew() {
    const logDate = todayIso();
    setNotice(null);
    setPending(true);
    try {
      const existing = rows.find((row) => row.log_date === logDate);
      setEditing(logDate);
      setStatus(existing?.status ?? "draft");
      setBody(existing?.body || (await draftSiteReport(projectId, logDate)));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  async function fillFromDiary() {
    if (!editing) return;
    setPending(true);
    setNotice(null);
    try {
      setBody(await draftSiteReport(projectId, editing));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  async function save(nextStatus: SiteReport["status"]) {
    if (!editing) return;
    setPending(true);
    setNotice(null);
    try {
      await saveSiteReport(projectId, editing, { body, status: nextStatus });
      setStatus(nextStatus);
      await loadList();
      setNotice(t("siteDocs.saved"));
    } catch (error) {
      setNotice(actionError(error, t("siteDocs.saveFailed")));
    } finally {
      setPending(false);
    }
  }

  if (editing) {
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className="min-h-11 self-start text-sm text-[var(--shell-text-secondary)]"
          onClick={() => {
            setEditing(null);
            setNotice(null);
          }}
        >
          {t("siteDocs.backToList")}
        </button>
        <label className="text-sm text-[var(--shell-text-secondary)]">
          {t("siteDocs.date")}
          <Input
            type="date"
            value={editing}
            onChange={(event) => {
              const next = event.target.value;
              if (!next) return;
              const known = rows.find((row) => row.log_date === next);
              setEditing(next);
              setBody(known?.body ?? "");
              setStatus(known?.status ?? "draft");
              setNotice(null);
            }}
          />
        </label>
        <p className="text-sm text-[var(--shell-text-secondary)]">
          {t(`siteDocs.reportStatus.${status}`)}
        </p>
        <Textarea value={body} rows={10} onChange={(event) => setBody(event.target.value)} />
        {notice ? <p className="text-sm text-[var(--shell-text-secondary)]">{notice}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={() => void fillFromDiary()}>
            {t("siteDocs.fromDiary")}
          </Button>
          <Button type="button" variant="outline" disabled={pending || !body.trim()} onClick={() => void save("draft")}>
            {t("siteDocs.saveDraft")}
          </Button>
          <Button type="button" disabled={pending || !body.trim()} onClick={() => void save("final")}>
            {t("siteDocs.saveFinal")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" className="self-start" disabled={pending} onClick={() => void startNew()}>
        {t("siteDocs.newReport")}
      </Button>
      {notice ? <p className="text-sm text-[var(--shell-text-secondary)]">{notice}</p> : null}
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.reportsEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 py-2 text-left"
                onClick={() => openRow(row)}
              >
                <span className="min-w-0">
                  <span className="block font-medium">{formatDay(row.log_date)}</span>
                  <span className="block truncate text-sm text-[var(--shell-text-secondary)]">
                    {excerpt(row.body) || t("siteDocs.open")}
                  </span>
                </span>
                <span className="shrink-0 text-sm">{t(`siteDocs.reportStatus.${row.status}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function useSiteDocLookups(projectId: string) {
  const [lookups, setLookups] = useState<Awaited<ReturnType<typeof getSiteDocLookups>> | null>(null);
  useEffect(() => {
    let cancelled = false;
    void getSiteDocLookups(projectId).then((next) => {
      if (!cancelled) setLookups(next);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);
  return lookups;
}
