# Roles and Permissions (RBAC)

**Overview:** Easy_ERP uses role-based access control (RBAC). Each user gets one or more roles; read, write, and manage rights in modules follow from that. Individual per-user exceptions are supported.

## Standard roles

| Role | Short description |
| --- | --- |
| **admin** | Full access including user management (`roles.manage`) |
| **gf** | Executive management |
| **hr** | Human resources |
| **finance** | Finance |
| **office** | Office/administration |
| **project_lead** | Project lead |
| **site_manager** | Site manager |
| **employee** | Employee |

Tenants can also create **custom roles** (see user and access management).

## Where to manage

**Users, roles, and permissions:** [Settings → Access](articles/settings-access-user-admin.md)

Detailed step-by-step guide for all tabs (Account, Roles, Security, Audit log): [User and access management](articles/settings-access-user-admin.md)

## Permission levels

Each module has three levels:

- **Read** — view data
- **Write** — create and change data
- **Manage** — extended administration functions

Tabular reference for all roles and modules: [RBAC permissions matrix](articles/rbac-permissions-matrix.md).

## See also

- [User and access management](articles/settings-access-user-admin.md)
- [RBAC permissions matrix](articles/rbac-permissions-matrix.md)
- [Getting started – setup](articles/getting-started-setup.md)
