# CapaSolve — Data Protection (GDPR) Notes

> Engineering reference describing what personal data the system processes and how. It is not
> legal advice. The customer-facing policy is the in-app `/privacy` page, which should be reviewed
> by counsel against this document.

## Roles
- **Customers (manufacturers)** are data controllers for their workspace data.
- **Digital Biz Tech (CapaSolve)** is the processor for workspace data, and the controller for account data. There is no billing during the beta.

## Personal data inventory

| Data | Where | Purpose | Retention |
|---|---|---|---|
| Name, email, avatar URL | `neon_auth.user`, `auth.users`, `public.profiles` | Account, sign-in, team display | While the account exists |
| Password hash, sessions, OAuth links | `neon_auth.*` (managed by Neon Auth) | Authentication | Sessions expire; deleted with the account |
| Organization membership and role | `organization_members` | Access control | While a member |
| Invitation email | `invitations` | Team invitations | Until accepted or expired; **TODO: purge expired after 30 days** |
| Audit events (actor id, action) | `audit_logs` | Security and accountability | **TODO: define (proposed 12 months)** |
| Production data (orders, materials, schedules) | `schedule_data`, object storage backups | Core service | While the workspace exists |
| IP address, user agent, referrer | Vercel logs, `rate_limits` key for browser error intake | Security, abuse prevention | Vercel log retention; `rate_limits` rows pruned after 1 day |
| Browser error reports | Logs / Sentry | Reliability | Sentry retention setting |

Production data normally contains **no** personal data. Customers should be told not to put
personal data in free-text order fields.

## Sub-processors

| Provider | Purpose | Data |
|---|---|---|
| Neon (Databricks) | Postgres, auth, object storage | All stored data |
| Vercel | Hosting, logs | Requests, logs |
| Mistral AI | AI schedule analysis (optional) | Aggregated schedule statistics and scenario details in prompts; no account data |
| Sentry (if enabled) | Error tracking | Error messages, stack traces, page URL |
| Google (if Google sign-in is used) | OAuth identity | Email, name, avatar |

Confirm data-processing agreements and hosting regions (EU vs US) for each provider. The Neon
project region determines where data is stored.

## Data subject requests — current process (manual)

| Request | How to fulfil today | Planned |
|---|---|---|
| Access / export | Workspace admin: **Settings → Workspace data → Export workspace** (JSON with plan, members, invitations, API key names, audit log). Other users: export their rows manually | Self-service export for non-admin users |
| Rectification | User edits their profile in Settings | — |
| Erasure (user) | Delete the `neon_auth.user` row (cascades sessions), then the `auth.users` row (cascades profile and memberships; `audit_logs.user_id` becomes NULL) | Self-service account deletion |
| Erasure (workspace) | Workspace admin: **Settings → Workspace data → Delete workspace** (deletes the `organizations` row, which cascades all tenant tables, and the `<orgId>/scheduler-state.json` backup) | Done |

Record every request and its completion date. Deadline: 1 month.

## Security measures
See [`SECURITY.md`](../SECURITY.md). Breach notification: within 72 hours to the supervisory
authority, and to affected customers without undue delay (see `OPERATIONS_RUNBOOK.md` §5).

## Open items
- [ ] Retention jobs: expired invitations, old audit logs
- [x] Self-service workspace export and deletion (admins). Sign-in account deletion is still manual by email.
- [ ] DPA template for customers (sub-processor list is on `/privacy`)
- [ ] Confirm data residency (Neon region) and document it on `/privacy`
