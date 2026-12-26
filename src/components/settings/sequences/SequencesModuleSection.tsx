import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { buildSequencePreview } from "@/lib/sequences/preview";
import type { SequenceRow } from "@/lib/sequences/sequence-form-types";
export type { SequenceRow };

type SearchState = { ok?: string; error?: string };

type Props = {
  title: string;
  description: string;
  searchParams: SearchState;
  scope: { mode: string } | null;
  sequences: SequenceRow[];
  /** When true, name cells link to edit; when false, plain text. Create button is always shown. */
  canConfigure: boolean;
  newHref: string;
  editHref: (id: string) => string;
  t: (key: string) => string;
};

export function SequencesModuleSection({
  title,
  description,
  searchParams: params,
  scope,
  sequences,
  canConfigure,
  newHref,
  editHref,
  t,
}: Props) {
  const modeLabels: Record<string, string> = {
    tenant_global: t("financeSequences.tenantGlobal"),
    per_site: t("financeSequences.perSite"),
  };

  const typeLabel = (type: string) => {
    const k = `sequencesTypes.${type}`;
    const lbl = t(k);
    return lbl === k ? type : lbl;
  };

  return (
    <TreePageMain>
      {params.ok === "created" || params.ok === "updated" ? (
        <TreePageSection>
          <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
            {params.ok === "created" ? t("financeSequences.savedCreated") : t("financeSequences.savedUpdated")}
          </div>
        </TreePageSection>
      ) : null}

      {params.error ? (
        <TreePageSection>
          <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
            {params.error === "forbidden"
              ? t("financeSequences.errorForbidden")
              : params.error === "name_required"
                ? t("financeSequences.errorNameRequired")
                : params.error === "invalid_type"
                  ? t("financeSequences.errorInvalidType")
                  : decodeURIComponent(params.error)}
          </div>
        </TreePageSection>
      ) : null}

      <TreePageHeader
        title={title}
        description={description}
        actions={
          <Button variant="default" size="sm" nativeButton={false} render={<Link href={newHref} />}>
            + {t("financeSequences.newSequence")}
          </Button>
        }
      />

      <TreePageSection>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4 text-sm">
          <div className="mb-1 font-medium text-[var(--shell-text-primary)]">{t("financeSequences.scopeMode")}</div>
          <p className="text-[var(--shell-text-secondary)]">
            {scope ? (modeLabels[scope.mode] ?? scope.mode) : t("common.noData")}
          </p>
        </div>
      </TreePageSection>

      <TreePageSection title={t("financeSequences.title")} variant="structured" className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b bg-[var(--color-neutral-100)] text-left text-xs font-medium text-[var(--shell-text-secondary)]">
            <tr>
              <th className="px-4 py-3">{t("common.type")}</th>
              <th className="px-4 py-3">{t("financeSequences.listCol.label")}</th>
              <th className="px-4 py-3">{t("financeSequences.prefix")}</th>
              <th className="px-4 py-3">{t("financeSequences.separator")}</th>
              <th className="px-4 py-3">{t("financeSequences.padding")}</th>
              <th className="px-4 py-3">{t("financeSequences.resetPolicy")}</th>
              <th className="px-4 py-3">{t("financeSequences.nextValue")}</th>
              <th className="px-4 py-3">{t("financeSequences.preview")}</th>
              <th className="px-4 py-3">{t("common.active")}</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-gray-700">
            {sequences.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-[var(--shell-text-muted)]">
                  {t("common.noData")}
                </td>
              </tr>
            )}
            {sequences.map((seq) => (
              <tr key={seq.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800/50">
                <td className="px-4 py-3">
                  <span className="inline-block rounded bg-[color-mix(in_srgb,var(--theme-brand-secondary)_24%,var(--shell-muted-bg))] px-2 py-0.5 text-xs font-medium text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)] dark:text-[var(--theme-badge-soft-text)]">
                    {typeLabel(seq.type)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {canConfigure ? (
                    <Link
                      href={editHref(seq.id)}
                      className="font-medium text-[var(--theme-link)] hover:underline"
                    >
                      {seq.name}
                    </Link>
                  ) : (
                    <span>{seq.name}</span>
                  )}
                  {seq.description ? (
                    <div className="text-xs text-[var(--shell-text-muted)]">{seq.description}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{seq.format_prefix || "—"}</td>
                <td className="px-4 py-3 font-mono text-xs">{seq.format_infix || "—"}</td>
                <td className="px-4 py-3 text-center">{seq.padding}</td>
                <td className="px-4 py-3 text-xs">
                  {seq.reset_policy === "yearly"
                    ? `${t("financeSequences.resetYearly")}${seq.year ? ` (${seq.year})` : ""}`
                    : t("financeSequences.resetNever")}
                </td>
                <td className="px-4 py-3 text-center font-mono">{seq.next_value}</td>
                <td className="px-4 py-3 font-mono text-xs text-[var(--shell-text-secondary)]">
                  {buildSequencePreview({
                    format_prefix: seq.format_prefix,
                    format_infix: seq.format_infix,
                    padding: seq.padding,
                    next_value: seq.next_value,
                    year: seq.year,
                  })}
                </td>
                <td className="px-4 py-3">
                  {seq.is_active ? (
                    <span className="ui-status ui-status--ok">
                      {t("common.active")}
                    </span>
                  ) : (
                    <span className="ui-status ui-status--neutral">
                      {t("common.inactive")}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TreePageSection>

      <p className="text-xs text-[var(--shell-text-muted)]">
        {sequences.length} {t("financeSequences.title")}
      </p>
    </TreePageMain>
  );
}
