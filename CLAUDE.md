# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Backend for "Neo Saloon" (a salon / beauty-products shop, Sri Lanka). Despite the repo name, it is currently **API-only**: all work lives in Next.js App Router route handlers under `app/api/`; `app/page.tsx` is still the create-next-app starter.

Stack: Next.js 16 (App Router), React 19, Prisma 7 + PostgreSQL via `@prisma/adapter-pg`, Zod 4, `jose` (JWT), `bcryptjs`, Tailwind 4.

## Commands

```bash
npm run dev            # next dev
npm run build          # next build (also type-checks)
npx prisma generate    # REQUIRED after clone or schema change — client output is gitignored
npx prisma migrate dev --name <name>   # create + apply a migration
npx prisma db seed     # runs `tsx prisma/seed.ts` (inserts the ADMIN user)
```

There is no lint script and no test suite. Verify changes with `npm run build` and by hitting the endpoints.

Env vars (`.env`, gitignored): `DATABASE_URL`, `JOSE_SECRET`.

## Architecture

- **Prisma 7 setup**: the datasource URL is configured in `prisma.config.ts` (not in `schema.prisma`). The client is generated to `app/generated/prisma` — import types/enums from `@/app/generated/prisma/client` or `@/app/generated/prisma/enums`, never from `@prisma/client`. Use the singleton in `lib/prisma.ts`.
- **Auth flow**: `POST /api/auth` verifies the bcrypt password and sets an httpOnly `login-token` cookie containing an HS256 JWT with `{ id, email, firstName, lastName, role, privileges }` (shape = `types/requestUser.ts`). Route handlers read it via `getUser(request)` in `utils/authentication.ts`.
- **Authorization is privilege-based only — never gate on `role`**, even if a requirement says "admin only". Use `isPrivileged(request, "<resource>:<action>")`, which checks the JWT's `privileges` array; define a new privilege string when needed. Existing ones: `users:read`, `users:edit`, `products:read`, `products:add`, `products:update`, `products:delete`. Privileges are baked into the JWT, so changes take effect only on next login.
- **Route conventions**: one `route.ts` per resource exporting `GET/POST/PUT/DELETE`; the target record is passed as an `?id=` query param (not dynamic segments). Lists use `getPaginationInfo` (`?pageNumber=&pageSize=`, defaults 1/10) and return `{ message, <items>, pagination: { pageNumber, pageSize, totalPages, totalCount } }`. Errors are `{ message }` with an HTTP status; Zod errors return `issues[0].message` as 400.
- **Validation**: Zod request schemas live in `types/dto/`. Fields a caller must not set (e.g. `role`, `privileges`, `password` on self-update) are blocked with `z.never().optional()`.
- **Products** are soft-deleted (`status = DELETED`). Callers with `products:read` see ACTIVE + INACTIVE; everyone else sees only ACTIVE. Updating `media` replaces all of a product's Media rows.
- Phone numbers are validated against the Sri Lankan mobile format `^(\+94|0)?7[0-9]{8}$`.

## Known quirks

- `PUT /api/users`: the `requestedUser.id !== id` branch is commented as (and behaves as) the *self*-update path — the condition is inverted.
- `types/dto/userUpdateByAdminRequest.ts` exports a schema named `UserSelfUpdateRequestSchema` (copy-paste); it is not used yet.
- The self-update DTO uses `profilePicture`, but the DB column and route use `profileImage`.
- Update handlers merge with `||`, so falsy values (`0`, `""`) cannot be written.
