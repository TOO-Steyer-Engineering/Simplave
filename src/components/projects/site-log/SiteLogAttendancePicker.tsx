"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { SiteLogAttendeeOption } from "@/lib/projects/site-log-attendee-options";
import { cn } from "@/lib/utils";

export type SiteLogAttendanceSelection = {
  key: string;
  userId: string | null;
  displayName: string;
  isSelf?: boolean;
};

type Props = {
  value: SiteLogAttendanceSelection[];
  onChange: (value: SiteLogAttendanceSelection[]) => void;
  options: SiteLogAttendeeOption[];
  currentUserId?: string | null;
  className?: string;
};

function selectionKey(userId: string | null, displayName: string): string {
  return userId ?? `ext:${displayName.trim().toLowerCase()}`;
}

export function SiteLogAttendancePicker({
  value,
  onChange,
  options,
  currentUserId,
  className,
}: Props) {
  const t = useT();
  const [pickUserId, setPickUserId] = React.useState("");
  const [externalName, setExternalName] = React.useState("");

  const selectedUserIds = new Set(
    value.map((item) => item.userId).filter((id): id is string => Boolean(id))
  );
  const selectedKeys = new Set(value.map((item) => item.key));

  const availableOptions = options.filter((o) => !selectedUserIds.has(o.userId));

  function addSelection(item: SiteLogAttendanceSelection) {
    if (selectedKeys.has(item.key)) return;
    onChange([...value, item]);
  }

  function addPickedUser(userId: string) {
    if (!userId) return;
    const option = options.find((o) => o.userId === userId);
    if (!option) return;
    addSelection({
      key: selectionKey(option.userId, option.displayName),
      userId: option.userId,
      displayName: option.displayName,
      isSelf: option.userId === currentUserId,
    });
    setPickUserId("");
  }

  function addExternalParticipant() {
    const name = externalName.trim();
    if (!name) return;
    const key = selectionKey(null, name);
    if (selectedKeys.has(key)) {
      setExternalName("");
      return;
    }
    addSelection({ key, userId: null, displayName: name });
    setExternalName("");
  }

  function removeItem(key: string) {
    onChange(value.filter((item) => item.key !== key));
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex min-h-8 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1.5">
        {value.length === 0 ? (
          <span className="text-sm text-muted-foreground">
            {t("projects.siteLog.entries.attendanceEmpty")}
          </span>
        ) : (
          value.map((item) => (
            <Badge key={item.key} variant="secondary" className="max-w-full gap-1 pr-1">
              <span className="min-w-0 truncate">
                {item.isSelf
                  ? t("projects.siteLog.entries.attendanceSelf", { name: item.displayName })
                  : item.displayName}
              </span>
              <button
                type="button"
                className="rounded-full px-1 hover:bg-black/10"
                aria-label={t("projects.siteLog.entries.attendanceRemove")}
                onClick={() => removeItem(item.key)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <NativeSelect
          className="w-full min-w-0 flex-1"
          value={pickUserId}
          onChange={(e) => {
            const userId = e.target.value;
            setPickUserId(userId);
            if (userId) addPickedUser(userId);
          }}
        >
          <NativeSelectOption value="">
            {t("projects.siteLog.entries.attendanceAddPerson")}
          </NativeSelectOption>
          {availableOptions.map((o) => (
            <NativeSelectOption key={o.userId} value={o.userId}>
              {o.userId === currentUserId
                ? t("projects.siteLog.entries.attendanceSelf", { name: o.displayName })
                : o.displayName}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={!pickUserId}
          onClick={() => addPickedUser(pickUserId)}
        >
          <Plus className="size-3.5" aria-hidden />
          {t("projects.siteLog.entries.attendanceAdd")}
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          className="w-full min-w-0 flex-1"
          placeholder={t("projects.siteLog.entries.attendanceExternalPlaceholder")}
          value={externalName}
          onChange={(e) => setExternalName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addExternalParticipant();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={!externalName.trim()}
          onClick={addExternalParticipant}
        >
          <Plus className="size-3.5" aria-hidden />
          {t("projects.siteLog.entries.attendanceAddExternal")}
        </Button>
      </div>

      {options.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("projects.siteLog.entries.attendanceNoMembers")}
        </p>
      ) : availableOptions.length === 0 && value.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("projects.siteLog.entries.attendanceAllAdded")}
        </p>
      ) : null}
    </div>
  );
}

export function buildDefaultAttendanceSelection(
  currentUserId: string | null | undefined,
  options: SiteLogAttendeeOption[]
): SiteLogAttendanceSelection[] {
  if (!currentUserId) return [];
  const self = options.find((o) => o.userId === currentUserId);
  if (!self) return [];
  return [
    {
      key: selectionKey(self.userId, self.displayName),
      userId: self.userId,
      displayName: self.displayName,
      isSelf: true,
    },
  ];
}

export function toSiteLogAttendeeInput(
  selections: SiteLogAttendanceSelection[]
): Array<{ user_id: string | null; display_name: string }> {
  return selections.map((item) => ({
    user_id: item.userId,
    display_name: item.displayName,
  }));
}
