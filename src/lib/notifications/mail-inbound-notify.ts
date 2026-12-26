export function shouldNotifyInboundMail(input: {
  isNew: boolean;
  direction: string;
  folderRole: string;
}): boolean {
  return input.isNew && input.direction === "inbound" && input.folderRole === "inbox";
}

export function resolveMailAccountNotifyUserIds(input: {
  createdBy: string | null;
  shareWithAllUsers: boolean;
  memberUserIds: string[];
  mailPermissionUserIds: string[];
}): string[] {
  if (input.shareWithAllUsers) {
    return [...new Set(input.mailPermissionUserIds)];
  }
  const acl = new Set<string>();
  if (input.createdBy) acl.add(input.createdBy);
  for (const id of input.memberUserIds) acl.add(id);
  return input.mailPermissionUserIds.filter((id) => acl.has(id));
}

export function mailNotificationCopy(input: { from: string | null; subject: string | null }): {
  title: string;
  body: string;
} {
  const from = input.from?.trim() || "Unbekannt";
  const subject = input.subject?.trim() || "(kein Betreff)";
  return {
    title: "Neue E-Mail",
    body: `Von ${from}: ${subject}`,
  };
}
