# Receipt Scan

**Overview:** Photograph or upload receipts and fill fields with AI, OCR, or manually. The entry sits at the top of Finance, before Orders and Steering.

## Where to find receipt scan

**Finance → Receipt scan**

## Three paths

After a photo or file, pick a card:

| Path | Behaviour |
| --- | --- |
| **AI** | Model reads image or PDF text; scan PDFs are rendered |
| **OCR** | Text recognition (German/English) plus rules, no language model |
| **Manual** | Save without extraction, set fields yourself |

AI and OCR start in the background; you can keep using the dialog. Empty OCR leads to review with empty fields, not a hard failure. You can retry the same method or switch to the other extraction path.

## Review

Receipt on the left, fields on the right. After save, the receipt enters the finance flow (e.g. expense receipt) and can appear under [Cases](articles/files-overview.md) in Files.

## See also

- [Finance – orders and steering](articles/finance-overview.md)
- [Files](articles/files-overview.md)
