# Self-Hosted Mode and Database

**Overview:** Technical setup for self-hosted operation: mode, PostgreSQL connection, system status, storage, and backups. These screens are not everyday sidebar items; they stay without a menu entry on purpose.

## Prerequisites

- PostgreSQL-compatible database
- Docker (recommended) for the bundled database stack or your own Postgres server

## Mode

The operating mode decides whether the app uses the bundled Docker stack or a database you run yourself. Self-hosted means: data stays in your infrastructure, access only via the app — no direct database exposure to the outside.

Change the mode only if you understand the impact on connection, backup, and restore.

## Database

The database connection (host, port, name, credentials) belongs to self-hosted operation. Migrations run through the app. Do not put connection secrets in tickets or documentation.

Typical tasks: check reachability, run schema migrations after updates, rotate credentials.

## System status

The status overview shows hosting, database, and attached services (e.g. automation, AI). Individual service pages are meant to be reached from this overview, not as their own sidebar items.

If a service is red or unreachable: check this article and the [basics](articles/self-hosted-basics.md) first, then create a [support ticket](articles/support-tickets-and-diagnostics.md) with diagnostics.

## Storage

Optional own object storage for files and attachments. Without your own storage config, the installation uses the bundled stack.

## Backups

Backups and restore are your responsibility. Plan regular PostgreSQL and storage backups. Before a restore, understand the impact on active users.

## Data

With self-hosted, your data stays in your infrastructure. Maintenance is your responsibility.

## See also

- [Self-hosted – Basics](articles/self-hosted-basics.md)
- [Support tickets and diagnostics](articles/support-tickets-and-diagnostics.md)
