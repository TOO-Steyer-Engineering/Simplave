# Benutzer- und Zugriffsverwaltung

**Überblick:** Unter **Einstellungen → Zugriff** verwalten Administratoren alle Benutzerkonten des aktuellen Mandanten an einer Stelle: Stammdaten, Rollen, individuelle Modulrechte, Sicherheitsaktionen und ein Änderungsprotokoll. Die Seite ersetzt die frühere reine Rollen-Matrix durch eine vollständige Master–Detail-Verwaltung.

**Voraussetzung:** Sie benötigen die Berechtigung `roles.manage` (typischerweise Rolle **admin** oder vergleichbare Administratorrolle). Ohne diese Berechtigung ist die Seite nicht erreichbar.

## Wo finden Sie die Verwaltung?

**Einstellungen → Zugriff**

Im Aktionsmenü (⋯) der Zugriffsseite liegen **Rollen verwalten** und **Aufgaben-Zuweisung** (wer Aufgaben anlegen und zuweisen darf). Die frühere Settings-Seite „Aufgaben“ leitet hierher um.

## Aufbau der Seite

### Seitenkopf

Oben finden Sie:

- **Titel** „Zugriff verwalten“ mit Kurzbeschreibung
- **Globale Suche** — filtert die Benutzerliste nach Anzeigename und E-Mail
- **Statusfilter** — *Aktiv* oder *Gesperrt*
- **Rollenfilter** — zeigt nur Benutzer mit der gewählten Rolle
- **Aktionsmenü** (⋯) — öffnet den Dialog **Rollen verwalten**

Filter und Suche werden in der URL gespeichert. Nach einem Reload oder beim Teilen eines internen Links bleibt der Arbeitskontext erhalten.

### Master–Detail-Ansicht (Desktop)

Die Seite ist in zwei Bereiche geteilt:

| Bereich | Inhalt |
| --- | --- |
| **Links — Benutzerliste** | Alle Mandanten-Benutzer mit Avatar, Name, E-Mail, Rollen-Badges und Status-Badge |
| **Rechts — Benutzerdetail** | Kopfzeile des ausgewählten Benutzers und vier Registerkarten |

Die Spaltenbreite ist per Ziehpunkt anpassbar (mindestens ca. 280 px Liste, 520 px Detail).

### Mobile Ansicht

Auf schmalen Bildschirmen sehen Sie entweder die **Benutzerliste** oder die **Detailansicht** — nie beides gleichzeitig in unbrauchbar schmalen Spalten. Nach Auswahl eines Benutzers öffnet sich die Detailansicht vollständig; mit **Zurück** kehren Sie zur Liste.

### Benutzer auswählen

Klicken oder Tastatur (Enter/Leertaste) auf einen Listeneintrag. Ohne Auswahl zeigt das rechte Panel den Hinweis „Nutzer auswählen“.

Jeder Eintrag zeigt:

- **Avatar** mit Initialen-Fallback
- **Anzeigename** und **E-Mail**
- **Rollen** als Badges
- **Status** — *Aktiv* (grün) oder *Gesperrt* (neutral)

Bei leerer Suche/Filterkombination erscheint ein Leerzustand mit Erklärung.

---

## Registerkarte: Konto

Bearbeitbare Kontodaten des ausgewählten Benutzers.

### Anzeigename

- Freitext, maximal 200 Zeichen
- Wird im Profil gespeichert und in der App angezeigt
- Separater **Speichern**-Button — nur aktiv, wenn sich der Wert geändert hat

### E-Mail-Adresse

- Gültige E-Mail-Adresse (max. 320 Zeichen)
- Die **Auth-E-Mail ist kanonisch**: Nach einer Änderung wird auch `profiles.email` synchronisiert
- Separater **Speichern**-Button — unabhängig vom Anzeigename
- Passwörter werden **niemals** angezeigt oder von Administratoren in Klartext gesetzt

### Verknüpfter Mitarbeiter (HR)

Wenn dem Benutzerkonto ein HR-Mitarbeiterdatensatz zugeordnet ist, erscheint ein Link **Zum Mitarbeiterprofil**. Dort pflegen Sie vollständige Personaldaten (Abteilung, Vertrag, Dokumente usw.).

> **Abgrenzung:** Diese Seite verwaltet **Anmeldekonten und Berechtigungen**, nicht die vollständigen HR-Stammdaten. Für Personalfragen nutzen Sie [HR → Mitarbeiter](articles/hr-overview.md).

---

## Registerkarte: Rollen & Rechte

### Zugewiesene Rollen

- Jede Rolle erscheint als Badge mit **Entfernen**-Button (×)
- Über das Dropdown **Rolle hinzufügen…** weisen Sie weitere Mandantenrollen zu
- Bereits zugewiesene Rollen erscheinen nicht erneut in der Auswahl

