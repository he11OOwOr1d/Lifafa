# Sutriva — V1 System Architecture

**Document type:** System Architecture  
**Status:** Architecture decisions agreed to date  
**Working product name:** Sutriva  
**Scope:** Technical architecture only; product requirements are defined separately

## 1. Architecture goals

The architecture must:

- Support the approved wedding-planning V1 as a maintainable modular monolith.
- Treat each wedding as an isolated tenant.
- Keep guest invitation, RSVP, gallery, and upload flows accountless.
- Make cross-wedding data access difficult to introduce accidentally.
- Support direct image uploads and durable asynchronous processing.
- Remain simple enough for a portfolio-quality V1 while demonstrating production-oriented design.
- Scale to the agreed V1 load without microservices or unnecessary infrastructure.
- Remain understandable, testable, and explainable through explicit module boundaries and ADRs.

## 2. Confirmed technology stack

| Area                      | Decision                                                                |
| ------------------------- | ----------------------------------------------------------------------- |
| Architecture style        | TypeScript modular monolith                                             |
| Frontend                  | Next.js with React                                                      |
| Backend                   | Node.js through Next.js Route Handlers and server-side modules          |
| Language                  | Strict TypeScript across application, jobs, tests, and shared contracts |
| Deployment                | Vercel                                                                  |
| Database                  | MongoDB Atlas managed cluster                                           |
| MongoDB access            | Mongoose                                                                |
| Runtime validation        | Zod                                                                     |
| Member authentication     | Auth.js email/password credentials with JWT sessions                    |
| Transactional email       | Resend                                                                  |
| Guest invitation email    | Resend, selected batches of up to 25, orchestrated through Inngest      |
| Object storage            | Cloudflare R2                                                           |
| Background workflows      | Inngest                                                                 |
| Distributed rate limiting | Upstash Redis                                                           |
| Error monitoring          | Sentry                                                                  |
| Logs                      | Structured Vercel/application logs with request correlation IDs         |
| Unit tests                | Vitest                                                                  |
| Integration tests         | Vitest against MongoDB test infrastructure                              |
| End-to-end tests          | Playwright                                                              |
| Load tests                | k6                                                                      |

## 3. Architectural style

Sutriva will be a **modular monolith** deployed as one Next.js application.

The system is one deployable application, but code is divided into business modules with explicit boundaries. React components, Route Handlers, domain services, repositories, and infrastructure concerns must not be mixed together indiscriminately.

The normal request path is:

```text
Browser
  → Next.js Route Handler
  → Authentication or capability-token resolution
  → Zod request validation
  → Domain service
  → Tenant-scoped repository
  → MongoDB Atlas
```

Asynchronous media/email work follows:

```text
Route Handler or domain service
  → Persist job/outbox state in MongoDB where required
  → Emit Inngest event
  → Inngest workflow executes retryable work
  → External provider or R2 operation
  → Persist final state in MongoDB
```

### 3.1 Why a modular monolith

- One deployment and one primary codebase keep V1 operationally simple.
- Business transactions remain local to one application and database.
- Modules make future extraction possible without paying microservice costs now.
- Shared authentication, authorization, validation, logging, and tenancy controls remain consistent.
- The architecture is easier to test and explain than distributed services.

### 3.2 Explicitly rejected for V1

- Microservices.
- Kubernetes.
- Database sharding.
- Multi-region writes.
- GraphQL.
- Event-streaming infrastructure.
- Redis-backed BullMQ workers.
- Storing photos inside MongoDB.
- Processing large images synchronously in normal web requests.

## 4. High-level architecture

```text
┌──────────────────────────────────────────────────────────────┐
│                         Web clients                          │
│ Members (/app/*) · Public (/w/*) · Token guest surfaces     │
└──────────────────────────────┬───────────────────────────────┘
                               │ HTTPS
┌──────────────────────────────▼───────────────────────────────┐
│                    Next.js modular monolith                  │
│                                                              │
│  UI / RSC / Client Components                                │
│  Route Handlers                                               │
│  Auth + Capability Resolution                                 │
│  Domain Services                                              │
│  Tenant-Scoped Repositories                                   │
│  Provider Adapters                                            │
└───────┬────────────┬────────────┬───────────────┬─────────────┘
        │            │            │               │
        ▼            ▼            ▼               ▼
 MongoDB Atlas   Cloudflare R2  Upstash Redis   Resend
 application      photo data    rate limits     email
 data/state
        │            ▲
        │            │
        └──────► Inngest workflows ◄────── Provider webhooks
                  image/email jobs

Monitoring: Sentry + structured logs + Vercel/Inngest dashboards
```

