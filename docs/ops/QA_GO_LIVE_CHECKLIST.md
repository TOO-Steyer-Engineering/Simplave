# QA Go-Live Checklist (24 Aug 2026 audit)

## Auth / SMTP (UX-002)

Password-reset mails only leave the server when GoTrue Auth-SMTP is configured.
Without it, Access → Security still creates a recovery link that an admin must
copy. Production: set GoTrue SMTP (or keep the link workflow and document it
for operators).

## Roles (UX-003)

Site managers must not stay on `admin`. Assign `site_manager` (or granular
module grants). Create a dedicated QA `hr` user with shared TOTP for
authorization / IDOR tests.

## Mail sandbox (UX-004)

Set `ERP_MAIL_SANDBOX_REDIRECT=qa@internal.example` on QA so document send
does not reach real customer addresses. Leave unset on production.

## Prefetch 503 (BUG-006)

Finance sidebar links already use `prefetch={false}`. After deploy, watch
RSC 503 rate in Nginx/Node logs before changing worker limits.

## Data jobs

- `scripts/oneoff/qa-fix-invoice-due-before-issue.sql` — due before issue
- `scripts/oneoff/qa-data-hygiene.sql` — contact names, Personalnummer, titles
