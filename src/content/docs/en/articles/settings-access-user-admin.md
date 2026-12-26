# User and Access Management

**Overview:** Under **Settings → Access**, administrators manage all user accounts for the current tenant in one place: account data, roles, individual module permissions, security actions, and a change log. The page replaces the former roles-only matrix with a full master–detail administration experience.

**Prerequisite:** You need the `roles.manage` permission (typically the **admin** role or an equivalent administrator role). Without it, the page is not available.

## Where to find it

**Settings → Access**

The overflow menu (⋯) on the access page holds **Manage roles** and **Task assignment** (who may create and assign tasks). The former Settings page “Tasks” redirects here.

## Page layout

### Page header

At the top you will find:

- **Title** “Manage access” with a short description
- **Global search** — filters the user list by display name and email
- **Status filter** — *Active* or *Suspended*
- **Role filter** — shows only users with the selected role
- **Actions menu** (⋯) — opens the **Manage roles** dialog

Filters and search are stored in the URL. After a reload or when sharing an internal link, your working context is preserved.

### Master–detail view (desktop)

The page is split into two areas:

| Area | Content |
| --- | --- |
| **Left — user list** | All tenant users with avatar, name, email, role badges, and status badge |
| **Right — user detail** | Selected user header and four tabs |

Column width is adjustable via the drag handle (minimum approx. 280 px list, 520 px detail).

### Mobile view

On narrow screens you see either the **user list** or the **detail view** — never both squeezed into unusably narrow columns. After selecting a user, the detail view opens full screen; **Back** returns to the list.

### Selecting a user

Click or use the keyboard (Enter/Space) on a list entry. Without a selection, the right panel shows “Select user”.

Each entry shows:

- **Avatar** with initials fallback
- **Display name** and **email**
- **Roles** as badges
- **Status** — *Active* (green) or *Suspended* (neutral)

If search/filter returns no results, an empty state with an explanation is shown.

---

## Tab: Account

Editable account data for the selected user.

### Display name

- Free text, maximum 200 characters
- Stored in the profile and shown in the app
- Separate **Save** button — enabled only when the value has changed

### Email address

- Valid email address (max. 320 characters)
- **Auth email is canonical**: after a change, `profiles.email` is synchronized as well
- Separate **Save** button — independent of the display name
- Passwords are **never** shown or set in plain text by administrators

### Linked employee (HR)

If the user account is linked to an HR employee record, a **Go to employee profile** link appears. Full personnel data (department, contract, documents, etc.) is maintained there.

> **Scope:** This page manages **login accounts and permissions**, not full HR master data. For personnel matters use [HR → Employees](articles/hr-overview.md).

---

## Tab: Roles & permissions

### Assigned roles

- Each role appears as a badge with a **Remove** button (×)
- Use the **Add role…** dropdown to assign more tenant roles
- Already assigned roles do not appear again in the selection

**Protection:** If the user is the last active administrator (`roles.manage`) of the tenant, roles with that permission cannot be removed. This also applies to your own account.

### Module permission matrix

Tabular overview of all modules with three levels:

| Level | Meaning |
| --- | --- |
| **Read** | View data |
| **Write** | Create and change data |
| **Manage** | Extended administration functions in the module |

**Modules:** Sales, Projects, Finance, Inventory, HR, Email.

#### Effective source

Next to each permission you see where it comes from:

| Label | Meaning |
| --- | --- |
| **From role** | Inherited from an assigned role |
| **Individual (Grant)** | Explicitly allowed for this user |
| **Individual (Deny)** | Explicitly denied for this user — overrides role rights |
| **No access** | Neither role nor override grants the permission |

#### Individual overrides

Per cell you can choose:

1. **Inherit from role** — no individual override (default)
2. **Explicitly allow** — grant even if the role does not have the permission
3. **Explicitly deny** — deny even if the role has the permission

> **Note:** Rights inherited from roles can be overridden per user with Grant or Deny. Deny takes precedence over role grants.

---

## Tab: Security

Security-related information and actions for the auth account.

### Displayed metadata

- Last sign-in (when available)
- Account suspension status

### Trigger password recovery

Sends the user a **recovery email** via the configured self-hosted mail path. The user receives a time-limited link and sets their own password.

- Administrators do **not** see or set passwords in plain text
- The action is recorded in the audit log

### Revoke all sessions

Ends all refresh sessions for the user in the database.

> **Important:** Already issued access JWTs may remain valid until they expire. To exclude someone immediately, also **suspend** the account.

