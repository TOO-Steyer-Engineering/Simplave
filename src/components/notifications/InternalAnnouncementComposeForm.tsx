"use client";

import { useMemo, useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { sendInternalAnnouncement } from "@/app/(main)/dashboard/notifications/actions";
import {
  INTERNAL_ANNOUNCEMENT_BODY_MAX,
  INTERNAL_ANNOUNCEMENT_TITLE_MAX,
} from "@/lib/notifications/internal-announcement";
import { appToast } from "@/lib/ui/app-toast";
import {
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

type Props = {
  members: TenantTaskAssigneeOption[];
  onSent?: () => void;
  onCancel?: () => void;
};

function errorMessageKey(code: string): string {
  if (code === "title_required") return "dashboard.notifications.compose.errors.titleRequired";
  if (code === "recipients_required") return "dashboard.notifications.compose.errors.recipientsRequired";
  if (code === "invalid_link") return "dashboard.notifications.compose.errors.invalidLink";
  if (code === "forbidden") return "dashboard.notifications.compose.errors.forbidden";
  return "dashboard.notifications.compose.errors.failed";
}

export function InternalAnnouncementComposeForm({ members, onSent, onCancel }: Props) {
  const t = useT();
  const unnamed = t("dashboard.tasks.unnamedUser");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [allColleagues, setAllColleagues] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((member) => {
      const name = member.displayName.trim();
      const label = !name || isOpaqueUserIdLabel(name, member.userId) ? unnamed : name;
      if (!q) return true;
      return label.toLowerCase().includes(q);
    });
  }, [members, query, unnamed]);

  function memberLabel(member: TenantTaskAssigneeOption): string {
    const name = member.displayName.trim();
    if (!name || isOpaqueUserIdLabel(name, member.userId)) return unnamed;
    return name;
  }

  function toggleMember(userId: string, next: boolean) {
    setSelected((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(userId);
      else copy.delete(userId);
      return copy;
    });
  }

  function submit() {
    setFormError(null);
    startTransition(async () => {
      const result = await sendInternalAnnouncement({
        title,
        body,
        link,
        scope: allColleagues ? "tenant" : "selected",
        selectedUserIds: [...selected],
      });
      if (!result.ok) {
        setFormError(t(errorMessageKey(result.error)));
        return;
      }
      appToast.success(t("dashboard.notifications.compose.sent"), {
        description: t("dashboard.notifications.compose.sentCount", { count: result.sentCount }),
      });
      setTitle("");
      setBody("");
      setLink("");
      setSelected(new Set());
      setAllColleagues(false);
      onSent?.();
    });
  }

  const titleInvalid = formError === t("dashboard.notifications.compose.errors.titleRequired");
  const recipientsInvalid =
    formError === t("dashboard.notifications.compose.errors.recipientsRequired");
  const linkInvalid = formError === t("dashboard.notifications.compose.errors.invalidLink");

  return (
    <form
      className={formDialogFormClass}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <ModalDialogBody variant="form">
        <FieldGroup className="min-w-0 max-w-full">
          <Field data-invalid={titleInvalid || undefined}>
            <FieldLabel htmlFor="internal-announcement-title">
              {t("dashboard.notifications.compose.titleLabel")}
            </FieldLabel>
            <Input
              id="internal-announcement-title"
              value={title}
              maxLength={INTERNAL_ANNOUNCEMENT_TITLE_MAX}
              placeholder={t("dashboard.notifications.compose.titlePlaceholder")}
              aria-invalid={titleInvalid || undefined}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="internal-announcement-body">
              {t("dashboard.notifications.compose.bodyLabel")}
            </FieldLabel>
            <Textarea
              id="internal-announcement-body"
              value={body}
              maxLength={INTERNAL_ANNOUNCEMENT_BODY_MAX}
              placeholder={t("dashboard.notifications.compose.bodyPlaceholder")}
              className="min-h-24 min-w-0 max-w-full"
              onChange={(event) => setBody(event.target.value)}
            />
          </Field>
          <Field data-invalid={linkInvalid || undefined}>
            <FieldLabel htmlFor="internal-announcement-link">
              {t("dashboard.notifications.compose.linkLabel")}
            </FieldLabel>
            <FieldContent>
              <Input
                id="internal-announcement-link"
                value={link}
                placeholder={t("dashboard.notifications.compose.linkPlaceholder")}
                aria-invalid={linkInvalid || undefined}
                onChange={(event) => setLink(event.target.value)}
              />
              <FieldDescription>{t("dashboard.notifications.compose.linkHint")}</FieldDescription>
            </FieldContent>
          </Field>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="internal-announcement-all">
                {t("dashboard.notifications.compose.allColleagues")}
              </FieldLabel>
            </FieldContent>
            <Switch
              id="internal-announcement-all"
              checked={allColleagues}
              onCheckedChange={(checked) => setAllColleagues(Boolean(checked))}
            />
          </Field>
          {!allColleagues ? (
            <Field data-invalid={recipientsInvalid || undefined}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="internal-announcement-search">
                  {t("dashboard.notifications.compose.recipientsLabel")}
                </FieldLabel>
                <span className="text-xs text-muted-foreground">
                  {t("dashboard.notifications.compose.selectedCount", { count: selected.size })}
                </span>
              </div>
              <FieldContent>
                <Input
                  id="internal-announcement-search"
                  type="search"
                  value={query}
                  placeholder={t("dashboard.notifications.compose.recipientsSearch")}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <div className="h-52 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border">
                  {filtered.length === 0 ? (
                    <Empty className="min-h-52 border-0">
                      <EmptyHeader>
                        <EmptyTitle>{t("dashboard.notifications.compose.recipientsEmpty")}</EmptyTitle>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <div className="flex min-w-0 flex-col gap-0.5 p-1">
                      {filtered.map((member) => {
                        const label = memberLabel(member);
                        const checkboxId = `internal-announcement-member-${member.userId}`;
                        return (
                          <Field
                            key={member.userId}
                            orientation="horizontal"
                            className="min-w-0 rounded-lg px-2 py-1.5 hover:bg-muted"
                          >
                            <Checkbox
                              id={checkboxId}
                              checked={selected.has(member.userId)}
                              onCheckedChange={(value) =>
                                toggleMember(member.userId, value === true)
                              }
                            />
                            <FieldLabel htmlFor={checkboxId} className="min-w-0 flex-1 font-normal">
                              <span className="truncate">{label}</span>
                            </FieldLabel>
                          </Field>
                        );
                      })}
                    </div>
                  )}
                </div>
              </FieldContent>
            </Field>
          ) : null}
          {formError ? (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
        </FieldGroup>
      </ModalDialogBody>
      <DialogFooter className={formDialogFooterClass}>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {t("common.cancel")}
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {pending
            ? t("dashboard.notifications.compose.sending")
            : t("dashboard.notifications.compose.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