**Schutz:** Wenn der Benutzer der letzte aktive Administrator (`roles.manage`) des Mandanten ist, können Rollen mit dieser Berechtigung nicht entfernt werden. Das gilt auch für das eigene Konto.

### Modul-Berechtigungsmatrix

Tabellarische Übersicht aller Module mit drei Stufen:

| Stufe | Bedeutung |
| --- | --- |
| **Lesen** | Daten einsehen |
| **Schreiben** | Daten anlegen und ändern |
| **Verwalten** | Erweiterte Verwaltungsfunktionen im Modul |

**Module:** Vertrieb, Projekte, Finanzen, Lager / Inventur, Personal, E-Mail.

#### Effektive Quelle

Neben jedem Recht sehen Sie, woher es kommt:

| Anzeige | Bedeutung |
| --- | --- |
| **Von Rolle** | Durch eine zugewiesene Rolle geerbt |
| **Individuell (Grant)** | Explizit für diesen Benutzer erlaubt |
| **Individuell (Deny)** | Explizit für diesen Benutzer verweigert — überschreibt Rollenrechte |
| **Kein Zugriff** | Weder Rolle noch Override gewährt das Recht |

#### Individuelle Overrides

Pro Zelle wählen Sie:

1. **Von Rolle erben** — kein individueller Override (Standard)
2. **Explizit erlauben** — Grant, auch wenn die Rolle das Recht nicht hat
3. **Explizit verbieten** — Deny, auch wenn die Rolle das Recht hat

> **Hinweis:** Von Rolle geerbte Rechte können pro Benutzer mit Grant oder Deny übersteuert werden. Ein Deny hat Vorrang vor Rollen-Grants.

---

## Registerkarte: Sicherheit

Sicherheitsrelevante Informationen und Aktionen für das Auth-Konto.

### Angezeigte Metadaten

- Letzte Anmeldung (sofern verfügbar)
- Sperrstatus des Kontos

### Passwort-Wiederherstellung auslösen

Sendet dem Benutzer eine **Recovery-E-Mail** über die konfigurierte Self-Hosted-Mailstrecke. Der Benutzer erhält einen zeitlich begrenzten Link und setzt sein Passwort selbst.

- Administratoren sehen oder setzen **kein** Passwort in Klartext
- Die Aktion wird im Protokoll erfasst

### Alle Sitzungen widerrufen

Beendet alle Refresh-Sessions des Benutzers in der Datenbank.

> **Wichtig:** Bereits ausgestellte Access-JWTs können bis zu ihrem Ablauf noch gültig sein. Für sofortigen Ausschluss zusätzlich das Konto **sperren**.

### Konto sperren / entsperren

**Sperren** (normale administrative Maßnahme):

- Auth-Konto wird gesperrt
- Alle Sessions werden widerrufen
- Profil und Fachbezüge (HR, Dokumente, Audit) **bleiben erhalten**
- Benutzer erscheint mit Status *Gesperrt* in der Liste

**Entsperren** hebt Sperre und Ban auf; der Benutzer kann sich wieder anmelden.

Bestätigung über einen Sicherheitsdialog mit Folgenbeschreibung.

### Auth-Konto dauerhaft löschen

Entfernt das **Anmeldekonto** — nicht die Fachdaten:

- Auth-Benutzer wird gelöscht
- Profil wird als inaktiv markiert
- Rollen und individuelle Berechtigungs-Overrides werden bereinigt
- **Fach-, Dokument- und Auditdaten bleiben erhalten** (revisionssicher)

**Bestätigung:** Sie müssen die E-Mail-Adresse des Zielkontos exakt eingeben. Der Löschen-Button bleibt deaktiviert, bis die Eingabe übereinstimmt.

Falls technische Abhängigkeiten (z. B. Storage-Objekte) die Löschung verhindern, bleibt das Konto bestehen und die Oberfläche zeigt den konkreten Blocker.

### Geschützte Konten

Folgende Aktionen sind **nicht möglich** (Schaltflächen deaktiviert, serverseitig zusätzlich blockiert):

| Situation | Blockierte Aktionen |
| --- | --- |
| **Eigenes Konto** | Sperren, Löschen, letzte Admin-Rolle entfernen |
| **Letzter aktiver Administrator** des Mandanten | Sperren, Löschen, Entfernen der letzten `roles.manage`-Rolle |

---

## Registerkarte: Protokoll

Chronologische Liste aller mandantenbezogenen Änderungen am ausgewählten Benutzerkonto.

Jeder Eintrag enthält:

- **Aktion** (lesbare Bezeichnung)
- **Zeitpunkt** (Datum und Uhrzeit)
- **Ausführender Benutzer** (Anzeigename)
- **Änderungsdetails** — nur sichere Werte (Text, Zahlen, Ja/Nein)

### Protokollierte Aktionen

