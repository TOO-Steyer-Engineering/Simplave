"use client";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  DOCUMENT_REFERENCE_ENTITY_TYPES,
  isDocumentReferenceEntityType,
} from "@/lib/documents/platform-phase2";
import type { DocumentReferenceEntityType } from "@/lib/documents/platform-phase2";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import { PlatformCurrentFileAttachmentSurface } from "@/components/documents/PlatformCurrentFileAttachmentSurface";
import type { DocumentDetailCurrentFileSectionState } from "@/lib/documents/document-detail-current-file";
import {
  addDocumentSecondaryLink,
  getDocumentLinkCandidates,
  removeDocumentSecondaryLink,
  setDocumentPrimaryContext,
  upsertDocumentValidatedFact,
} from "../actions";

export type DocumentDetailRow = {
  id: string;
  title: string;
  status: string;
  primary_entity_type: string;
  primary_entity_id: string | null;
  created_at: string;
  /** Anzeige-Label für den Primärkontext (Server-Lookup). */
  primaryRecordLabel?: string | null;
};

export type SecondaryLinkRow = {
  id: string;
  referenced_entity_type: string;
  referenced_entity_id: string;
  displayLabel?: string | null;
};

export type ValidatedFactRow = {
  id: string;
  field_key: string;
  value_json: unknown;
  validated_at: string;
};

function translateLinkErrorKey(
  t: (key: string) => string,
  key: string
): string {
  const k = `documentsPlatform.detail.linkError.${key}`;
  const out = t(k);
  return out === k ? key : out;
}

function translateFileAvailability(
  t: (key: string) => string,
  status: AttachmentViewModel["availabilityStatus"]
): string {
  const k = `documentsPlatform.detail.fileAvailability.${status}`;
  const out = t(k);
  return out === k ? status : out;
}

