"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addCollectionShare,
  removeCollectionShare,
  searchCollectionShareCandidates,
} from "@/app/(main)/dashboard/collections/actions";
import { Button } from "@/components/ui/button";
import {
  LINK_PICKER_FIELD_CLASS,
  LinkPickerPopover,
} from "@/components/ui/link-picker-popover";
import { useT } from "@/i18n/useT";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";
import type { CollectionMemberDisplay } from "@/lib/work-collections/load-hub";
import type { CollectionGranteeType } from "@/lib/work-collections/types";

type Props = {
  collectionId: string;
  members: CollectionMemberDisplay[];
  canMutate: boolean;
};

const EVERYONE_ID = "__everyone__";

function memberTypeLabel(
  t: (key: string) => string,
  member: CollectionMemberDisplay,
): string {
  if (member.granteeType === "everyone") {
    return t("collections.memberTypes.everyone");
  }
  const typeLabel = t(`collections.memberTypes.${member.granteeType}`);
  return `${typeLabel}: ${member.label}`;
}

function CollectionMemberPicker({
  collectionId,
  members,
  disabled,
}: {
  collectionId: string;
  members: CollectionMemberDisplay[];
  disabled?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [granteeType, setGranteeType] = useState<CollectionGranteeType>("user");
  const [permission, setPermission] = useState<"read" | "write">("write");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ id: string; label: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const hasEveryone = members.some((member) => member.granteeType === "everyone");
  const existingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const member of members) {
      if (member.granteeType === "everyone") ids.add(EVERYONE_ID);
      else if (member.granteeId) ids.add(`${member.granteeType}:${member.granteeId}`);
    }
    return ids;
  }, [members]);

  const typeOptions = useMemo(() => {
    const options = [
      { value: "user", label: t("collections.memberTypes.user") },
      { value: "role", label: t("collections.memberTypes.role") },
      { value: "department", label: t("collections.memberTypes.department") },
    ];
    if (!hasEveryone) {
      options.push({ value: "everyone", label: t("collections.memberTypes.everyone") });
    }
    return options;
  }, [hasEveryone, t]);

  useEffect(() => {
    if (!pickerOpen) return;
    if (granteeType === "everyone") {
      setResults([{ id: EVERYONE_ID, label: t("collections.addEveryone") }]);
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      startTransition(() => {
        void searchCollectionShareCandidates({ granteeType, query }).then((result) => {
          if (!result.ok) {
            setError(collectionsErrorMessage(t, result.error));
            setResults([]);
            return;
          }
          setError(null);
          setResults(
            result.items
              .filter((item) => !existingIds.has(`${granteeType}:${item.id}`))
              .map((item) => ({
                id: item.id,
                label: item.title.trim() || item.id,
              })),
          );
        });
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [existingIds, granteeType, pickerOpen, query, t]);

  const addShare = (id: string) => {
    const nextType: CollectionGranteeType = id === EVERYONE_ID ? "everyone" : granteeType;
    startTransition(() => {
      void addCollectionShare({
        collectionId,
        granteeType: nextType,
        granteeId: nextType === "everyone" ? null : id,
        permission: nextType === "everyone" ? "read" : permission,
      }).then((result) => {
        if (!result.ok) {
          setError(collectionsErrorMessage(t, result.error));
          return;
        }
        setPickerOpen(false);
        setQuery("");
        setError(null);
        router.refresh();
      });
    });
  };

  return (
    <div className="inline-flex flex-col gap-1">
      <LinkPickerPopover
        open={pickerOpen}
        onOpenChange={(next) => {
          setPickerOpen(next);
          if (!next) {
            setQuery("");
            setError(null);
            setGranteeType("user");
            setPermission("write");
          }
        }}
        triggerLabel={t("collections.addMember")}
        triggerSize="sm"
        align="end"
        triggerDisabled={disabled || pending}
        typeAriaLabel={t("collections.members")}
        typeValue={granteeType}
        onTypeChange={(value) => {
          if (value === "user" || value === "role" || value === "department" || value === "everyone") {
            setGranteeType(value);
            setResults([]);
          }
        }}
        typeOptions={typeOptions}
        extraHeader={
          granteeType === "everyone" ? null : (
            <select
              aria-label={`${t("collections.memberPermission.read")} / ${t("collections.memberPermission.write")}`}
              className={LINK_PICKER_FIELD_CLASS}
              value={permission}
              onChange={(event) =>
                setPermission(event.target.value === "write" ? "write" : "read")
              }
            >
              <option value="read">{t("collections.memberPermission.read")}</option>
              <option value="write">{t("collections.memberPermission.write")}</option>
            </select>
          )
        }
        hideSearch={granteeType === "everyone"}
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder={t("notes.links.searchPlaceholder")}
        results={results}
        onSelectResult={addShare}
        emptyLabel={t("notes.links.noResults")}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CollectionMembersPanel({ collectionId, members, canMutate }: Props) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const removeMember = (memberRowId: string) => {
    startTransition(() => {
      void removeCollectionShare({ collectionId, memberRowId }).then((result) => {
        if (!result.ok) {
          setError(collectionsErrorMessage(t, result.error));
          return;
        }
        setError(null);
        router.refresh();
      });
    });
  };

  return (
    <section className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[var(--shell-text-primary)]">
          {t("collections.members")}
        </h2>
        {canMutate ? (
          <CollectionMemberPicker
            collectionId={collectionId}
            members={members}
            disabled={pending}
          />
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {members.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("collections.emptyMembers")}</p>
      ) : (
        <ul className="space-y-1">
          {members.map((member) => (
            <li
              key={member.memberRowId}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm"
            >
              <span className="min-w-0 truncate text-[var(--shell-text-primary)]">
                {memberTypeLabel(t, member)}
                {member.isOwner ? ` (${t("collections.memberTypes.owner")})` : ""}
                {" · "}
                {t(`collections.memberPermission.${member.permission}`)}
              </span>
              {canMutate && !member.isOwner ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => removeMember(member.memberRowId)}
                >
                  {t("collections.removeMember")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
