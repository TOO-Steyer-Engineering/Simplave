# Sales Documents

**Overview:** Offers, orders, delivery notes, invoices, credit notes, and dunning form the sales path under **Orders**.

## Entries

| Document | Route |
| --- | --- |
| Offers | `/dashboard/finance/finance-core-offers` |
| Orders | `/dashboard/finance/finance-core-orders` |
| Delivery notes | `/dashboard/finance/finance-core-delivery-notes` |
| Invoices | `/dashboard/finance/finance-core-invoices` |
| Credit notes | `/dashboard/finance/finance-core-credit-notes` |
| Dunning | `/dashboard/finance/finance-core-dunning` |
| Open items | `/dashboard/finance/open-items` |

## Subject

Offer, order, and invoice have an optional **Subject** field (max. 200 characters). In lists and selects it appears next to the document number (`A-1042 · Roof repair`). On the PDF the line appears only when a subject is set.

Offer/order selects filter by the chosen customer. Without a customer the select stays empty (“Choose a customer first”).

## Files on a case

Attachments on these documents appear in [Files](articles/files-overview.md) under **Cases**, if you may open the document in the ERP.

## See also

- [Finance – orders and steering](articles/finance-overview.md)
- [Templates – overview](articles/templates-overview.md)
- [Files](articles/files-overview.md)
- [CRM](articles/crm-overview.md)
