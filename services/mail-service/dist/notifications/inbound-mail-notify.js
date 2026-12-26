export function shouldNotifyInboundMail(input) {
    return input.isNew && input.direction === "inbound" && input.folderRole === "inbox";
}
export function resolveMailAccountNotifyUserIds(input) {
    if (input.shareWithAllUsers) {
        return [...new Set(input.mailPermissionUserIds)];
    }
    const acl = new Set();
    if (input.createdBy)
        acl.add(input.createdBy);
    for (const id of input.memberUserIds)
        acl.add(id);
    return input.mailPermissionUserIds.filter((id) => acl.has(id));
}
export function mailNotificationCopy(input) {
    const from = input.from?.trim() || "Unbekannt";
    const subject = input.subject?.trim() || "(kein Betreff)";
    return {
        title: "Neue E-Mail",
        body: `Von ${from}: ${subject}`,
    };
}
export async function notifyInboundMailReceived(client, input) {
    const { rows: accountRows } = await client.query(`SELECT created_by, share_with_all_users FROM mail.email_accounts WHERE id = $1`, [input.accountId]);
    const account = accountRows[0];
    if (!account)
        return 0;
    const { rows: memberRows } = await client.query(`SELECT user_id FROM mail.email_account_members WHERE account_id = $1`, [input.accountId]);
    const { rows: permRows } = await client.query(`SELECT DISTINCT ur.user_id
       FROM public.user_roles ur
       JOIN public.role_permissions rp ON rp.role_id = ur.role_id
       JOIN public.permissions p ON p.id = rp.permission_id
      WHERE ur.tenant_id = $1
        AND p.key IN ('mail.read', 'mail.write', 'mail.manage')`, [input.tenantId]);
    const userIds = resolveMailAccountNotifyUserIds({
        createdBy: account.created_by,
        shareWithAllUsers: Boolean(account.share_with_all_users),
        memberUserIds: memberRows.map((r) => r.user_id),
        mailPermissionUserIds: permRows.map((r) => r.user_id),
    });
    if (userIds.length === 0)
        return 0;
    const copy = mailNotificationCopy({ from: input.from, subject: input.subject });
    const link = `/dashboard/mail?message=${encodeURIComponent(input.messageId)}`;
    let inserted = 0;
    for (const userId of userIds) {
        const { rowCount } = await client.query(`INSERT INTO public.hr_core_notifications
         (tenant_id, user_id, category, title, body, link, source_type, source_id)
       SELECT $1, $2, 'INFO', $3, $4, $5, 'MAIL_EMAIL_RECEIVED', $6::uuid
        WHERE NOT EXISTS (
          SELECT 1 FROM public.hr_core_notifications n
           WHERE n.user_id = $2 AND n.source_type = 'MAIL_EMAIL_RECEIVED' AND n.source_id = $6::uuid
        )`, [input.tenantId, userId, copy.title, copy.body, link, input.messageId]);
        inserted += rowCount ?? 0;
    }
    return inserted;
}
//# sourceMappingURL=inbound-mail-notify.js.map