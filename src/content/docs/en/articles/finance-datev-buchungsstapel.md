# DATEV GL booking batch

**Overview:** Sales invoices, credit notes, vendor bills and payments export as a DATEV booking batch (EXTF, category 21). The app has no general ledger and no DATEV connect import.

Payroll DATEV stays separate under **Settings → Personnel → DATEV**. That file is a simplified CSV, not a booking batch.

## Set up

**Settings → DATEV GL**

1. Create a connection: consultant number, client number, SKR 03 or SKR 04, fiscal year start, GL account length 4 or 8.
2. Check required accounts: bank, debtor/creditor base, revenue 19% / 7% / 0%, default expense.
3. Check tax keys (BU) for sales tax and input tax per rate.

If mapping is incomplete the run still starts but **does not write an EXTF file**. The control report lists the missing accounts.

## Export

**Finance → Steering → DATEV export**

| Step | Content |
| --- | --- |
| Period | Document date from/to |
| Types | Sales invoices, credit notes, vendor invoices, customer payments, vendor payments |
| Again | Tick only if already exported documents should appear in the file again |
| Files | EXTF (Windows-1252) and control report (UTF-8) |

Drafts and voided documents are skipped. Mixed tax rates produce **one line per tax rate**. Person accounts come from the customer or vendor number plus a base (for example 10000 / 70000), not from UUIDs.

Employee payment runs are out of scope.

## After deploy (test production)

Only on test production, not locally:

1. Open a tenant with `finance.write` or `finance.manage`.
2. Save a DATEV GL connection with a test consultant/client number and an SKR preset.
3. Create a sent invoice and optionally a succeeded customer payment in the period.
4. Start DATEV export.
5. Download EXTF: the first line starts with `EXTF;700;21;Buchungsstapel`.
6. Download the control report: check line count and errors.
7. Run again **without** “include already exported”: 0 new booking lines for the same invoice.

Import into DATEV Rechnungswesen or the DATEV format checker is firm acceptance, not the daily test.

## See also

- [Finance – orders and steering](articles/finance-overview.md)
- [Payroll and DATEV](articles/payroll-and-datev.md)
- [Settings – orientation](articles/settings-navigation.md)
