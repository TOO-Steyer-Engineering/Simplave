# Company Vendor Payments – Troubleshooting

**Typische Problemfälle: Ursache, Erkennung, Maßnahme.**

---

## 1. Run kann nicht validiert werden

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | „Validieren“-Aktion blockiert oder meldet Fehler |
| **Ursache** | Fehlende Items, Validierungsfehler (z. B. Beträge, Lieferanten-Bank), Status nicht draft |
| **Prüfen** | Validierungszusammenfassung im Run, alle Items „included“, Lieferanten haben Bankverbindung |
| **Nächster Schritt** | Items prüfen, fehlende Daten ergänzen, ggf. Run als Draft bearbeiten |

---

## 2. Run kann nicht exportiert / freigegeben werden

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | „Export erstellen“ oder „Als exportiert markieren“ blockiert |
| **Ursache** | Status nicht validated, kein Export-Artefakt, Konto nicht vendor-payment-ready |
| **Prüfen** | Run-Status, Readiness auf Banking-Seite, Export-Artefakt vorhanden |
| **Nächster Schritt** | Zuerst validieren, Export-Artefakt erstellen, „Als exportiert markieren“ erst danach |

---

## 3. Run kann nicht submitted werden

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | „Als manuell bei der Bank eingereicht markieren“ blockiert |
| **Ursache** | Kein freigegebenes pain.001-Artefakt, Approval noch pending/rejected |
| **Prüfen** | approval_status = approved, is_released, submission_reference erforderlich |
| **Nächster Schritt** | Export freigeben (approve), dann Submission-Markierung setzen |

---

## 4. Kontoänderung wird blockiert

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | Konto löschen/deaktivieren/ändern schlägt fehl |
| **Ursache** | Guards blockieren: approved/submitted Runs, execution-tracked Runs, offene Reconciliation/Exceptions, nicht finalisierte Runs |
| **Prüfen** | Usage-Panel auf Banking-Seite, welche Runs das Konto blockieren |
| **Nächster Schritt** | Runs finalisieren oder manuell schließen; finalisierte Runs blockieren nicht mehr |

---

## 5. Reconciliation bleibt offen

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | Closure-Status bleibt „open“ oder „partially_reconciled“ |
| **Ursache** | Fehlende Events (submitted_confirmation, booking_confirmed/failed/…), offene Exceptions |
| **Prüfen** | Reconciliation-Panel, Event-Liste, Exception-Count |
| **Nächster Schritt** | Events manuell erfassen oder per JSON-Import; Exceptions prüfen und resolven oder Manual Close mit Resolution |

---

## 6. Finalisierung bleibt blockiert

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | „Finalisieren“ nicht verfügbar oder blockiert |
| **Ursache** | Offene Exceptions (Blockierer), Closure nicht resolved, Run reversed/cancelled |
| **Prüfen** | FinalizationPanel, Exception-Count, Closure-Status |
| **Nächster Schritt** | Exceptions resolven oder Manual Close; danach Finalize |

---

## 7. pain.001/XML vorhanden, aber nicht bankproduktiv

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | Unklarheit, ob pain.001 an die Bank gesendet wird |
| **Ursache** | Kein echter Bank-Upload; pain.001 nur Download zur manuellen Weitergabe |
| **Prüfen** | System bietet keinen EBICS/SWIFT-Kanal |
| **Nächster Schritt** | pain.001 manuell herunterladen und per Bank-Portal/EBICS manuell einreichen |

---

## 8. Import/Feedback wird als Dublette abgewiesen

| Aspekt | Inhalt |
|--------|--------|
| **Problem** | Bank-Feedback-Import meldet Duplikat |
| **Ursache** | Gleiches Event (run_id, item_id, event_type, …) bereits importiert |
| **Prüfen** | Existierende Reconciliation-Events im Panel |
| **Nächster Schritt** | Doppeltes Event aus Import-Payload entfernen oder anderes run_item_id/event_type verwenden |