## 5. Application surfaces and route boundaries

Sutriva uses three trust surfaces with distinct authentication and authorization models.

### 5.1 Private member surface

```text
/app/*
```

For authenticated Admins and Organisers only.

Examples:

```text
/app/dashboard
/app/events
/app/tasks
/app/budget
/app/families
/app/invitation
/app/photos
/app/settings
```

Requirements:

- Auth.js session required.
- Verified email required.
- Active or archived wedding membership resolved server-side.
- Every business operation passes through membership and role authorization.
- Archived wedding access is read-only except for explicitly allowed Admin actions.

### 5.2 Optional public wedding surface

```text
/w/:slug
```

An Admin must explicitly enable this surface.

It displays only curated public content selected by an Admin, such as:

- Couple names and approved message.
- Cover image.
- Explicitly public events.
- Public-within-wedding albums.
- Public contact information when enabled.

Rules:

- The public page never grants RSVP authority.
- Family-only ceremonies are never included automatically.
- Publishing requires an exact preview and privacy warning.
- Public pages and galleries should not be search-indexed in V1 unless this decision is deliberately changed later.

### 5.3 Token-protected guest surfaces

```text
/invite/:token
/gallery/:token
/upload/:token
```

No guest account is required.

Capabilities are intentionally separated:

- Invitation token: view one family invitation and edit that family’s RSVP while open.
- Gallery viewer token: view one unlisted album.
- Upload token: upload to one album; it grants no view, edit, or delete authority.

A bearer token grants its defined capability to whoever possesses it. Forwarding cannot be prevented, so exposed data must remain minimal and every token must be independently revocable and rotatable.

## 6. Module boundaries

Recommended top-level business modules:

```text
src/
  modules/
    identity/
    memberships/
    weddings/
    events/
    tasks/
    budget/
    families/
    invitations/
    rsvp/
    buffet/
    media/
    email/
    vendors/
  shared/
    auth/
    tenancy/
    validation/
    security/
    rate-limit/
    database/
    observability/
    errors/
    idempotency/
    config/
```

The `vendors` boundary is reserved but does not provide Google Places discovery in V1.

### 6.1 Internal module structure

Each substantial module should follow a consistent shape:

```text
module/
  domain/
    entities.ts
    value-objects.ts
    rules.ts
    errors.ts
  application/
    services.ts
    commands.ts
    queries.ts
    dto.ts
  infrastructure/
    mongoose-model.ts
    repository.ts
    provider-adapter.ts
  presentation/
    schemas.ts
    route-mappers.ts
```

This is a separation guideline, not a requirement to create empty files or excessive abstractions. Small modules may combine files while preserving dependency direction.

### 6.2 Dependency rules

- UI and Route Handlers may call application services.
- Application services may call repository/provider interfaces.
- Infrastructure implements those interfaces.
- Domain rules must not import React, Next.js, Auth.js, Mongoose, Resend, R2, Inngest, or Upstash.
- Mongoose documents must not leak directly into UI or API responses.
- Route Handlers must not contain business rules.
- React components must not perform direct database access.

## 7. Authentication architecture

### 7.1 Member authentication

Authenticated members currently use Auth.js Credentials with email/password and JWT sessions. Passwords are scrypt-hashed before persistence. Outbound mail is disabled, so an account email is not verified by this flow.

Flow:

```text
Member creates account or requests sign-in
  → Normalize email and rate-limit account attempts
  → Signup stores a scrypt password hash in MongoDB
  → Auth.js verifies the submitted password
  → Auth.js issues a signed JWT session cookie
  → Application resolves membership and tenant context
```

This flow does not prove control of the email address. Keep `emailVerified` null. Do not enable email-based account recovery or member-invitation acceptance until an email verification channel is restored or replaced by another verified factor.

### 7.2 Wedding-member invitation acceptance

