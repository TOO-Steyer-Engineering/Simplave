# Security policy

## Reporting a vulnerability

Please do not report security issues in public issues, discussions or pull requests.

Report them privately through GitHub:
[Report a vulnerability](https://github.com/TOO-Steyer-Engineering/Simplave/security/advisories/new).

Please include:

- what an attacker can do, and under which conditions (logged in, which role, which tenant)
- the steps to reproduce it, or a proof of concept
- the version or commit you tested

We confirm receipt within 7 days and tell you how we plan to fix it. When the fix is released, we
publish an advisory and credit you, unless you prefer to stay anonymous.

## Supported versions

Only the latest state of the `main` branch receives security fixes. If you run Simplave yourself,
update regularly.

## Scope

In scope: the Simplave application code in this repository, including its database migrations and
access rules between tenants and roles.

Out of scope: your own server setup (firewall, TLS, backups), third-party services you connect
(mail, AI endpoints, LiveKit), and findings from automated scanners without a working attack.
