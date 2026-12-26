# Contributing to Simplave

Thank you for helping. This page explains how to get a change into Simplave.

## Before you start

- For a bug, check the [issues](https://github.com/TOO-Steyer-Engineering/Simplave/issues) first. If
  it is not there, open one with the steps to reproduce it, what you expected and what happened.
- For a larger change (a new module, a change to the database schema or to how documents are
  numbered), open an issue first so we can agree on the approach before you write the code.
- Small fixes (typos, translations, a failing test) can go straight to a pull request.

## Development setup

See [Quick start](README.md#quick-start-development) in the README. You need Node.js 22 and a
PostgreSQL database with PostgREST, GoTrue and Storage.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one topic. Small pull requests are reviewed faster.
3. Run the checks before you push:

   ```bash
   npx tsc --noEmit
   npm run lint
   npm test
   ```

4. Add or update tests for the behaviour you change.
5. Database changes go into a new file in `database/migrations/`. Never edit a migration that has
   already been released.
6. Sign off every commit (`git commit -s`). By signing off you confirm the
   [Developer Certificate of Origin](https://developercertificate.org): you wrote the code or have the
   right to contribute it under the project's license (AGPL-3.0).

## Rules for code and data

- No real customer, employee or company data in code, tests, screenshots or examples. Use invented
  names and `example.com` addresses.
- No keys, passwords or tokens in the repository. Configuration belongs in the env file on the
  server (see `.env.example`). A secret scan runs on every push.
- Texts shown to users go through the translation files in `src/i18n/messages/`, not into
  components directly.
- Issued documents (invoices, credit notes) are never edited or deleted. Corrections are made with a
  new document.
- Do not add your own tax rules or legal texts for a country without a source. Say which law or
  official guidance they follow.

## Translations

The interface is translated in `src/i18n/messages/`. To add a language or improve wording, change
the file for that language and open a pull request. Native speakers who check existing translations
are very welcome.

## Questions

Use [Discussions](https://github.com/TOO-Steyer-Engineering/Simplave/discussions) for questions and
ideas. For security issues, see [SECURITY.md](SECURITY.md).