Member invitations must be bound to the exact normalized invited email.

```text
Admin creates member invitation
  → Invitation stores wedding, role, normalized email, expiry, status
  → An outbound email provider sends the member invitation (currently disabled)
  → Recipient signs in through Auth.js
  → Application compares session email with invited email only after email verification is implemented
  → Application re-checks invitation validity and one-active-wedding rule
  → Membership is created atomically
  → Invitation becomes accepted
```

Rules:

- The invitation token identifies a pending invitation but does not authenticate the recipient.
- Invitation acceptance remains unavailable while accounts cannot prove control of their email address.
- Member invitation emails are not delayed in a batch queue.
- Acceptance revalidates expiry, status, role, email, last-Admin rules where relevant, and active-wedding constraints.
- Concurrent acceptance must create at most one membership.

### 7.3 Session model

- Use secure, HTTP-only, same-site cookies.
- Production cookies require HTTPS.
- Session lookup resolves the authenticated user but not a client-supplied tenant.
- Revoking membership must invalidate authorization immediately even if the Auth.js session remains valid for other allowed account actions.
- Authentication and authorization remain separate: a valid session does not imply wedding access.

### 7.4 Why not fully custom authentication

Auth.js provides established handling for credentials callbacks and signed session cookies. Password hashing is handled with Node's scrypt implementation; application-specific membership and tenant authorization remain custom. Avoid inventing custom session or token protocols.

## 8. Multi-tenancy architecture

### 8.1 Tenant definition

A **Wedding** is the tenant boundary.

Every tenant-owned document must contain an immutable `weddingId`, including events, tasks, expenses, family invites, RSVP records, buffet menus, albums, photo metadata, and guest-email jobs.

Users are global identities. Wedding memberships connect users to tenants and roles.

### 8.2 Trusted tenant context

Authenticated routes must derive tenant context from the server-side session and membership, never directly trust a `weddingId` supplied in URL parameters, JSON bodies, forms, or query strings.

```text
Auth.js session
  → userId
  → active membership lookup
  → trusted TenantContext { weddingId, userId, role, lifecycle }
  → service/repository operation
```

A client-supplied wedding identifier may be used only as an expected reference and must match the trusted context before use.

### 8.3 Tenant-scoped repositories

Protected repositories must be constructed with a `TenantContext` or immutable trusted `weddingId`.

Conceptual pattern:

```ts
const context = await requireTenantContext(session)
const taskRepository = createTaskRepository(context)
await taskRepository.findById(taskId)
```

The repository internally queries:

```ts
{ _id: taskId, weddingId: context.weddingId }
```

It must not expose a normal protected method that queries tenant-owned records only by `_id`.

Recommended repository API:

```ts
interface TenantRepository<T> {
  findById(id: string): Promise<T | null>
  list(query: TenantQuery): Promise<Page<T>>
  create(input: CreateInput): Promise<T>
  update(id: string, change: UpdateInput): Promise<T>
  archive(id: string): Promise<void>
}
```

The `weddingId` is injected when creating the repository, not accepted repeatedly from controllers.

### 8.4 Cross-tenant protection

- Every tenant-owned query includes `weddingId`.
- Compound indexes begin with `weddingId` for tenant-scoped access patterns where appropriate.
- Unique constraints that are unique only inside a wedding include `weddingId`.
- Object-storage keys include non-guessable wedding/album identifiers but are never authorization mechanisms.
- Signed media operations are issued only after tenant/capability authorization.
- Cross-wedding ID substitution tests are mandatory for every module.
- Admin-only cross-tenant support tooling, if ever added, must live outside normal repositories and require explicit audited elevation.

## 9. MongoDB Atlas architecture

### 9.1 Cluster requirements

Use a MongoDB Atlas deployment that supports:

- Replica-set transactions.
- Unique and compound indexes.
- TTL indexes where appropriate.
- Connection pooling compatible with Vercel/serverless execution.
- Automated backups for the chosen environment/tier where available.
- Region selection close to the main application audience and Vercel functions, preferably Mumbai/India-compatible placement when supported.

### 9.2 Mongoose usage

Mongoose handles:

- Persistence schemas.
- Index definitions.
- Serialization mapping.
- Database sessions and transactions.
- Optimistic or explicit concurrency where required.

