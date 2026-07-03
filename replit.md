# MediConnect — Healthcare Appointment & Follow-up Manager

A full-stack healthcare platform where patients book appointments with doctors, doctors review AI-generated pre-visit summaries and submit post-visit notes, and admins manage the entire ecosystem.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at `/api`)
- `pnpm --filter @workspace/healthcare-app run dev` — run the frontend (port 25821, proxied at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: JWT (jsonwebtoken + bcryptjs), stored in localStorage, Bearer token on all requests
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, Wouter routing, TanStack Query

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all endpoints)
- `lib/api-zod/src/generated/` — Zod schemas generated from spec
- `lib/api-client-react/src/generated/` — TanStack Query hooks generated from spec
- `lib/db/src/schema/` — Drizzle ORM table definitions
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/auth.ts` — JWT sign/verify helpers
- `artifacts/api-server/src/lib/llm.ts` — LLM service with graceful fallback
- `artifacts/api-server/src/middlewares/authenticate.ts` — JWT auth middleware
- `artifacts/healthcare-app/src/pages/` — All frontend pages
- `artifacts/healthcare-app/src/lib/auth-context.tsx` — React auth context

## Architecture decisions

- **Contract-first**: OpenAPI spec drives both Zod validation and React Query hooks via Orval codegen.
- **JWT stored in localStorage**: `setAuthTokenGetter` wires the token into every API call automatically.
- **Pessimistic locking**: Appointment booking uses `SELECT ... FOR UPDATE` inside a transaction to prevent double-booking.
- **LLM with graceful fallback**: All AI calls are wrapped in try/catch; if the LLM is unavailable, "Summary temporarily unavailable" is returned instead.
- **Admin slot generation**: When a doctor is created via admin API, 2 weeks of weekday time slots are auto-generated (10 slots/day).
- **Date columns**: `date` columns use `mode: "string"` to store `YYYY-MM-DD` strings. `zod.coerce.date()` returns a `Date` object from parsed bodies — always convert to string before passing to SQL.

## Product

- **Patients**: Register, browse doctors by specialization/name, book appointments with time slot selection, view pre-visit AI summaries, cancel appointments, see post-visit summaries.
- **Doctors**: View today's schedule and upcoming appointments, generate pre-visit AI summaries from patient symptoms, submit clinical notes (marks appointment as completed), generate patient-friendly post-visit summaries.
- **Admins**: Add/remove doctors (with auto-generated time slots), set doctor leave (cancels affected appointments), view activity logs, see platform-wide stats.

## Demo accounts

All passwords: `password123`

| Role | Email |
|------|-------|
| Admin | admin@mediconnect.com |
| Doctor | doctor@mediconnect.com (Dr. Sarah Chen — Cardiology) |
| Patient | patient@mediconnect.com (Alice Johnson) |
| Doctors | dr.patel@mediconnect.com, dr.kim@mediconnect.com, dr.okafor@mediconnect.com, dr.martinez@mediconnect.com, dr.lee@mediconnect.com |

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `pnpm run typecheck:libs` must be run after changing `lib/db/src/schema/` before `api-server` typecheck will pass.
- `AdminSetLeaveBody.date` parses as a `Date` (from `zod.coerce.date()`). Convert with `.toISOString().split("T")[0]` before using with Drizzle's `PgDateString` column.
- Express 5: wildcard routes need `/{*splat}`, async handlers must return `Promise<void>`.
- Never call `pnpm dev` at workspace root — use `restart_workflow` instead.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
