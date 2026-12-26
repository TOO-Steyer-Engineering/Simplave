# Self-Hosted Modus und Datenbank

**Überblick:** Technische Einrichtung des Self-Hosted-Betriebs: Modus, PostgreSQL-Anbindung, Systemstatus, Storage und Backups. Diese Flächen gehören nicht zur Alltag-Sidebar; sie bleiben bewusst ohne Menüpunkt.

## Voraussetzungen

- PostgreSQL-kompatible Datenbank
- Docker (empfohlen) für den mitgelieferten Datenbank-Stack oder ein eigener Postgres-Server

## Modus

Der Betriebsmodus entscheidet, ob die App den mitgelieferten Docker-Stack oder eine von Ihnen betriebene Datenbank nutzt. Self-Hosted bedeutet: Daten bleiben in Ihrer Infrastruktur, Zugriff nur über die App — keine direkte Datenbank-Exposition nach außen.

Wechseln Sie den Modus nur, wenn Sie die Konsequenzen für Verbindung, Backup und Wiederherstellung kennen.

## Datenbank

Die Datenbankverbindung (Host, Port, Name, Zugangsdaten) gehört zum Self-Hosted-Betrieb. Migrationen laufen über die App. Verbindungsdaten gehören nicht in Tickets oder Dokumentation.

Typische Aufgaben: Erreichbarkeit prüfen, Schema-Migrationen nach Updates, Zugangsdaten rotieren.

## Systemstatus

Die Statusübersicht zeigt Hosting, Datenbank und angebundene Dienste (z. B. Automatisierung, KI). Einzelne Dienstseiten sind von dieser Übersicht aus gedacht, nicht als eigene Sidebar-Einträge.

Wenn ein Dienst rot oder nicht erreichbar ist: zuerst diesen Artikel und die [Grundlagen](articles/self-hosted-basics.md) prüfen, dann ein [Support-Ticket](articles/support-tickets-and-diagnostics.md) mit Diagnoseinformationen.

## Storage

Optionaler eigener Object Storage für Dateien und Anhänge. Ohne eigene Storage-Konfiguration nutzt die Installation den mitgelieferten Stack.

## Backups

Backups und Restore liegen in Ihrer Verantwortung. Planen Sie regelmäßige Sicherungen der PostgreSQL-Daten und des Storage. Vor einem Restore die Auswirkungen auf laufende Nutzer klären.

## Daten

Bei Self-Hosted bleiben Ihre Daten in Ihrer Infrastruktur. Wartung obliegt Ihrer Verantwortung.

## Siehe auch

- [Self-Hosted – Grundlagen](articles/self-hosted-basics.md)
- [Support-Tickets und Diagnostik](articles/support-tickets-and-diagnostics.md)
