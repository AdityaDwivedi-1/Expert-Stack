---
name: Healthcare app stack decisions
description: Durable architectural decisions for MediConnect — JWT auth, booking locking, LLM fallback, date column handling
---

## JWT Auth
- Token stored in `localStorage` under key `auth_token`.
- `setAuthTokenGetter(() => localStorage.getItem("auth_token"))` is called once in `auth-context.tsx` at module scope (before the React tree renders).
- This wires all Orval-generated hooks to include the `Authorization: Bearer` header automatically.
- **Why:** The custom-fetch already supports `setAuthTokenGetter` — no manual header injection needed.

## Pessimistic locking for appointments
- `SELECT ... FOR UPDATE` via `tx.execute(raw SQL)` inside a `db.transaction()` block.
- Error messages `SLOT_BOOKED` / `SLOT_NOT_FOUND` are thrown and caught to distinguish 409 vs 404 responses.
- **Why:** Drizzle doesn't expose `.for("update")` on select; raw SQL in a transaction is the correct pattern.

## LLM with graceful fallback
- All LLM calls are in `lib/llm.ts` wrapped in try/catch.
- Falls back to `{ summary: "Summary temporarily unavailable", ... }` if the API call fails or env vars are missing.
- Checks `REPLIT_AI_OPENAI_BASE_URL` first (Replit managed AI), then `OPENAI_API_KEY`.
- **Why:** Users without an AI key still get a functioning app.

## Date column gotcha
- `lib/db` uses `date("date", { mode: "string" })` for calendar-only values.
- `AdminSetLeaveBody.date` is `zod.coerce.date()` (returns `Date`, not string).
- **Fix:** `rawDate instanceof Date ? rawDate.toISOString().split("T")[0] : String(rawDate)` before passing to Drizzle.
- **Why:** OpenAPI `format: date` → Orval generates `zod.coerce.date()` → JS Date object, but Drizzle PgDateString expects a string.

## DB lib rebuild rule
- After changing `lib/db/src/schema/`, run `pnpm run typecheck:libs` before typechecking any artifact.
- **Why:** Artifacts import types from `@workspace/db` compiled declarations; stale declarations cause TS2305 "no exported member" errors even when the source is correct.

## Admin slot generation
- When `POST /api/admin/doctors` runs, 10 slots/day × ~10 weekdays over the next 21 calendar days are auto-generated.
- Slot times: 09:00–11:30 and 14:00–16:30 in 30-minute blocks.
