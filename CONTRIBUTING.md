# Contributing to CapaSolve

## Workflow
1. Branch from `main` (`feature/…`, `fix/…`, `security/…`). Don't commit directly to `main`.
2. Keep pull requests focused. Describe what changed and how you tested it.
3. CI must be green: lint, typecheck, audit, unit tests, build, and the bundle secret guard.
   Preview deploys also run the Playwright suite.
4. At least one review is required. Security-sensitive changes (auth, `*.server.ts`, `src/server.ts`, `src/api/**`, `migrations/**`) need a second reviewer.

## Local checks before pushing
```bash
cd capasolve
npm run lint && npm run typecheck && npm test && npm run build
```

## Rules
- **No database, storage or AI access from browser code.** Use a server function in a `*.server.ts` file that validates its input (zod) and calls `requireOrgContext()` before anything else.
- **Never trust a client-supplied `orgId`.** Check ownership of every referenced id.
- **No secrets in `VITE_*` variables**, code or commits.
- **Schema changes go in a new numbered migration** with rollback notes ([`docs/DATABASE.md`](docs/DATABASE.md)).
- **Return generic errors to clients** (`toClientError`). Don't leak SQL or stack traces.
- **Add tests** for new server logic (both allowed and forbidden paths) and new user flows.
- **Avoid `any`.** Prefer real types or `unknown` plus narrowing.
- **Update docs** when behaviour changes: README, `docs/openapi.yaml`, `CHANGELOG.md`.

## Commit messages
Conventional style: `feat:`, `fix:`, `security:`, `docs:`, `refactor:`, `test:`, `chore:`.

## Reporting security issues
Don't open a public issue. See [`SECURITY.md`](SECURITY.md).
