"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MailShareRole } from "@/lib/mail/types";

export type MailAccessMember = {
  userId: string;
  role: MailShareRole;
  displayName: string | null;
  email: string | null;
};

export type MailAccessCandidate = {
  id: string;
  displayName: string | null;
  email: string | null;
};

export function MailAccountAccessFields({
  shareWithAllUsers,
  shareWithAllRole,
  connectedByName,
  members,
  candidates,
  onShareWithAllUsers,
  onShareWithAllRole,
  onMembersChange,
  t,
}: {
  shareWithAllUsers: boolean;
  shareWithAllRole: MailShareRole;
  connectedByName: string | null;
  members: MailAccessMember[];
  candidates: MailAccessCandidate[];
  onShareWithAllUsers: (value: boolean) => void;
  onShareWithAllRole: (value: MailShareRole) => void;
  onMembersChange: (members: MailAccessMember[]) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const available = candidates.filter((c) => !members.some((m) => m.userId === c.id));
  const labelFor = (name: string | null, email: string | null) => name || email || "—";

  return (
    <div className="space-y-4 border-t pt-4">
      <p className="text-sm font-medium">{t("mail.settings.access")}</p>
      {connectedByName ? (
        <p className="text-sm text-muted-foreground">
          {t("mail.settings.connectedBy")}: {connectedByName} · {t("mail.settings.roleMember")}
        </p>
      ) : null}
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={shareWithAllUsers} onCheckedChange={onShareWithAllUsers} />
        {t("mail.settings.shareWithAll")}
      </label>
      <div className="space-y-1.5">
        <Label>{t("mail.settings.shareWithAllRole")}</Label>
        <NativeSelect
          value={shareWithAllRole}
          onChange={(e) => onShareWithAllRole(e.target.value === "member" ? "member" : "reader")}
        >
          <option value="reader">{t("mail.settings.roleReader")}</option>
          <option value="member">{t("mail.settings.roleMember")}</option>
        </NativeSelect>
      </div>
      <div className="space-y-2">
        <Label>{shareWithAllUsers ? t("mail.settings.accessExceptions") : t("mail.settings.accessMembers")}</Label>
        {members.map((member) => (
          <div key={member.userId} className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm">
              {labelFor(member.displayName, member.email)}
            </span>
            <NativeSelect
              className="w-auto"
              value={member.role}
              onChange={(e) => {
                const role = e.target.value === "member" ? "member" : "reader";
                onMembersChange(members.map((row) => (row.userId === member.userId ? { ...row, role } : row)));
              }}
            >
              <option value="reader">{t("mail.settings.roleReader")}</option>
              <option value="member">{t("mail.settings.roleMember")}</option>
            </NativeSelect>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onMembersChange(members.filter((row) => row.userId !== member.userId))}
            >
              {t("common.delete")}
            </Button>
          </div>
        ))}
        {available.length > 0 ? (
          <NativeSelect
            value=""
            onChange={(e) => {
              const id = e.target.value;
              const candidate = available.find((c) => c.id === id);
              if (!candidate) return;
              onMembersChange([
                ...members,
                {
                  userId: candidate.id,
                  role: shareWithAllRole === "reader" ? "member" : "reader",
                  displayName: candidate.displayName,
                  email: candidate.email,
                },
              ]);
            }}
          >
            <option value="">{t("mail.settings.addPerson")}</option>
            {available.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {labelFor(candidate.displayName, candidate.email)}
              </option>
            ))}
          </NativeSelect>
        ) : null}
      </div>
    </div>
  );
}
