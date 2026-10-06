# Lifafa

Lifafa is an India-first wedding-planning application for couples, trusted organisers, and accountless family contacts. **Lifafa is the authoritative product name**; older source documents may retain historical working names without changing their technical meaning.

This repository currently contains the production-oriented Next.js scaffold and three design-approved, provider-free surfaces:

- `/` — landing page
- `/sign-in` — authentication presentation and validation preview
- `/app` — dashboard preview using typed fixture data

No provider, database, authentication session, or product API is connected yet.

## Design sources

The supplied Stitch packages are the visual authority and remain unchanged:

- `Lifafa_Landing_page/`
- `Lifafa_Auth/`
- `Lifafa_Dashboard/`

Each contains `DESIGN.md`, `code.html`, and `screen.png`. Production components adapt their visual and interaction intent into accessible React without CDN Tailwind, remote icons, or copied prototype scripts.

**Design gate:** do not create a product page until its Stitch design and functional slice are approved. Dashboard labels for Events, Tasks, Budget, Families & RSVP, Invitation, Photos, and Settings are intentionally non-interactive because those page designs do not exist yet.

## Prerequisites

- Node.js 24.21.0
- pnpm 12.8.1

```bash
corepack enable
corepack prepare pnpm@12.8.1 --activate
pnpm install --frozen-lockfile
```

The repository pins Node in `.node-version` and package-manager/runtime constraints in `package.json`.

## Commands

```bash
pnpm dev
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
pnpm test:e2e
```

Copy `.env.example` to a local ignored file only when an implemented feature needs configuration. Never commit secrets.

## Architecture

Lifafa will remain one deployable Next.js modular monolith. Planned business modules are identity, memberships, weddings, events, tasks, budget, families, invitations, RSVP, buffet, media, and email. Modules are added only with executable vertical slices; empty feature folders are prohibited.

Dependency direction:

```text
App UI or Route Handler
  → application service
  → repository/provider port
  → infrastructure adapter
```

Rules:

- Route Handlers are thin controllers and call one application operation.
- React components and Route Handlers never access Mongoose directly.
- Mongoose stays in module infrastructure and its documents never cross into API DTOs or UI.
- Domain/application code does not import framework, database, or provider packages.
- Modules do not import another module’s infrastructure.
- Wedding is the tenant boundary; tenant context is derived server-side from session and membership.
- Authenticated request data never establishes authority with `weddingId`.
- Tenant repositories receive trusted context and expose no unscoped tenant lookup.
- Photos belong in Cloudflare R2; MongoDB stores metadata only.
- Import-boundary lint rules will be added when real module layers exist.

Reserved API namespaces are documented in `docs/lifafa-api-design.md`; no placeholder Route Handlers are created.

## Design system

Shared Stitch tokens live in `src/styles/tokens.css`:

- Newsreader display typography
- Plus Jakarta Sans product typography
- Jamun plum, patina teal, sage, and warm paper surfaces
- Hairline borders and restrained chromatic shadows
- WCAG-focused focus, target, reflow, and reduced-motion defaults

Fonts load through `next/font`; external prototype assets are not hotlinked.

## Tests

- Vitest and Testing Library cover component state, semantics, and presentation contracts.
- Playwright covers the three approved routes on desktop Chromium and a mobile Chromium profile.
- MongoDB integration tests will be added with Mongoose and must use a transaction-capable replica set or isolated Atlas test database.
- k6 arrives only after real APIs exist.

## First functional slice

The next slice is verified email sign-in → atomic draft Wedding/Admin membership creation → server-derived tenant context → approved dashboard. MongoDB Atlas, Mongoose, Zod, Auth.js, Resend, Upstash Redis, and Sentry are deferred until that slice. Wedding creation UI remains blocked until its Stitch design exists.

## Deferred providers and dependencies

- Auth.js, MongoDB adapter, MongoDB driver, Mongoose, Zod
- Resend
- Upstash Redis and rate limiting
- Sentry
- Inngest
- Cloudflare R2 SDK and image processing
- QR, CSV, OpenAPI, and k6 tooling

See `docs/` for product, architecture, database, and API decisions.