Zod remains the boundary validator. Mongoose schema validation is defense-in-depth, not the only request validation layer.

### 9.3 Embedding versus references

Use references/separate collections for high-growth, independently queried entities:

- Memberships.
- Events.
- Tasks.
- Expenses.
- Family invitations.
- Family-event RSVP records.
- Albums.
- Photo metadata.
- Email jobs/messages.

Small bounded structures may be embedded:

- Wedding profile/settings.
- User comfort preferences.
- Small buffet menu sections if they remain bounded and are always loaded with one event.
- Provider status metadata where history is not required.

Avoid unbounded arrays inside Wedding, Family, Event, or Album documents.

### 9.4 Required consistency controls

Use database constraints and transactions for:

- One draft/active wedding membership per user.
- Exactly one RSVP record per family-event pair.
- Accepting a member invitation and creating membership.
- Wedding archive/reopen lifecycle changes.
- Last-Admin protections.
- RSVP replacement/update and aggregate correctness.
- Storage quota reservation/finalization/release.
- Idempotent email batch creation.

### 9.5 Index strategy

Expected indexes include:

- Membership: user and active lifecycle lookup.
- Membership: `{ weddingId, userId }` unique.
- Event: `{ weddingId, state, position }`.
- Task: `{ weddingId, status, assigneeId, dueDate }`.
- Expense: `{ weddingId, categoryId, status }`.
- Family: `{ weddingId, normalizedPhone }` plus search-support indexes.
- Family-event assignment/RSVP: `{ weddingId, familyId, eventId }` unique.
- Album: `{ weddingId, visibility, state, position }`.
- Photo: `{ weddingId, albumId, createdAt }`.
- Pending invitation: token hash unique and expiry/status indexes.
- Email message: `{ weddingId, batchId, status }`.

Final indexes must be driven by actual query shapes and verified with query plans at target dataset sizes.

## 10. API architecture

### 10.1 API style

Use Next.js Route Handlers as thin REST-style controllers over application services.

Responsibilities of Route Handlers:

1. Resolve authentication or guest capability.
2. Apply endpoint-specific rate limiting.
3. Enforce request content type and size.
4. Parse and validate with Zod.
5. Call one application service.
6. Map known domain errors to stable HTTP responses.
7. Return a safe DTO.

Route Handlers must not directly manipulate Mongoose models.

### 10.2 Internal versus public APIs

- `/api/app/*`: Auth.js session plus tenant/role authorization.
- `/api/public/weddings/:slug/*`: Curated public data only.
- `/api/invitations/:token/*`: Family invitation capability.
- `/api/galleries/:token/*`: Viewer capability.
- `/api/uploads/:token/*`: Upload-session capability.
- `/api/webhooks/resend`: Resend provider events.
- `/api/inngest`: Inngest execution endpoint.
- `/api/auth/*`: Auth.js endpoints.

Tokens should not be repeated in JSON request bodies when already present in the route.

### 10.3 Request/response conventions

- Zod schemas define external input contracts.
- Output DTOs explicitly select safe fields.
- Unknown input fields are rejected or stripped according to a consistent policy.
- Domain errors map to stable machine-readable codes plus plain-language messages.
- Pagination is mandatory for families, tasks, expenses, albums, and photos.
- Cursor pagination is preferred for photos and large chronological feeds.
- APIs use idempotency keys for operations where network retries can duplicate effects.

## 11. Capability-token security

Invitation, gallery viewer, and uploader tokens are separate high-entropy bearer capabilities.

### 11.1 Storage and lookup

- Generate tokens using a cryptographically secure random source.
- Send the raw token only to the recipient/client.
- Store a one-way hash or keyed digest in MongoDB.
- Look up by safe token fingerprint/hash, not raw token storage.
- Never log raw tokens.
- Never include tokens in analytics or Sentry payloads.

### 11.2 Token metadata

Each capability record should include:

- Token hash/fingerprint.
- Wedding and resource identifiers.
- Capability type.
- State: active, revoked, rotated, disabled.
- Created and updated timestamps.
- Optional last-used metadata that avoids collecting unnecessary identity.
- Rotation lineage where needed for audit/debugging.

### 11.3 Rotation and revocation