| Aktion | Wann |
| --- | --- |
| Profil aktualisiert | Anzeigename geändert |
| E-Mail aktualisiert | Auth-E-Mail geändert |
| E-Mail-Sync fehlgeschlagen | Auth geändert, Profil-Sync fehlgeschlagen |
| Gesperrt / Entsperrt | Sperrstatus geändert |
| Passwort-Recovery angefordert | Recovery-E-Mail ausgelöst |
| Sitzungen widerrufen | Alle Sessions beendet |
| Auth-Konto gelöscht | Anmeldekonto entfernt |
| Auth-Löschung blockiert | Löschung wegen Abhängigkeit fehlgeschlagen |
| Rolle zugewiesen / entfernt | Rollenänderung |
| Berechtigung geändert | Individueller Override gesetzt/entfernt |
| Rolle angelegt / umbenannt / gelöscht | Mandantenrollen-Verwaltung |
| Aus Mitarbeiter bereitgestellt | Konto aus HR-Mitarbeiter angelegt |

### Was nicht protokolliert wird

Passwörter, Recovery-Token, Session-Token, Service-Schlüssel und andere Geheimnisse werden **niemals** im Protokoll gespeichert.

Bei noch keinen Einträgen erscheint ein Leerzustand.

---

## Dialog: Rollen verwalten

Über das Aktionsmenü (⋯) im Seitenkopf öffnen Sie die mandantenweite Rollenverwaltung.

### Neue Rolle anlegen

1. Namen im Feld eingeben (nicht leer nach Trim)
2. **Rolle anlegen** klicken

### Rolle umbenennen

- Jede **Mandantenrolle** hat ein Bearbeitungsfeld und **Speichern**
- **Systemrollen** (z. B. `admin`) sind sichtbar, aber nicht umbenennbar — gekennzeichnet mit Badge *System*

### Rolle löschen

Nur möglich, wenn:

- es **keine** Benutzerzuweisungen mehr gibt, **und**
- **keine** Berechtigungen mehr an die Rolle gebunden sind

Löschen erfordert Bestätigung im Sicherheitsdialog.

---

## URL-Parameter (für interne Links)

Die Seite nutzt folgende Query-Parameter:

| Parameter | Werte | Standard |
| --- | --- | --- |
| `userId` | Profil-ID des Benutzers | — |
| `tab` | `account`, `access`, `security`, `audit` | `account` |
| `q` | Suchbegriff | leer |
| `status` | `active`, `suspended` | leer (alle) |
| `role` | Rollen-ID | leer (alle) |

**Beispiel:** `/settings/access?userId=abc123&tab=security&status=active`

---

## Standard-Rollen (Referenz)

Easy_ERP bringt typische Mandantenrollen mit:

| Rolle | Kurzbeschreibung |
| --- | --- |
| **admin** | Vollzugriff inkl. Benutzerverwaltung |
| **gf** | Geschäftsführung |
| **hr** | Personalwesen |
| **finance** | Finanzen |
| **office** | Büro/Verwaltung |
| **project_lead** | Projektleiter |
| **site_manager** | Standortleiter |
| **employee** | Mitarbeiter |

Die genaue Berechtigungsmatrix hängt von Ihrer Konfiguration ab — siehe [RBAC – Berechtigungsmatrix](articles/rbac-permissions-matrix.md).

---

## Häufige Fragen

### Was ist der Unterschied zwischen Sperren und Löschen?

**Sperren** ist reversibel: Der Benutzer kann nicht mehr einloggen, alle Daten bleiben. **Löschen** entfernt nur das Auth-Konto; Fachdaten und Audit bleiben aus Revisionsgründen erhalten, aber eine Anmeldung ist nicht mehr möglich.

### Kann ich Benutzer eines anderen Mandanten verwalten?

Nein. Die Seite zeigt und bearbeitet ausschließlich Benutzer des **aktuell angemeldeten Mandanten**.

### Warum sehe ich nach Sitzungswiderruf noch Aktivität?

Access-Tokens (JWT) laufen erst nach Ablauf ab. Für sofortigen Ausschluss das Konto sperren.

### Wo lege ich neue Benutzer an?

Neue Anmeldekonten entstehen z. B. über HR-Mitarbeiter mit Konto-Bereitstellung oder durch Ihren Einrichtungsprozess. Diese Seite **verwaltet** bestehende Konten — sie ist kein Self-Service-Registrierungsformular.

---

## Siehe auch

- [Rollen und Berechtigungen (RBAC-Überblick)](articles/rbac-roles-and-permissions.md)
- [RBAC – Berechtigungsmatrix](articles/rbac-permissions-matrix.md)
- [Erste Schritte – Einrichtung](articles/getting-started-setup.md)
- [Support-Tickets und Diagnostik](articles/support-tickets-and-diagnostics.md)