### Suspend / unsuspend account

**Suspend** (normal administrative measure):

- Auth account is suspended
- All sessions are revoked
- Profile and business links (HR, documents, audit) **are preserved**
- User appears with *Suspended* status in the list

**Unsuspend** lifts the ban; the user can sign in again.

Confirmation via a security dialog describing the consequences.

### Permanently delete auth account

Removes the **login account** — not business data:

- Auth user is deleted
- Profile is marked inactive
- Roles and individual permission overrides are cleaned up
- **Business, document, and audit data are preserved** (audit compliance)

**Confirmation:** You must enter the target account email exactly. The delete button stays disabled until the input matches.

If technical dependencies (e.g. storage objects) prevent deletion, the account remains and the UI shows the specific blocker.

### Protected accounts

The following actions are **not possible** (buttons disabled, also blocked server-side):

| Situation | Blocked actions |
| --- | --- |
| **Your own account** | Suspend, delete, remove last admin role |
| **Last active administrator** of the tenant | Suspend, delete, remove last `roles.manage` role |

---

## Tab: Audit log

Chronological list of all tenant-scoped changes to the selected user account.

Each entry contains:

- **Action** (human-readable label)
- **Timestamp** (date and time)
- **Actor** (display name)
- **Change details** — safe values only (text, numbers, yes/no)

### Logged actions

| Action | When |
| --- | --- |
| Profile updated | Display name changed |
| Email updated | Auth email changed |
| Email sync failed | Auth changed, profile sync failed |
| Suspended / Unsuspended | Suspension status changed |
| Password recovery requested | Recovery email triggered |
| Sessions revoked | All sessions ended |
| Auth account deleted | Login account removed |
| Auth delete blocked | Deletion failed due to dependency |
| Role assigned / removed | Role change |
| Permission changed | Individual override set/removed |
| Role created / renamed / deleted | Tenant role management |
| Provisioned from employee | Account created from HR employee |

### What is never logged

Passwords, recovery tokens, session tokens, service keys, and other secrets are **never** stored in the log.

If there are no entries yet, an empty state is shown.

---

## Dialog: Manage roles

From the actions menu (⋯) in the page header you open tenant-wide role management.

### Create a new role

1. Enter a name in the field (non-empty after trim)
2. Click **Create role**

### Rename a role

- Each **tenant role** has an edit field and **Save**
- **System roles** (e.g. `admin`) are visible but cannot be renamed — marked with a *System* badge

### Delete a role

Only possible when:

- there are **no** user assignments left, **and**
- **no** permissions are bound to the role

Deletion requires confirmation in a security dialog.

---

## URL parameters (for internal links)

The page uses these query parameters:

| Parameter | Values | Default |
| --- | --- | --- |
| `userId` | Profile ID of the user | — |
| `tab` | `account`, `access`, `security`, `audit` | `account` |
| `q` | Search term | empty |
| `status` | `active`, `suspended` | empty (all) |
| `role` | Role ID | empty (all) |

**Example:** `/settings/access?userId=abc123&tab=security&status=active`

---

## Standard roles (reference)

Easy_ERP ships with typical tenant roles:

| Role | Short description |
| --- | --- |
| **admin** | Full access including user management |
| **gf** | Executive management |
| **hr** | Human resources |
| **finance** | Finance |
| **office** | Office/administration |
| **project_lead** | Project lead |
| **site_manager** | Site manager |
| **employee** | Employee |

The exact permission matrix depends on your configuration — see [RBAC permissions matrix](articles/rbac-permissions-matrix.md).

---

## FAQ

### What is the difference between suspend and delete?

**Suspend** is reversible: the user cannot sign in, all data remains. **Delete** removes only the auth account; business data and audit trails remain for compliance, but sign-in is no longer possible.

### Can I manage users from another tenant?

No. The page shows and edits only users of the **currently signed-in tenant**.

### Why do I still see activity after revoking sessions?

Access tokens (JWT) expire only when they reach their expiry. For immediate exclusion, suspend the account.

### Where do I create new users?

New login accounts are created e.g. via HR employees with account provisioning or your onboarding process. This page **manages** existing accounts — it is not a self-service registration form.

---

## See also

- [Roles and permissions (RBAC overview)](articles/rbac-roles-and-permissions.md)
- [RBAC permissions matrix](articles/rbac-permissions-matrix.md)
- [Getting started – setup](articles/getting-started-setup.md)
- [Support tickets and diagnostics](articles/support-tickets-and-diagnostics.md)