- Rotation creates a new token and immediately revokes the prior token.
- Revocation must take effect at the authorization layer without waiting for cache expiry.
- Invitation token rotation does not delete RSVP data.
- Viewer and uploader tokens rotate independently.
- Archival disables upload capabilities while preserving allowed viewer capabilities.

## 12. Rate limiting and load protection

Use Upstash Redis for distributed atomic limits across Vercel instances. Upstash is only for rate limits and small ephemeral security counters; it is not the primary database or job queue.

### 12.1 Rate-limit scopes

Apply different policies to:

- Magic-link requests: normalized email fingerprint plus IP/network signal.
- Member invitations: authenticated user plus wedding.
- Member-invitation acceptance: invite fingerprint plus account/IP signal.
- Public wedding pages: IP burst control.
- Invitation/gallery token lookup: IP plus token fingerprint.
- RSVP reads/writes: token fingerprint plus IP signal.
- Upload-session creation: uploader token fingerprint plus IP.
- Upload finalization: upload session plus uploader token.
- Guest email batches: wedding plus authenticated sender.
- Link rotation: authenticated user plus wedding/resource.

Do not treat IP as a stable identity because families and mobile networks share addresses.

### 12.2 Load limits

Confirmed media limits:

- 10 MB maximum source image.
- 20 images per upload batch.
- 2 GB normalized media storage per wedding.
- Guest email batch selection maximum: 25 family invitations.

Recommended initial request-size defaults, to validate during implementation:

- General JSON/form API body: 1 MB maximum.
- CSV import: 5 MB maximum plus a row-count limit.
- Member invitation body: small fixed schema only.
- RSVP body: small fixed schema only.
- Images bypass the Next.js request body and upload directly to R2 through short-lived signed upload authorization.

Every limit must be enforced before expensive parsing or processing where the runtime permits.

## 13. Email architecture

### 13.1 Provider

Resend is reserved for future transactional email workflows:

- Wedding-member invitations.
- Optional selected guest invitation batches.

The current authentication flow does not send email or verify account email addresses. Domain verification and sender identity will be required before enabling email workflows.

### 13.2 Immediate security emails

Member invitations, when enabled, must be sent immediately. They are not grouped into guest-style batches. Password reset and email verification are unavailable while authentication email is disabled.

Requirements:

- Rate-limited request endpoints.
- Idempotent provider requests where supported.
- Generic auth responses that avoid account enumeration.
- Provider errors recorded without exposing email content or tokens.

### 13.3 Guest invitation batches

A manager may select up to 25 family invitations and send one unique family link per email.

Flow:

```text
Manager selects families and previews message
  → Server validates role, tenant, recipients, and batch limit
  → MongoDB batch/message records created idempotently
  → Inngest event emitted
  → Inngest sends messages individually through Resend
  → Each message stores provider ID and result
  → Resend webhook updates bounce/failure state
  → Manager sees Queued / Sent to provider / Failed
  → Failed messages may be retried deliberately
```

Excluded:

- Marketing campaigns.
- Open/click tracking.
- Scheduled sequences.
- Automated reminders.
- Newsletter-style unsubscribe workflows.

Provider acceptance means “sent to provider,” not delivered or read.

### 13.4 Why Inngest instead of a MongoDB polling queue

MongoDB stores durable application state, but Inngest handles execution, retry, concurrency, and workflow visibility. A home-grown polling worker would add scheduling, locking, retry, deployment, and monitoring complexity without improving the product.

## 14. Media architecture

### 14.1 Storage model

Cloudflare R2 stores image objects. MongoDB stores metadata, ownership, album relationships, processing status, dimensions, sizes, checksums, and object keys.

Do not store image binaries in MongoDB.

### 14.2 Upload lifecycle

```text
Guest opens /upload/:token
  → Server validates uploader capability and rate limit
  → Server validates quota availability
  → Server creates short-lived upload session
  → Client uploads source directly to private R2 staging key
  → Client/server finalizes upload metadata
  → Inngest workflow validates and decodes image
  → EXIF/GPS removed
  → Normalized high-quality master created
  → Thumbnail/display variants created
  → Raw source deleted
  → MongoDB photo becomes READY
  → Image appears in album
```

