# Quick start with Docker Compose

Try Simplave on your own computer without setting anything up by hand. This is meant for local
testing. For a server, use `scripts/prod/install-prod.sh` (see the README).

## What you need

- Docker with Compose v2 (`docker compose version`)
- about 15 GB of free disk space (app image about 9 GB, database and storage images about 4 GB)
- 8 GB of memory for Docker, because the Next.js build needs a lot of it

## Start

```bash
git clone https://github.com/TOO-Steyer-Engineering/Simplave.git
cd Simplave
docker compose up --build
```

The first start takes a while. Pulling the images and building the app takes 10 to 20 minutes,
depending on your machine and connection. After that the stack is up in under a minute, including
the database migrations. It is ready when the log shows:

```
migrate-1  | [quickstart] Fertig. Simplave startet unter http://localhost:3000
app-1      | ▶ EasyERP-Server bereit auf http://0.0.0.0:3000 (dev=false, pid=30)
```

Then:

1. Open <http://localhost:3000>. The database is already set up.
2. Choose the **Admin** tab, then **Einrichten** (set up). Enter a company name, your name, an
   email address and a password (at least 12 characters).
3. A short wizard asks for the company's basic data in six steps. Only the company name is
   required.
4. You land on the dashboard.

The interface starts in German. The language button (**DE**) at the top of the setup page, the
login page, the wizard and the app switches it to English or one of six other languages.

No confirmation mails are sent locally. New accounts are active right away.

The setup page says that Docker was not found and that port 5433 is free. Ignore both: in this mode
Compose runs the containers, and the app itself has no access to Docker.

To run it in the background: `docker compose up --build -d`, then follow the log with
`docker compose logs -f app migrate`.

## What runs

| Service     | Job |
|-------------|-----|
| `db`        | PostgreSQL (`supabase/postgres`) with the roles and schemas that login and storage need |
| `postgrest` | REST API on the database |
| `gotrue`    | login, sessions, two-factor login |
| `storage`   | file storage (files are kept in the `storage-data` volume) |
| `init`      | creates a database password and JWT secret on the first start, then exits |
| `roles`     | sets the password of the storage role |
| `migrate`   | applies `database/migrations/` and writes `data/runtime-config.json` |
| `app`       | Simplave on port 3000 |

Only port 3000 is published, and only on `127.0.0.1`. The browser reaches the database services
through the app (`/api/database/...`), the same way as in production.

## Secrets

The repository contains no passwords. On the first start, `init` generates random values and stores
them in the `secrets` volume, where they survive restarts. To read one, for example for `psql`:

```bash
docker compose run --rm --no-deps init cat /secrets/db_password
```

This setup is for local testing only: the values are readable in the volume, mail is off and new
accounts need no confirmation. Do not expose it to the internet.

## Settings

Set these as environment variables or in a `.env` file next to `docker-compose.yml`:

| Variable           | Default                 | Purpose |
|--------------------|-------------------------|---------|
| `SIMPLAVE_PORT`    | `3000`                  | port on your machine |
| `SIMPLAVE_APP_URL` | `http://localhost:3000` | address the browser uses; must match the port |
| `SIMPLAVE_BIND`    | `127.0.0.1`             | `0.0.0.0` opens the app to your local network |

Example: `SIMPLAVE_PORT=8080 SIMPLAVE_APP_URL=http://localhost:8080 docker compose up`

## Stop, update, remove

```bash
docker compose stop                         # stop, data is kept
docker compose up -d                        # start again
git pull && docker compose up --build -d    # new version; new migrations run on start
docker compose down -v                      # remove everything, including database and files
```

## What is not included

- No outgoing mail. You can add SMTP later in the settings.
- No demo data. The company is empty until you add something.
- The **Files** module needs an ownCloud Infinite Scale (oCIS) server and shows an error without one.
- Office editing, the mail service, translation, video calls and AI are optional services and are
  not part of this setup.
- The "Datenbank-Hosting" (database hosting) page in the settings is built for the setup wizard,
  which starts its own containers. Here Compose runs them, so do not use start, stop or password
  change on that page.

Problems or ideas for this setup? Open an issue.