function GuidedContextLinkFields({
  idPrefix,
  initialEntityType,
  initialEntityId,
  initialRecordLabel,
  /** Nur für Primär: Typ der gespeicherten Zeile — Merge nur wenn Dropdown auf denselben Typ steht. */
  mergeEntityType,
  saveLabel,
  onSubmit,
  pending,
}: {
  idPrefix: string;
  initialEntityType: string;
  initialEntityId: string | null;
  initialRecordLabel: string | null;
  mergeEntityType?: string | null;
  saveLabel: string;
  onSubmit: (entityType: string, entityId: string) => Promise<void>;
  pending: boolean;
}) {
  const { t } = useI18n();
  const [entityType, setEntityType] = useState(initialEntityType);
  const [entityId, setEntityId] = useState(initialEntityId ?? "");
  const [items, setItems] = useState<{ id: string; label: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!DOCUMENT_REFERENCE_ENTITY_TYPES.includes(entityType as DocumentReferenceEntityType)) {
      setItems([]);
      return;
    }
    setLoading(true);
    getDocumentLinkCandidates(entityType).then((r) => {
      if (cancelled) return;
      setLoading(false);
      if (r.ok) {
        let list = r.items;
        const canMerge =
          mergeEntityType &&
          entityType === mergeEntityType &&
          initialEntityId &&
          initialRecordLabel &&
          !list.some((x) => x.id === initialEntityId);
        if (canMerge) {
          list = [{ id: initialEntityId, label: initialRecordLabel }, ...list];
        }
        setItems(list);
      } else {
        setItems([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [entityType, initialEntityId, initialRecordLabel, mergeEntityType]);

  return (
    <form
      className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit(entityType, entityId);
      }}
    >
      <label className="flex flex-col gap-1 text-xs text-[var(--shell-text-secondary)]">
        <span>{t("documentsPlatform.detail.contextCategoryLabel")}</span>
        <NativeSelect
          id={`${idPrefix}-type`}
          value={entityType}
          disabled={pending}
          className="min-w-[12rem]"
          onChange={(e) => {
            setEntityType(e.target.value);
            setEntityId("");
          }}
        >
          {DOCUMENT_REFERENCE_ENTITY_TYPES.map((et) => (
            <option key={et} value={et}>
              {t(`documentsPlatform.entityTypes.${et}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="flex min-w-[14rem] flex-col gap-1 text-xs text-[var(--shell-text-secondary)]">
        <span>{t("documentsPlatform.detail.contextRecordLabel")}</span>
        <NativeSelect
          id={`${idPrefix}-record`}
          value={entityId}
          disabled={pending || loading}
          onChange={(e) => setEntityId(e.target.value)}
        >
          <option value="">{t("documentsPlatform.detail.selectRecordPlaceholder")}</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.label}
            </option>
          ))}
        </NativeSelect>
      </label>
      {loading ? (
        <p className="text-xs text-[var(--shell-text-muted)]">{t("documentsPlatform.detail.candidatesLoading")}</p>
      ) : items.length === 0 && !loading ? (
        <p className="text-xs text-[var(--status-warn-fg)]">{t("documentsPlatform.detail.candidatesEmpty")}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending || !entityId || loading}
        className="rounded bg-gray-800 px-3 py-1.5 text-xs text-white disabled:opacity-50 dark:bg-gray-200 dark:text-gray-900"
      >
        {saveLabel}
      </button>
    </form>
  );
}

export function DocumentDetailClient({
  document: doc,
  currentFileSection,
  links,
  facts,
  canManage,
}: {
  document: DocumentDetailRow;
  currentFileSection: DocumentDetailCurrentFileSectionState;
  links: SecondaryLinkRow[];
  facts: ValidatedFactRow[];
  canManage: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const canEditPrimary = canManage && doc.status !== "validated" && doc.status !== "archived";

  const defaultPrimaryType = isDocumentReferenceEntityType(doc.primary_entity_type)
    ? doc.primary_entity_type
    : DOCUMENT_REFERENCE_ENTITY_TYPES[0];

  const primaryTypeLabel =
    doc.primary_entity_type && doc.primary_entity_type !== "none"
      ? isDocumentReferenceEntityType(doc.primary_entity_type)
        ? t(`documentsPlatform.entityTypes.${doc.primary_entity_type}`)
        : doc.primary_entity_type
      : t("documentsPlatform.detail.primaryNone");

  return (
    <div className="space-y-8">
      {msg && <p className="text-sm text-[var(--status-warn-fg)]">{msg}</p>}

      <PlatformCurrentFileAttachmentSurface
        state={currentFileSection}
        sectionTitle={t("documentsPlatform.detail.fileSection")}
        unresolvedLabel={t("documentsPlatform.detail.fileReferenceUnresolved")}
        downloadLabel={t("documentsPlatform.detail.fileDownload")}
        previewLabel={t("documentsPlatform.detail.fileOpenPreview")}
        translateAvailability={(status) => translateFileAvailability(t, status)}
        viewerLabels={{
          panelTitle: t("documentsPlatform.detail.viewerPreviewTitle"),
          embedTitle: t("documentsPlatform.detail.viewerEmbedTitle"),
          unavailableInline: t("documentsPlatform.detail.viewerUnavailableInline"),
          noEmbedInline: t("documentsPlatform.detail.viewerNoEmbedInline"),
          openInOffice: t("office.open"),
          loading: t("office.loading"),
          loadError: t("office.loadError"),
        }}
      />

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("documentsPlatform.detail.primarySection")}
        </h2>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">
          <span className="font-medium text-[var(--shell-text-primary)]">{primaryTypeLabel}</span>
          {doc.primary_entity_id ? (
            <>
              {" — "}
              <span>{doc.primaryRecordLabel ?? t("documentsPlatform.detail.recordLabelPending")}</span>
            </>
          ) : null}
        </p>
        {canEditPrimary && (
          <GuidedContextLinkFields
            idPrefix="primary"
            initialEntityType={defaultPrimaryType}
            initialEntityId={doc.primary_entity_id}
            initialRecordLabel={doc.primaryRecordLabel ?? null}
            mergeEntityType={
              isDocumentReferenceEntityType(doc.primary_entity_type) ? doc.primary_entity_type : null
            }
            saveLabel={t("documentsPlatform.detail.primarySave")}
            pending={pending}
            onSubmit={async (entityType, entityId) => {
              setPending(true);
              const r = await setDocumentPrimaryContext(doc.id, entityType, entityId);
              setPending(false);
              if (r.ok) {
                setMsg(t("documentsPlatform.detail.primarySaved"));
                router.refresh();
              } else {
                setMsg(translateLinkErrorKey(t, r.error));
              }
            }}
          />
        )}
      </div>

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("documentsPlatform.detail.secondarySection")}
        </h2>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("documentsPlatform.detail.secondaryHint")}</p>
        {canManage && (
          <GuidedContextLinkFields
            idPrefix="secondary"
            initialEntityType={DOCUMENT_REFERENCE_ENTITY_TYPES[0]}
            initialEntityId={null}
            initialRecordLabel={null}
            saveLabel={t("documentsPlatform.detail.secondaryAdd")}
            pending={pending}
            onSubmit={async (entityType, entityId) => {
              setPending(true);
              const r = await addDocumentSecondaryLink(doc.id, entityType, entityId);
              setPending(false);
              if (r.ok) {
                setMsg(t("documentsPlatform.detail.secondaryAdded"));
                router.refresh();
              } else {
                setMsg(translateLinkErrorKey(t, r.error));
              }
            }}
          />
        )}
        <ul className="mt-3 divide-y divide-[var(--shell-border-subtle)] text-sm">
          {links.length === 0 ? (
            <li className="py-2 text-[var(--shell-text-muted)]">{t("documentsPlatform.detail.secondaryEmpty")}</li>
          ) : (
            links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {isDocumentReferenceEntityType(l.referenced_entity_type)
                    ? t(`documentsPlatform.entityTypes.${l.referenced_entity_type}`)
                    : l.referenced_entity_type}{" "}
                  — {l.displayLabel ?? t("documentsPlatform.detail.recordLabelPending")}
                </span>
                {canManage && (
                  <button
                    type="button"
                    className="text-xs text-[var(--status-bad-fg)] hover:underline"
                    disabled={pending}
                    onClick={async () => {
                      setPending(true);
                      const r = await removeDocumentSecondaryLink(l.id, doc.id);
                      setPending(false);
                      setMsg(r.ok ? t("documentsPlatform.detail.secondaryRemoved") : translateLinkErrorKey(t, r.error));
                      if (r.ok) router.refresh();
                    }}
                  >
                    {t("documentsPlatform.detail.secondaryRemove")}
                  </button>
                )}
              </li>
            ))
          )}
        </ul>
      </div>

      {doc.status === "validated" && (
        <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/40 p-4">
          <h2 className="text-sm font-semibold text-[var(--status-ok-fg)]">
            {t("documentsPlatform.detail.validatedFactsSection")}
          </h2>
          <p className="mt-1 text-xs text-[var(--status-ok-fg)]/90">
            {t("documentsPlatform.detail.validatedFactsHint")}
          </p>
          {canManage && (
            <form
              className="mt-3 space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const key = String(fd.get("fkey") ?? "").trim();
                const json = String(fd.get("fjson") ?? "").trim();
                setPending(true);
                const r = await upsertDocumentValidatedFact(doc.id, key, json);
                setPending(false);
                setMsg(r.ok ? t("documentsPlatform.detail.factSaved") : r.error);
                if (r.ok) {
                  (e.target as HTMLFormElement).reset();
                  router.refresh();
                }
              }}
            >
              <Input
                name="fkey"
                placeholder="field_key" className="block w-full max-w-md"
               />
              <Textarea
                name="fjson"
                placeholder='{"amount_minor":12345}'
                rows={3}
                className="block w-full max-w-md text-sm font-mono"
              />
              <button
                type="submit"
                disabled={pending}
                className={buttonClasses({ variant: "success", size: "sm" })}
              >
                {t("documentsPlatform.detail.factSave")}
              </button>
            </form>
          )}
          <ul className="mt-3 space-y-1 text-sm">
            {facts.map((f) => (
              <li key={f.id} className="font-mono text-xs break-all text-[var(--shell-text-primary)]">
                <span className="font-semibold">{f.field_key}</span>: {JSON.stringify(f.value_json)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p>
        <Link href={Routes.documentsPlatform.root} className="text-sm ui-link">
          {t("documentsPlatform.detail.backToList")}
        </Link>
      </p>
    </div>
  );
}