The product decision says valid uploads appear immediately. Architecturally, “immediately” means after required validation and safe normalization complete, without manual moderation. The UI should display a short processing state rather than exposing unvalidated source data.

### 14.3 Retained media

Retain:

- One normalized high-quality image without source metadata.
- Required display-size derivative(s).
- Thumbnail(s).

Delete:

- Raw uploaded source after successful processing.
- Abandoned staging objects after a cleanup window.
- Failed or rejected objects according to cleanup policy.

### 14.4 Validation

- Allow JPEG, PNG, and WebP only.
- Validate file signature, decoded content, dimensions, and size.
- Reject malformed, decompression-bomb-like, unsupported, or over-limit files.
- Do not trust extension or browser MIME alone.
- Strip metadata and normalize orientation.
- Bound image dimensions and processing resource usage.

### 14.5 Quota consistency

Use a reservation model:

1. Reserve estimated quota before upload authorization.
2. Finalize actual normalized size transactionally.
3. Release unused reservation.
4. Release quota after deletion completion.
5. Periodically reconcile MongoDB usage against R2 inventory.

Concurrent uploads must not exceed wedding quota.

### 14.6 Delivery

- R2 objects remain private by default.
- Serve immutable processed variants through controlled signed delivery or a configured delivery/CDN layer.
- Use versioned object keys to enable long cache lifetimes.
- Viewer authorization occurs before issuing access where required.
- Public-within-wedding media is discoverable only through the enabled wedding surface; it is not automatically an open bucket.

## 15. Inngest workflow architecture

Initial workflows:

- `photo.upload.finalized`: validate, normalize, remove metadata, generate variants, update state.
- `photo.delete.requested`: revoke visibility, remove objects, update quota.
- `media.staging.cleanup`: remove abandoned uploads.
- `media.quota.reconcile`: compare metadata and storage.
- `guest-email.batch.created`: fan out controlled individual sends.
- `guest-email.send.requested`: send one invitation with retry/idempotency.
- `wedding.delete.requested`: coordinate structured and media deletion.

Requirements:

- Every workflow is idempotent.
- Retries do not duplicate photos, messages, or quota deductions.
- Concurrency is limited per wedding where operations affect shared quotas/state.
- Permanent failures are visible in Inngest and application status.
- Workflow payloads contain identifiers, not raw personal content or bearer tokens where avoidable.

## 16. Accessibility and older-adult usability architecture

Sutriva uses one simple core interface, not a separate elderly mode.

### 16.1 Default interface requirements

- Plain, concrete language.
- One dominant action per step/screen.
- Visible labels; placeholders never replace labels.
- 48×48 px comfortable touch targets.
- Minimum 16 px mobile form-control text to prevent iOS zoom.
- Text and icons together for important status/actions.
- No hover-only functionality.
- Clear Back, Save, Cancel, and recovery paths.
- Review summaries before final/destructive actions.
- Undo for reversible actions where practical.
- Explicit success, loading, empty, and error states.
- Keyboard and screen-reader operation.
- 200% zoom and 320 px reflow support.
- WCAG 2.1 AA target for core flows.

### 16.2 Comfort preferences

Persist per authenticated member:

- Text size: standard or large.
- Density: comfortable or compact.
- Motion: system/default or reduced.

These preferences change presentation, not available capabilities or navigation semantics.

Guest surfaces should prioritize comfortable defaults because guests do not have accounts or persisted member preferences. Respect browser/OS reduced-motion and text/zoom behavior.

## 17. Vendor discovery boundary

Vendor discovery is deferred to V1.1.

V1 includes only optional vendor/payee text on expenses. The codebase reserves a `vendors` module boundary but does not call Google Places.

Proposed V1.1 behavior:

- Default search location to wedding city.
- Allow Admin/Organiser to change location.
- Search by category, text, and radius.
- Show list/map results with required Google attribution.
- Apply API-key restrictions, quota controls, caching within provider terms, and cost monitoring.
- Separate external place records from internally saved vendor notes.

No Google Places dependency or billing is required for V1.

## 18. Deployment architecture

### 18.1 Vercel

Vercel hosts:

- Next.js application.
- React Server Components/pages.
- Route Handlers.
- Auth.js endpoints.
- Provider webhooks.
- Inngest handler endpoint.

