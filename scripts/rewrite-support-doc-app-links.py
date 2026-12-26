#!/usr/bin/env python3
"""Rewrite app-route markdown links in support docs to handbook articles."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path("src/content/docs")

PATH_TO_ARTICLE: dict[str, str] = {
    "/company/banking": "articles/company-banking.md",
    "/company/branding": "articles/company-branding.md",
    "/company/cost-centers": "articles/company-profile-and-locations.md",
    "/company/legal-entities": "articles/company-legal-entities.md",
    "/company/locations": "articles/company-profile-and-locations.md",
    "/company/profile": "articles/company-profile-and-locations.md",
    "/dashboard": "articles/dashboard-and-navigation.md",
    "/dashboard/crm": "articles/crm-overview.md",
    "/dashboard/crm/leads": "articles/crm-overview.md",
    "/dashboard/crm/opportunities": "articles/crm-overview.md",
    "/dashboard/crm/pipeline": "articles/crm-overview.md",
    "/dashboard/documents": "articles/documents-platform.md",
    "/dashboard/files": "articles/files-overview.md",
    "/dashboard/finance": "articles/finance-overview.md",
    "/dashboard/finance/belegscan": "articles/receipt-scan.md",
    "/dashboard/finance/contacts": "articles/finance-overview.md",
    "/dashboard/finance/customers": "articles/finance-overview.md",
    "/dashboard/finance/finance-core-accounts-payable": "articles/finance-overview.md",
    "/dashboard/finance/finance-core-credit-notes": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-delivery-notes": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-dunning": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-invoices": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-offers": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-orders": "articles/sales-documents.md",
    "/dashboard/finance/finance-core-vendors": "articles/finance-overview.md",
    "/dashboard/finance/open-items": "articles/sales-documents.md",
    "/dashboard/finance/partners": "articles/finance-overview.md",
    "/dashboard/finance/payments": "articles/finance-overview.md",
    "/dashboard/finance/plan-budget": "articles/finance-overview.md",
    "/dashboard/finance/steering": "articles/finance-overview.md",
    "/dashboard/hr": "articles/hr-overview.md",
    "/dashboard/hr/hr-core-audit": "articles/hr-overview.md",
    "/dashboard/hr/hr-core-documents": "articles/hr-overview.md",
    "/dashboard/hr/hr-core-employees": "articles/hr-overview.md",
    "/dashboard/hr/hr-core-payroll/allowances": "articles/payroll-and-datev.md",
    "/dashboard/hr/hr-core-payroll/export": "articles/payroll-and-datev.md",
    "/dashboard/hr/hr-core-payroll/monthly-data": "articles/payroll-and-datev.md",
    "/dashboard/hr/hr-core-payroll/periods": "articles/payroll-and-datev.md",
    "/dashboard/hr/hr-core-reports": "articles/hr-overview.md",
    "/dashboard/inventory": "articles/inventory-overview.md",
    "/dashboard/inventory/articles": "articles/inventory-overview.md",
    "/dashboard/inventory/assets": "articles/inventory-overview.md",
    "/dashboard/inventory/counts": "articles/inventory-overview.md",
    "/dashboard/inventory/movements": "articles/inventory-overview.md",
    "/dashboard/inventory/reservations": "articles/inventory-overview.md",
    "/dashboard/inventory/stock": "articles/inventory-overview.md",
    "/dashboard/inventory/transfers": "articles/inventory-overview.md",
    "/dashboard/mail": "articles/mail-and-calendar.md",
    "/dashboard/mail/calendar": "articles/mail-and-calendar.md",
    "/dashboard/manager": "articles/planning-and-self-service.md",
    "/dashboard/notes": "articles/notes-overview.md",
    "/dashboard/office": "articles/office-workspace.md",
    "/dashboard/org/chart": "articles/projects-overview.md",
    "/dashboard/planning/calendar": "articles/planning-and-self-service.md",
    "/dashboard/planning/my": "articles/planning-and-self-service.md",
    "/dashboard/projects": "articles/projects-overview.md",
    "/dashboard/projects/list": "articles/projects-overview.md",
    "/dashboard/projects/members": "articles/projects-overview.md",
    "/dashboard/projects/reports/status": "articles/projects-overview.md",
    "/dashboard/projects/site-logs": "articles/site-diary.md",
    "/dashboard/self-service": "articles/planning-and-self-service.md",
    "/dashboard/self-service/timetracking": "articles/planning-and-self-service.md",
    "/dashboard/tasks": "articles/tasks-overview.md",
    "/settings/access": "articles/settings-access-user-admin.md",
    "/settings/app/locale": "articles/settings-navigation.md",
    "/settings/integrations/email": "articles/email-settings-overview.md",
    "/settings/modules/documents": "articles/documents-platform.md",
    "/settings/modules/finance/sequences": "articles/settings-navigation.md",
    "/settings/modules/hr/datev": "articles/payroll-and-datev.md",
    "/settings/overview": "articles/settings-navigation.md",
    "/support/docs": "README.md",
    "/support/tickets": "articles/support-tickets-and-diagnostics.md",
    "/support/tickets/new": "articles/support-tickets-and-diagnostics.md",
}

LINK_RE = re.compile(r"\[([^\]]+)\]\((/[^)]+)\)")


def article_slug_of_file(path: Path) -> str | None:
    if path.name == "README.md":
        return "README.md"
    if path.parent.name == "articles" or path.parent.parent.name == "articles":
        return f"articles/{path.name}"
    return None


def replace_links(text: str, current_article: str | None) -> str:
    missing: list[str] = []

    def repl(match: re.Match[str]) -> str:
        label, href = match.group(1), match.group(2)
        path = href.split("#", 1)[0]
        target = PATH_TO_ARTICLE.get(path)
        if target is None:
            missing.append(href)
            return match.group(0)
        if label.startswith("/"):
            return f"`{label}`"
        if current_article and target == current_article:
            return f"**{label}**"
        return f"[{label}]({target})"

    out = LINK_RE.sub(repl, text)
    if missing:
        raise SystemExit(f"unmapped hrefs: {sorted(set(missing))}")
    return out


def main() -> None:
    changed = 0
    for path in sorted(ROOT.rglob("*.md")):
        original = path.read_text()
        if not LINK_RE.search(original):
            continue
        updated = replace_links(original, article_slug_of_file(path))
        if updated != original:
            path.write_text(updated)
            changed += 1
            print(f"updated {path}")
    print(f"files_changed={changed}")


if __name__ == "__main__":
    main()
