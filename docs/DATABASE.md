# CapaSolve — Database Reference

Neon Postgres. The schema is built by two layers:

1. **Baseline:** `capasolve/scripts/migrate-neon.mjs`, idempotent (`CREATE … IF NOT EXISTS`). Frozen; do not add changes here.
2. **Versioned migrations:** `capasolve/migrations/NNNN_name.sql`, applied in order by `scripts/run-migrations.mjs` and recorded in `public.schema_migrations` with a checksum.

```bash
npm run db:migrate:status   # what is pending
npm run db:migrate          # baseline + pending migrations
```

## Schemas

| Schema | Owner | Contents |
|---|---|---|
| `neon_auth` | Neon Auth (managed) | `user`, `session`, `account`, `verification`. Never written by the app; read only for session verification. |
| `auth` | App | `auth.users`, a mirror of auth users (synced from `neon_auth.user` by trigger), FK target for app tables |
| `public` | App | Tenant data (below) |

## Tenancy model

`organizations` is the tenant. Every tenant table has `org_id` directly, or reaches it through a
parent (`schedule_data` → `schedules`, `daily_capacity_overrides` → `capacity_profiles`).
The application resolves `org_id` from the caller's session or API key and scopes every query to it
(`src/lib/session.server.ts`). Row-level security (migration 0003) adds a second layer for
non-owner database roles.

## Tables (`public`)

| Table | Key columns | Notes |
|---|---|---|
| `organizations` | `id`, `name`, `slug` (unique), `plan` (FREE/PRO/ENTERPRISE) | Tenant root |
| `organization_members` | `org_id`, `user_id` → `auth.users`, `role` (ADMIN/DEVELOPER/GUEST) | Unique (`org_id`, `user_id`) |
| `invitations` | `org_id`, `email`, `role`, `token` (unique), `expires_at`, `accepted_at` | 7-day tokens; accepted only by the invited email |
| `profiles` | `id` → `auth.users`, `full_name`, `avatar_url`, `job_title` | |
| `schedules` | `id`, `org_id`, `name`, `created_by` | Primary plan per org |
| `schedule_data` | `schedule_id` (PK), `data` JSONB | Orders, processes, settings, slots |
| `scheduler_configs` | `schedule_id` (unique), solver flags | |
| `schedule_execution_logs` | `schedule_id`, `org_id`, counts, `duration_ms`, `status` | |
| `machine_groups` | `org_id`, `code` | Unique (`org_id`, `code`) |
| `machines` | `org_id`, `machine_group_id`, `code`, `is_active` | Unique (`org_id`, `code`) |
| `capacity_profiles` | `org_id`, capacity %, working hours, `is_default` | |
| `daily_capacity_overrides` | `profile_id`, `date`, capacity %, `is_holiday` | Unique (`profile_id`, `date`) |
| `api_keys` | `org_id`, `key_hash` (SHA-256, unique), `prefix`, `name`, `scopes[]`, `revoked_at`, `last_used_at` | Raw keys are never stored |
| `audit_logs` | `org_id`, `user_id`, `action`, `details` | Invitations, member removal, API keys |
| `subscriptions` | `org_id` (unique), Stripe ids, `plan`, `status` | Unused: there is no billing during the beta |
| `rate_limits` | (`key`, `window_start`) PK, `count` | Shared rate-limit counters; pruned automatically |
| `schema_migrations` | `version`, `checksum`, `applied_at` | Migration bookkeeping |

## Triggers and functions

| Object | Purpose |
|---|---|
| `on_auth_user_created` → `handle_new_user_signup()` | Creates a profile, a personal organization (ADMIN) and a default capacity profile for each new `auth.users` row. Unused personal orgs are deleted when the user accepts an invitation. |
| `trg_sync_neon_auth_user` → `sync_neon_auth_user_to_auth_users()` | Mirrors `neon_auth.user` into `auth.users` |
| `current_app_org_id()` | Reads `app.org_id` for RLS policies |
| `get_user_role_in_org`, `is_org_member` | Helpers (SECURITY DEFINER, `search_path` pinned) |

## Migration history

| Version | Change |
|---|---|
| baseline | Core schema, triggers, indexes |
| `0001_api_keys_scopes_revocation` | `api_keys.scopes`, `api_keys.revoked_at` |
| `0002_rate_limits` | `rate_limits` table |
| `0003_rls_tenant_isolation` | RLS on all tenant tables, tenant policies, `search_path` pins |
| `0004_schedules_one_per_org` | Unique `schedules(org_id)`; stops with a message if an org already has duplicates |

## Writing a migration

1. Create `capasolve/migrations/NNNN_short_name.sql` (next number, lowercase, underscores).
2. Make it safe to run inside a transaction, and prefer `IF NOT EXISTS` / `IF EXISTS`.
3. Add a `-- Rollback:` comment block with the exact SQL to undo it.
4. Apply it on a **Neon branch** first and test the app against that branch.
5. Never edit a migration after it has been applied anywhere. The runner rejects checksum changes.