The application remains stateless between requests.

### 18.2 External managed services

- MongoDB Atlas: authoritative application data.
- Cloudflare R2: image storage.
- Inngest: durable background workflows.
- Resend: transactional/batched email delivery.
- Upstash Redis: distributed rate limits.
- Sentry: errors and performance monitoring.

### 18.3 Environment separation

Use separate development, test, preview/staging, and production resources or logically isolated configurations.

At minimum:

- Separate production and non-production MongoDB databases.
- Separate R2 prefixes/buckets and credentials.
- Separate Auth.js secrets and callback URLs.
- Separate Resend test/production sender configuration.
- Environment-scoped Inngest events and signing keys.
- Environment-scoped Upstash keys/limits.
- Separate Sentry environments/releases.

Never use production personal data in tests or preview deployments.

## 19. V1 scale design targets

Validate using synthetic data for:

- 100 simultaneously active weddings.
- 25 events per wedding.
- 1,000 family invitations per wedding.
- 2,000 tasks per wedding.
- 2,000 expense records per wedding.
- Aggregate attendance counts up to 10,000 per wedding.
- 2 GB normalized image storage per wedding.
- 25–50 concurrent users across member, RSVP, gallery, and upload flows.

These are engineering targets, not mandatory user-created minimums.

## 20. Performance strategy

- Paginate all potentially large collections.
- Use cursor pagination for photos and chronological feeds.
- Index actual tenant-scoped query patterns.
- Avoid N+1 database access.
- Cache curated public content safely.
- Use token-aware cache keys for bearer surfaces.
- Invalidate/version caches after publish, revocation, rotation, deletion, or archive.
- Deliver immutable image variants with long-lived cache headers.
- Keep large file bytes out of Next.js/Vercel request bodies.
- Move expensive image processing to Inngest.
- Add Redis caching only if measurements justify it; Upstash is initially used only for rate limits.

Performance targets:

- Authenticated non-media API p95 ≤ 500 ms under target load.
- Public invitation/RSVP API p95 ≤ 500 ms.
- Largest target dashboard API p95 ≤ 1 second.
- Invitation/RSVP usable content ≤ 3 seconds at p75 on representative mobile conditions.
- Planned-load error rate < 1%, excluding intentional validation/rate-limit responses.
- RSVP correctness 100% under retry/concurrency tests.

## 21. Observability

### 21.1 Sentry

Use Sentry for:

- Server/client exceptions.
- Route performance and traces where supported.
- Release/environment identification.
- Inngest failure correlation when possible.

Scrub:

- Magic links and verification tokens.
- Capability tokens.
- Cookies and authorization headers.
- Phone numbers and email addresses.
- RSVP messages and internal notes.
- Raw R2 URLs and signed credentials.

### 21.2 Structured logs

Include:

- Request correlation ID.
- Environment and release.
- Route/action name.
- Safe user/wedding opaque identifiers where appropriate.
- Result and latency.
- Domain error code.
- Workflow/provider correlation ID.

Do not log raw request bodies by default.

### 21.3 Operational monitoring

Monitor:

- Error rate and API latency.
- MongoDB connection/query health.
- Inngest queue depth, retries, and permanent failures.
- Resend failures/bounces.
- Upload rejection/failure rates.
- R2 storage and per-wedding quota.
- Quota reconciliation mismatch.
- Upstash limiter errors and rate-limit frequency.
- Deletion/cleanup workflow status.

## 22. Testing architecture

### 22.1 Unit tests with Vitest

Test pure business rules:

- Role permissions.
- Wedding lifecycle.
- RSVP state/count rules.
- Large-count confirmation.
- Budget calculations/status consistency.
- Capability state transitions.
- Quota calculations.
- Comfort preference validation.

### 22.2 MongoDB integration tests

Test against real MongoDB behavior, not only mocks:

- Indexes and unique constraints.
- Transactions.
- Concurrent invitation acceptance.
- One-active-wedding enforcement.
- Last-Admin protection.
- RSVP idempotency/concurrency.
- Tenant-scoped repositories.
- Quota reservation/finalization.

### 22.3 Route integration tests

Test:

- Authenticated and unauthenticated outcomes.
- Admin versus Organiser permissions.
- Exact-email member invite acceptance.
- Tenant context derivation.
- ID-substitution attacks.
- Capability token type/state/resource scope.
- Request-size and schema rejection.
- Upstash rate-limit behavior.
- Provider webhook verification.

### 22.4 Playwright end-to-end tests

Cover:

- Magic-link test flow or safe test adapter.
- Wedding creation and member joining.
- Admin/Organiser permission differences.
- Event/task/budget workflows.
- Family invitation sharing and RSVP.
- Public wedding page curation.
- Gallery viewing and upload.
- Comfort settings.
- Wedding archive and historical view.

### 22.5 k6 load tests

Test separately:

- Authenticated dashboard/list reads.
- Invitation page reads.
- RSVP reads/writes and idempotent retries.
- Public/gallery reads.
- Upload-session creation/finalization without generating uncontrolled storage cost.
- Rate-limit activation.

Document dataset, environment, p50/p95, throughput, error rate, and bottlenecks.

## 23. Security architecture checklist

- Auth.js email/password authentication for members; email verification is pending a delivery mechanism.
- Verified-email member invitation binding, once email verification is implemented.
- Secure session cookies.
- Wedding-derived tenant context.
- Tenant-scoped repositories.
- Server-side role checks.
- Hashed capability tokens.
- Independent capability rotation/revocation.
- Upstash distributed rate limiting.
- Zod boundary validation.
- Endpoint request-size limits.
- Direct signed R2 uploads.
- Content-based file validation.
- Metadata stripping and safe image normalization.
- Atomic quota reservations.
- Idempotent RSVP, email, media, and deletion flows.
- Provider webhook signature verification.
- Output encoding and URL validation.
- Secrets only in managed environment configuration.
- PII/token scrubbing in logs and Sentry.
- Export/deletion and takedown workflows.
- Dependency and framework security updates.
- Cross-tenant and IDOR test suite.

## 24. Architecture decisions changed from the reference proposal

The reference proposal was useful, with these refinements:

- Use **Auth.js JWT sessions** for the current password credentials flow.
- Use **Inngest** for durable guest-email and media workflows, not a home-grown MongoDB polling queue.
- MongoDB still stores email batch/message status as authoritative application state.
- Use **Upstash Redis** only for distributed rate limiting.
- Defer **Google Places vendor discovery** to V1.1 while reserving a module boundary.
- Treat a wedding as the strict tenant boundary from V1.
- Use separate public, authenticated, and capability-token surfaces.

## 25. Confirmed decisions summary

- Modular monolith.
- Strict TypeScript.
- Next.js frontend and Node.js backend Route Handlers.
- Vercel deployment.
- MongoDB Atlas with Mongoose and Zod.
- Wedding as tenant.
- Tenant context derived server-side from session/membership.
- Auth.js email/password credentials and JWT sessions.
- Member invitation acceptance requires a future verified-email mechanism.
- Resend for future transactional and guest invitation email.
- Optional guest invitation email batches of up to 25.
- Inngest for media/email/deletion workflows.
- Cloudflare R2 for direct image storage.
- Normalized high-quality masters and derivatives; raw input removed.
- Upstash Redis for distributed rate limiting.
- Three trust surfaces: authenticated app, optional curated public wedding page, and token-protected guest routes.
- Simple accessible interface plus persisted comfort settings.
- Sentry and structured logs.
- Vitest, MongoDB integration tests, Playwright, and k6.
- Vendor discovery deferred to V1.1.

## 26. Implementation defaults still requiring validation

These are recommended architecture defaults, not irreversible product commitments:

- Exact MongoDB Atlas tier and region.
- Exact Vercel function region compatibility.
- General API body limit of 1 MB.
- CSV limit of 5 MB and final row cap.
- Specific Upstash limit numbers/windows.
- Capability-token byte length and digest mechanism.
- R2 delivery approach: signed URLs versus controlled proxy/custom-domain access.
- Exact normalized master and thumbnail dimensions/quality.
- Media staging cleanup window.
- Data/media deletion retention window.
- Sentry sampling levels.
- Inngest concurrency/retry policies.
- Auth.js session lifetime.
- Final backup retention and recovery objectives.

These should be finalized in focused database, API, security, media, frontend, and deployment design documents before implementation of their respective modules.
