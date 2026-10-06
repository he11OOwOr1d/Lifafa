# Lifafa — V1 API Design

**Document type:** API Design  
**Status:** Proposed contract based on approved PRD, system architecture, and database design  
**Product:** Lifafa  
**API style:** REST-style Next.js Route Handlers  
**Version prefix:** `/api/v1`

## 1. API design goals

The API must:

- Expose clear boundaries for authenticated members, curated public content, and bearer-token guest capabilities.
- Derive wedding tenancy server-side rather than trusting client-provided `weddingId` values.
- Keep Route Handlers thin and business rules in application services.
- Provide stable, predictable contracts for the Next.js frontend and guest pages.
- Prevent accidental cross-wedding access and stale collaborative overwrites.
- Support safe retries through idempotency.
- Use consistent validation, errors, pagination, and observability.
- Keep large image bytes out of Next.js request bodies.
- Make rate limits and request-size limits endpoint-specific.
- Remain implementable as a modular monolith without GraphQL or microservices.

## 2. API surfaces

### 2.1 Authenticated member API

```text
/api/v1/app/*
```

Requirements:

- Valid Auth.js database session.
- Verified member email.
- Server-derived active or archived Wedding membership.
- Server-side role and lifecycle authorization.
- Tenant-owned repositories receive trusted `TenantContext`.

### 2.2 Public wedding API

```text
/api/v1/public/weddings/:slug/*
```

Provides only Admin-curated public data. It never grants RSVP, upload, or management capabilities.

### 2.3 Family invitation capability API

```text
/api/v1/invitations/:token/*
```

No account required. The raw token resolves one active `FAMILY_INVITATION` capability and grants only that family’s invitation/RSVP authority.

### 2.4 Gallery viewer capability API

```text
/api/v1/galleries/:token/*
```

No account required. The token resolves one active `ALBUM_VIEWER` capability and grants view-only access to one unlisted album.

### 2.5 Album uploader capability API

```text
/api/v1/uploads/:token/*
```

No account required. The token resolves one active `ALBUM_UPLOADER` capability and permits upload-session operations only.

### 2.6 Provider/framework endpoints

These do not use the `/api/v1` prefix because their integrations define the route shape:

```text
/api/auth/*
/api/inngest
/api/webhooks/resend
```

## 3. Request processing pipeline

Every V1 Route Handler follows this order:

1. Create/read request correlation ID.
2. Enforce allowed HTTP method and content type.
3. Enforce request body size before expensive parsing where possible.
4. Resolve Auth.js session or hash/resolve capability token.
5. Apply distributed endpoint-specific Upstash rate limit.
6. Derive trusted tenant/resource context.
7. Enforce role, lifecycle, and capability policy.
8. Parse path/query/headers/body through Zod.
9. Execute one application service command or query.
10. Map domain result/error to API DTO/status.
11. Emit structured safe logs and Sentry tracing.

Route Handlers must not directly use Mongoose models or contain business rules.

## 4. Authentication and authorization contexts

### 4.1 Member context

```ts
interface MemberRequestContext {
  requestId: string
  userId: string
  emailCanonical: string
  weddingId: string
  membershipId: string
  role: 'ADMIN' | 'ORGANISER'
  weddingLifecycle: 'DRAFT' | 'ACTIVE' | 'ARCHIVED' | 'DELETION_PENDING' | 'PURGING'
}
```

The API derives this from session and membership. A `weddingId` in a request body or query is never accepted as authoritative.

### 4.2 Capability context

```ts
interface CapabilityRequestContext {
  requestId: string
  capabilityId: string
  capabilityType: 'FAMILY_INVITATION' | 'ALBUM_VIEWER' | 'ALBUM_UPLOADER'
  weddingId: string
  resourceType: 'FAMILY' | 'ALBUM'
  resourceId: string
  weddingLifecycle: WeddingLifecycle
}
```

Resolution must validate:

- Cryptographic token digest.
- Token type expected by route.
- Token state.
- Resource and wedding existence.
- Resource belongs to token wedding.
- Wedding lifecycle allows the operation.
- RSVP/upload closure where relevant.

### 4.3 Public context

Public routes resolve a globally unique enabled slug and return only whitelisted public DTOs. No internal IDs, family data, private events, membership data, storage keys, or capabilities appear.

## 5. Versioning

All Lifafa application APIs begin at `/api/v1`.

Rules:

- Additive optional fields may be introduced within V1.
- Removing fields, changing meaning, changing enum behavior, or changing URL semantics requires a new version or explicit migration window.
- Provider endpoints follow provider version/signature requirements independently.
- API responses do not include a duplicate version field unless useful for diagnostics.

## 6. Media types and encoding

- JSON APIs accept `application/json; charset=utf-8`.
- CSV import accepts `text/csv` or validated multipart upload according to implementation choice.
- Images upload directly to R2 through signed authorization, not through the JSON API.
- Dates/timestamps use ISO 8601 UTC strings, e.g. `2026-09-30T10:30:00.000Z`.
- ObjectIds are lowercase hexadecimal strings.
- Money is integer paise.
- Missing optional values are omitted or `null` according to one DTO schema; do not alternate unpredictably.

Recommended policy:

- Use `null` for known empty scalar values in response DTOs where clients need stable shape.
- Use omission for write-only, unauthorized, or non-applicable fields.
- Reject unknown request-body fields with Zod strict schemas.

## 7. Standard response formats

### 7.1 Single-resource success

```json
{
  "data": {
    "id": "66f...",
    "version": 3
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

### 7.2 Collection success

```json
{
  "data": [{ "id": "66f...", "version": 1 }],
  "pageInfo": {
    "nextCursor": "opaque-or-null",
    "hasNextPage": false
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

### 7.3 Command success without representation

Use `204 No Content` only when the client does not need the updated representation. Prefer returning the updated safe DTO after user-visible mutations.

### 7.4 Asynchronous acceptance

```json
{
  "data": {
    "jobId": "...",
    "status": "QUEUED",
    "statusUrl": "/api/v1/app/..."
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

Return HTTP `202 Accepted`.

## 8. Error contract

```json
{
  "error": {
    "code": "RESOURCE_VERSION_CONFLICT",
    "message": "This item changed after you opened it. Review the latest version and try again.",
    "details": {
      "fieldErrors": [],
      "latest": null
    }
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

### 8.1 Status and error-code conventions

| HTTP | Example code                | Meaning                                                       |
| ---: | --------------------------- | ------------------------------------------------------------- |
|  400 | `MALFORMED_REQUEST`         | Invalid JSON, cursor, header, or request structure            |
|  401 | `AUTHENTICATION_REQUIRED`   | No valid member session                                       |
|  401 | `INVALID_CAPABILITY`        | Invalid guest token; do not reveal whether token ever existed |
|  403 | `ROLE_NOT_ALLOWED`          | Authenticated member lacks required role                      |
|  403 | `WEDDING_READ_ONLY`         | Archived/deletion-state mutation attempted                    |
|  404 | `RESOURCE_NOT_FOUND`        | Missing or cross-tenant resource; avoid existence leakage     |
|  409 | `ACTIVE_WEDDING_EXISTS`     | One-active-wedding rule violation                             |
|  409 | `DUPLICATE_RESOURCE`        | Unique domain conflict                                        |
|  409 | `INVALID_STATE_TRANSITION`  | Resource state does not permit operation                      |
|  412 | `RESOURCE_VERSION_CONFLICT` | `If-Match` version is stale                                   |
|  413 | `REQUEST_TOO_LARGE`         | Endpoint body/file/batch limit exceeded                       |
|  415 | `UNSUPPORTED_MEDIA_TYPE`    | Content type not accepted                                     |
|  422 | `VALIDATION_FAILED`         | Well-formed request violates field/domain validation          |
|  423 | `RSVP_CLOSED`               | Guest RSVP editing is closed                                  |
|  423 | `UPLOADS_DISABLED`          | Upload capability/wedding does not accept uploads             |
|  429 | `RATE_LIMITED`              | Upstash policy rejected request                               |
|  500 | `INTERNAL_ERROR`            | Unexpected server failure                                     |
|  502 | `PROVIDER_ERROR`            | Required external provider failed synchronously               |
|  503 | `TEMPORARILY_UNAVAILABLE`   | Transient dependency or maintenance condition                 |

`INVALID_CAPABILITY`, revoked token, rotated token, and unknown token should normally share the same external response to reduce token-state probing.

### 8.2 Validation details

```json
{
  "fieldErrors": [
    {
      "path": "contact.email",
      "code": "INVALID_EMAIL",
      "message": "Enter a valid email address."
    }
  ]
}
```

Messages are plain-language and recovery-oriented.

## 9. Correlation and observability headers

### Request

- Accept optional `X-Request-ID` only if it matches a safe length/character policy; otherwise generate one.
- Accept `Idempotency-Key` on specified command endpoints.
- Accept `If-Match` on version-protected mutations.

### Response

- `X-Request-ID`: correlation ID.
- `ETag`: strong application version tag for versioned resources, e.g. `"v3"`.
- `Retry-After`: rate limits and retryable temporary states where applicable.
- Standard cache headers appropriate to trust surface.

Never include raw capability tokens in logs, traces, analytics, or error metadata.

## 10. Optimistic concurrency with ETag and If-Match

Versioned mutable resource DTOs expose:

```json
{
  "id": "...",
  "version": 3
}
```

Responses set:

```http
ETag: "v3"
```

PATCH, PUT-like actions, and DELETE/archive operations that can overwrite collaborative changes require:

```http
If-Match: "v3"
```

Rules:

- Missing required `If-Match` returns `428 Precondition Required` with code `IF_MATCH_REQUIRED`.
- Stale version returns `412 Precondition Failed`.
- Safe response may include latest DTO or a refetch URL; do not include unauthorized fields.
- Collection operations and additive creates do not require `If-Match`.
- State-machine commands use current resource version where stale intent matters.

Apply to:

- Wedding profile/settings.
- Events.
- Tasks.
- Budget categories and expenses.
- Families.
- Current RSVP records.
- Albums.
- Member role/removal operations.
- Public-site configuration.

## 11. Idempotency

### 11.1 Header

```http
Idempotency-Key: client-generated-opaque-value
```

Recommended format: UUID or equivalent 128-bit random identifier, maximum 128 characters.

### 11.2 Required endpoints

Require idempotency for:

- Create wedding.
- Accept member invitation.
- Create/rotate capability links.
- Submit or manually update RSVP.
- CSV import commit.
- Create guest-email batch.
- Create upload reservation/session.
- Finalize upload.
- Request photo deletion.
- Request/cancel wedding deletion.
- Archive/reopen wedding.

### 11.3 Behavior

- Same key + same normalized request returns the original result/status.
- Same key + different request returns `409 IDEMPOTENCY_KEY_REUSED`.
- Processing duplicate may return `409 IDEMPOTENCY_IN_PROGRESS` or wait briefly before returning current state.
- Scope includes tenant and command name; capability commands include capability/resource identity.
- Never use idempotency as authorization.

## 12. Cursor pagination

All collection endpoints use opaque cursor pagination.

### 12.1 Query parameters

```text
?limit=25&cursor=opaque&sort=updatedAt:desc
```

Defaults:

- Default limit: 25.
- Maximum limit: 100.
- Photos default: 40, maximum: 100.
- Audit/event history default: 25, maximum: 100.

### 12.2 Cursor content

Cursor is opaque to clients and authenticated/signed by the application. It may encode:

- Resource/query type.
- Stable sort values.
- Tie-breaker `_id`.
- Filter hash.
- Direction.
- Version/expiry if used.

A cursor cannot be reused with changed filters/sort. Invalid/tampered cursor returns `400 INVALID_CURSOR`.

### 12.3 Sorting

Each endpoint exposes an allowlist. Always include `_id` as deterministic tie-breaker. Avoid arbitrary field names supplied by clients.

## 13. Filtering and search

- Query parameters are strictly parsed with Zod.
- Search terms have maximum length and are escaped before any regex use.
- V1 search is tenant-scoped and bounded.
- Do not expose arbitrary MongoDB operators.
- Empty strings normalize consistently to omission where product semantics permit.

Example:

```text
GET /api/v1/app/families?search=sharma&eventId=...&rsvp=AWAITING&limit=25
```

## 14. Cache policy

### Member APIs

```http
Cache-Control: private, no-store
```

### Invitation/capability APIs

Default:

```http
Cache-Control: private, no-store
Referrer-Policy: no-referrer
```

This prevents browser/shared caches and referrer leakage of tokenized URLs.

### Public wedding APIs

May use short CDN caching with versioned invalidation:

```http
Cache-Control: public, s-maxage=60, stale-while-revalidate=300
```

Only for explicitly public DTOs. Public pages still include `X-Robots-Tag: noindex, nofollow` in V1.

### Processed images

Immutable versioned object URLs may use long-lived cache headers. Token-gated authorization must occur before granting private media access.

## 15. Request-size and batch limits

| Endpoint class                 |                  Limit |
| ------------------------------ | ---------------------: |
| General JSON body              |                   1 MB |
| Member/auth invitation JSON    |                  64 KB |
| RSVP JSON                      |                  64 KB |
| Album/event/task/expense forms |                 256 KB |
| CSV import file                |                   5 MB |
| CSV rows                       | 5,000 proposed maximum |
| Guest email recipients         |           25 per batch |
| Image source                   |             10 MB each |
| Images per upload batch        |                     20 |
| Normalized media storage       |       2 GB per wedding |

Images upload directly to R2. The API must never accept a 10 MB image as base64 JSON.

Final CSV row cap should be validated against memory/runtime behavior; 5,000 is an implementation default, not a product promise.

## 16. Rate-limit policy framework

Use Upstash Redis. Exact values are environment-configurable.

Initial recommended production policies:

| Scope                                         | Suggested policy |
| --------------------------------------------- | ---------------- |
| Magic-link request by email fingerprint       | 3 per 15 min     |
| Magic-link request by IP                      | 10 per 15 min    |
| Member invitation creation by wedding         | 20 per hour      |
| Invitation acceptance by token fingerprint/IP | 10 per 15 min    |
| Public wedding reads by IP                    | 120 per min      |
| Guest token reads by token fingerprint        | 120 per min      |
| Guest token reads by IP                       | 120 per min      |
| RSVP writes by token fingerprint              | 10 per 10 min    |
| RSVP writes by IP                             | 30 per 10 min    |
| Upload-session creation by upload capability  | 10 per 10 min    |
| Upload finalization by reservation            | 30 per hour      |
| Guest email batches by wedding                | 4 per hour       |
| Capability rotation by wedding                | 20 per hour      |

Rules:

- Apply multiple relevant scopes and reject if any limit fails.
- IP is an abuse signal, not identity.
- Return `429`, `Retry-After`, and safe generic copy.
- Do not reveal whether an email/account/token exists through limiter behavior.
- Test limits with shared household/mobile network scenarios.

## 17. Auth.js and member invitation endpoints

Auth.js owns `/api/auth/*`.

Lifafa-specific membership routes:

### `POST /api/v1/app/member-invitations`

Admin only. Creates an exact-email invitation and sends it immediately through Resend.

Request:

```json
{
  "email": "parent@example.com",
  "role": "ORGANISER"
}
```

Response: `201 Created` with invitation DTO excluding token hash/envelope.

Requires idempotency. Duplicate pending invitation maps to existing safe state or `409 PENDING_INVITATION_EXISTS`.

### `GET /api/v1/app/member-invitations`

Admin only. Cursor-paginated invitation history/status.

### `POST /api/v1/app/member-invitations/:invitationId/resend`

Admin only. Rate-limited; invalidates/replaces expired verification delivery as defined by member-invitation service. Requires idempotency and `If-Match`.

### `POST /api/v1/app/member-invitations/:invitationId/revoke`

Admin only. Requires `If-Match` and idempotency.

### `GET /api/v1/member-invitations/:token`

Session optional. Returns only invitation context needed to sign in/accept: wedding display name, role, masked invited email, expiry/state. Token does not authenticate acceptance.

### `POST /api/v1/member-invitations/:token/accept`

Authenticated verified session required. Exact normalized session email must match invited email. Requires idempotency. Atomically creates membership and enforces one-active-wedding rule.

## 18. Current member and preferences endpoints

### `GET /api/v1/app/me`

Returns user profile, comfort preferences, active membership, role, and wedding lifecycle.

### `PATCH /api/v1/app/me/preferences`

```json
{
  "textSize": "LARGE",
  "density": "COMFORTABLE",
  "motion": "REDUCED"
}
```

Global user preference, not tenant-owned. Requires `If-Match` for concurrent device changes.

### `GET /api/v1/app/wedding-context`

Returns minimal context needed for app shell/navigation:

- Wedding ID as informational opaque ID.
- Wedding display name.
- Lifecycle.
- Role.
- Feature states such as RSVP/public-site/invitation publication.
- Storage summary.

The client does not send this Wedding ID back as authorization proof.

## 19. Wedding lifecycle endpoints

### `POST /api/v1/app/weddings`

Creates Wedding plus Admin membership atomically. Allowed only when user has no active/draft membership. Requires idempotency.

### `GET /api/v1/app/wedding`

Returns current tenant Wedding DTO.

### `PATCH /api/v1/app/wedding`

Admin only. Requires `If-Match`.

Editable fields include couple names, title/message, date range, city, time zone, contact text, and cover-photo reference after media validation.

### `POST /api/v1/app/wedding/activate`

Admin only. State command, `If-Match`, idempotency.

### `POST /api/v1/app/wedding/archive`

Admin only. Requires `If-Match` and idempotency. Returns archived representation.

### `POST /api/v1/app/wedding/reopen`

Admin only. Requires `If-Match` and idempotency. May return `409 ACTIVE_WEDDING_EXISTS` identifying only affected membership at a safe level.

### `POST /api/v1/app/wedding/deletion-request`

Admin only. Requires recent authentication policy to be defined in security design, `If-Match`, and idempotency. Returns `202` with 30-day purge deadline.

### `DELETE /api/v1/app/wedding/deletion-request`

Admin only. Cancels pending deletion during recovery window. Requires recent authentication and idempotency.

### `GET /api/v1/app/archived-weddings`

Lists user’s archived memberships, cursor-paginated.

## 20. Team membership endpoints

### `GET /api/v1/app/members`

Admin and Organiser may view active team roster; only Admin sees pending invitation controls.

### `PATCH /api/v1/app/members/:memberId`

Admin only. Change role. Requires `If-Match`. Last-Admin rule enforced transactionally.

### `DELETE /api/v1/app/members/:memberId`

Admin only. Requires `If-Match` and idempotency. Last-Admin rule enforced.

Cross-tenant member IDs return `404`, not a revealing authorization response.

## 21. Event endpoints

### `GET /api/v1/app/events`

Filters: `state`, date range, search. Cursor paginated and sortable by position/start time/updated time.

### `POST /api/v1/app/events`

Admin/Organiser. Requires idempotency.

### `GET /api/v1/app/events/:eventId`

Tenant-scoped event DTO including buffet.

### `PATCH /api/v1/app/events/:eventId`

Admin/Organiser. Requires `If-Match`.

### `POST /api/v1/app/events/:eventId/publish`

Admin/Organiser. Requires `If-Match`, validates publication-required fields.

### `POST /api/v1/app/events/:eventId/cancel`

Admin/Organiser. Requires `If-Match` and idempotency. Does not hard-delete RSVP history.

### `POST /api/v1/app/events/reorder`

Admin/Organiser. Request contains ordered event IDs or move instruction plus expected versions. Must validate all IDs belong to tenant. Requires idempotency.

### `PUT /api/v1/app/events/:eventId/buffet`

Admin/Organiser. Full replacement of bounded buffet value object; requires `If-Match`.

## 22. Task endpoints

### `GET /api/v1/app/tasks`

Filters: `status`, `priority`, `assigneeId`, `eventId`, due range, search. Cursor paginated.

### `POST /api/v1/app/tasks`

Admin/Organiser. Idempotency required.

### `GET /api/v1/app/tasks/:taskId`

Tenant-scoped.

### `PATCH /api/v1/app/tasks/:taskId`

Admin/Organiser. Requires `If-Match`.

### `DELETE /api/v1/app/tasks/:taskId`

Admin/Organiser. Requires `If-Match` and idempotency. Hard delete is acceptable if no audit requirement; otherwise archive state must be added before implementation.

### `POST /api/v1/app/tasks/:taskId/status`

Optional dedicated command for accessible quick status changes. Requires `If-Match` and body `{ "status": "DONE" }`.

## 23. Budget endpoints

### `GET /api/v1/app/budget/summary`

Returns computed wedding-wide totals in paise.

### `GET /api/v1/app/budget/categories`

Cursor paginated or complete bounded list.

### `POST /api/v1/app/budget/categories`

Admin/Organiser. Idempotency required.

### `PATCH /api/v1/app/budget/categories/:categoryId`

Admin/Organiser. `If-Match` required.

### `DELETE /api/v1/app/budget/categories/:categoryId`

Admin/Organiser. Requires `If-Match`; reject when active expenses reference category unless reassignment/archive command is supplied.

### `GET /api/v1/app/expenses`

Filters: `categoryId`, `status`, due range, search. Cursor paginated.

### `POST /api/v1/app/expenses`

Admin/Organiser. Idempotency required.

### `GET /api/v1/app/expenses/:expenseId`

Tenant-scoped.

### `PATCH /api/v1/app/expenses/:expenseId`

Admin/Organiser. `If-Match` required. Amount/status invariants enforced.

### `DELETE /api/v1/app/expenses/:expenseId`

Admin/Organiser. `If-Match` and idempotency required.

Money fields are integer paise; API rejects decimals/floats.

## 24. Family and CSV import endpoints

### `GET /api/v1/app/families`

Filters: search, `eventId`, invitation state, RSVP state, tag, family state. Cursor paginated.

### `POST /api/v1/app/families`

Admin/Organiser. Idempotency required.

### `GET /api/v1/app/families/:familyId`

Returns family DTO plus event assignments/current RSVP summaries and capability/share status, never raw token hash/envelope.

### `PATCH /api/v1/app/families/:familyId`

Admin/Organiser. `If-Match` required.

### `POST /api/v1/app/families/:familyId/archive`

Admin/Organiser. `If-Match` and idempotency required.

### `PUT /api/v1/app/families/:familyId/events`

Replaces assigned event set transactionally and creates/removes `AWAITING` RSVP rows according to explicit domain policy. Requires family `If-Match` plus event validation.

Assignments with response history should be archived/disabled rather than physically removed; final behavior must preserve audit consistency.

### `POST /api/v1/app/families/imports`

Accepts CSV up to limits, parses into an import preview, and returns:

- Import ID.
- Valid rows.
- Row-level errors.
- Duplicate warnings.
- Normalized preview.

For larger processing, return `202`; at V1 limits synchronous parse may be acceptable if measured within Vercel constraints.

### `POST /api/v1/app/families/imports/:importId/commit`

Commits selected valid rows. Idempotency required. Returns created/skipped/failed counts and row mappings.

### `GET /api/v1/app/families/export`

Admin only. Stream/generate CSV through a safe export workflow; no guest capability/token fields.

## 25. Invitation capability management endpoints

### `POST /api/v1/app/families/:familyId/invitation-capability`

Admin/Organiser. Creates capability if absent. Requires idempotency.

Response may include raw invitation URL only at creation time and through authorized share retrieval backed by encrypted token envelope.

### `GET /api/v1/app/families/:familyId/share`

Admin/Organiser. Returns:

- Invitation URL reconstructed by decrypting authorized envelope.
- Prefilled WhatsApp text.
- QR payload or QR delivery URL.
- Capability status/fingerprint, never digest/encryption internals.

Set `Cache-Control: no-store`; never log response.

### `POST /api/v1/app/families/:familyId/invitation-capability/rotate`

Admin/Organiser. Requires idempotency and family/capability `If-Match`. Immediately revokes prior token and returns the new share DTO once.

### `POST /api/v1/app/families/:familyId/invitation-capability/revoke`

Admin/Organiser. Requires idempotency and `If-Match`.

### `POST /api/v1/app/families/:familyId/mark-sent`

Admin/Organiser. Records manual sharing state; does not claim delivery. Requires idempotency.

## 26. Guest invitation and RSVP endpoints

### `GET /api/v1/invitations/:token`

Returns safe invitation DTO:

- Couple/wedding presentation.
- This family’s display name.
- Assigned published event details.
- Buffet content for assigned events.
- Current RSVP values/version.
- RSVP deadline and open/closed state.
- Enabled public gallery link.
- Optional public contact text.

It never returns internal family notes, other families, member data, wedding IDs, token metadata, or private events.

### `PUT /api/v1/invitations/:token/rsvps/:eventId`

Creates/replaces current RSVP for one assigned event.

Headers:

- `Idempotency-Key`: required.
- `If-Match`: required when current RSVP already exists/has a version; initial `AWAITING` version is returned by GET.

Request:

```json
{
  "response": "ATTENDING",
  "adults": 12,
  "children": 4,
  "message": "Looking forward to celebrating with you.",
  "largeCountConfirmed": true
}
```

Rules:

- Event must be assigned/published/not cancelled.
- RSVP must be open.
- Counts are unrestricted non-negative integers.
- `ATTENDING` requires total >= 1.
- `DECLINED` requires zero counts.
- Large total at/above threshold requires explicit confirmation.
- Update appends audit event atomically.

### `PUT /api/v1/app/families/:familyId/rsvps/:eventId`

Admin/Organiser manual correction. Same concurrency/idempotency rules; body additionally requires source `PHONE`, `WHATSAPP`, or `MANUAL`.

### `POST /api/v1/app/rsvp/close`

Admin only. `If-Match` on Wedding and idempotency required.

### `POST /api/v1/app/rsvp/reopen`

Admin only. `If-Match` and idempotency.

### `PATCH /api/v1/app/rsvp/settings`

Admin/Organiser sets informational deadline. Requires Wedding `If-Match`.

### `GET /api/v1/app/rsvp/summary`

Aggregated per-event family and adult/child counts.

### `GET /api/v1/app/rsvp/large-counts`

Cursor-paginated flagged responses.

### `POST /api/v1/app/rsvps/:rsvpId/mark-reviewed`

Admin/Organiser. `If-Match` and idempotency.

### `GET /api/v1/app/rsvps/:rsvpId/audit-events`

Admin/Organiser. Cursor-paginated history with safe actor/source information.

## 27. Invitation editor and public-site endpoints

### `GET /api/v1/app/invitation`

Returns invitation presentation configuration and publication state.

### `PATCH /api/v1/app/invitation`

Admin/Organiser edits content/theme. `If-Match` required.

### `POST /api/v1/app/invitation/publish`

Admin only. Validates Wedding and event publication requirements. `If-Match` and idempotency required.

### `POST /api/v1/app/invitation/unpublish`

Admin only. `If-Match` and idempotency.

### `GET /api/v1/app/public-site`

Returns public-site settings and exact curated preview data.

### `PATCH /api/v1/app/public-site`

Admin only. Configure slug, selected event IDs, public contact, and enabled albums. `If-Match` required.

### `POST /api/v1/app/public-site/publish`

Admin only. Requires explicit privacy acknowledgement field, `If-Match`, and idempotency.

### `POST /api/v1/app/public-site/unpublish`

Admin only. `If-Match` and idempotency.

### `GET /api/v1/public/weddings/:slug`

Returns curated wedding DTO only.

### `GET /api/v1/public/weddings/:slug/albums`

Returns public-within-wedding published albums selected/eligible for public display.

## 28. Album management endpoints

### `GET /api/v1/app/albums`

Filters: state, visibility, event. Cursor paginated.

### `POST /api/v1/app/albums`

Admin/Organiser. Idempotency required.

### `GET /api/v1/app/albums/:albumId`

Album settings and storage summaries.

### `PATCH /api/v1/app/albums/:albumId`

Admin/Organiser. `If-Match` required.

### `POST /api/v1/app/albums/:albumId/publish`

Admin/Organiser. `If-Match`, idempotency.

### `POST /api/v1/app/albums/:albumId/disable`

Admin/Organiser. `If-Match`, idempotency.

### `DELETE /api/v1/app/albums/:albumId`

Admin/Organiser. Starts async deletion; returns `202`. `If-Match`, idempotency, confirmation value required.

### `POST /api/v1/app/albums/reorder`

Admin/Organiser. Validates tenant ownership and versions. Idempotency required.

### `GET /api/v1/app/albums/:albumId/photos`

Cursor paginated by `positionKey` or created time.

### `DELETE /api/v1/app/albums/:albumId/photos/:photoId`

Admin/Organiser. Sets deleting state and triggers Inngest; returns `202`. `If-Match`, idempotency.

### `POST /api/v1/app/albums/:albumId/viewer-capability`

Create viewer capability for unlisted album. Idempotency required.

### `POST /api/v1/app/albums/:albumId/uploader-capability`

Create uploader capability. Idempotency required.

### Share/rotate/revoke

```text
GET  /api/v1/app/albums/:albumId/share
POST /api/v1/app/albums/:albumId/viewer-capability/rotate
POST /api/v1/app/albums/:albumId/viewer-capability/revoke
POST /api/v1/app/albums/:albumId/uploader-capability/rotate
POST /api/v1/app/albums/:albumId/uploader-capability/revoke
```

Share response separates viewer and uploader URLs/QR payloads. Encrypted token envelopes allow authorized recovery without plaintext persistence.

## 29. Gallery viewer endpoints

### `GET /api/v1/galleries/:token`

Returns one unlisted published album’s safe metadata and first photo page.

### `GET /api/v1/galleries/:token/photos`

Cursor-paginated ready photos.

### Public gallery equivalents

```text
GET /api/v1/public/weddings/:slug/albums/:albumId
GET /api/v1/public/weddings/:slug/albums/:albumId/photos
```

Only public-within-wedding published albums linked to the public Wedding are accessible. Do not grant access merely because an Album ID is known.

## 30. Direct R2 upload API

### 30.1 `POST /api/v1/uploads/:token/sessions`

Creates upload reservations and short-lived signed R2 instructions for up to 20 files.

Request:

```json
{
  "uploaderDisplayName": "Auntie Meena",
  "files": [
    {
      "clientFileId": "local-1",
      "fileName": "wedding.jpg",
      "sizeBytes": 4839201,
      "contentType": "image/jpeg"
    }
  ],
  "termsAccepted": true
}
```

Headers:

- `Idempotency-Key` required.

Response:

```json
{
  "data": {
    "uploadSessionId": "...",
    "expiresAt": "...",
    "files": [
      {
        "clientFileId": "local-1",
        "reservationId": "...",
        "photoId": "...",
        "method": "PUT",
        "uploadUrl": "short-lived-signed-r2-url",
        "requiredHeaders": {
          "Content-Type": "image/jpeg"
        }
      }
    ]
  }
}
```

This response is `no-store` and signed credentials are never logged.

Server validates:

- Capability and album/wedding state.
- Batch count.
- Declared size/type.
- Quota reservation.
- Rate limit.

Declared type is not trusted as final validation.

### 30.2 Direct upload to R2

Client uploads source bytes directly using signed instructions. R2 CORS allows only Lifafa origins and required methods/headers.

### 30.3 `POST /api/v1/uploads/:token/sessions/:sessionId/finalize`

Request:

```json
{
  "files": [
    {
      "reservationId": "...",
      "photoId": "...",
      "clientFileId": "local-1",
      "etag": "provider-etag-if-used"
    }
  ]
}
```

Requires idempotency. Server verifies expected staging objects exist and match size constraints, transitions to processing, persists outbox event, and returns `202`.

### 30.4 `GET /api/v1/uploads/:token/sessions/:sessionId`

Returns per-file status: `AWAITING_UPLOAD`, `PROCESSING`, `READY`, `FAILED`, `EXPIRED`.

### 30.5 Member upload routes

Authenticated Admins/Organisers can use equivalent tenant routes:

```text
POST /api/v1/app/albums/:albumId/upload-sessions
POST /api/v1/app/albums/:albumId/upload-sessions/:sessionId/finalize
GET  /api/v1/app/albums/:albumId/upload-sessions/:sessionId
```

They reuse the same application service, reservation, and processing pipeline.

## 31. Photo delivery API

Processed photos must not expose raw R2 keys.

Recommended V1 contract:

- Photo DTO returns versioned Lifafa media URLs or short-lived signed delivery URLs.
- Public-within-wedding image delivery follows public album authorization.
- Unlisted album images require viewer capability context.
- Manager image delivery requires session/tenant context.
- Normalized masters may use short-lived download URLs; thumbnails/display variants may use controlled cached delivery.

Exact R2 custom-domain/signed-delivery mechanism remains for the media/security design.

## 32. Guest email batch endpoints

### `POST /api/v1/app/guest-email-batches/preview`

Admin/Organiser. Accepts up to 25 family IDs and message input. Validates each family has an email, assigned events, and active invitation capability. Returns rendered previews with masked recipients and warnings. No send occurs.

### `POST /api/v1/app/guest-email-batches`

Admin/Organiser. Requires idempotency.

Request:

```json
{
  "familyIds": ["..."],
  "subject": "You are invited",
  "messageTemplate": "Join us for our wedding celebration."
}
```

Creates batch/messages and outbox event transactionally. Returns `202` with batch status URL.

Raw invitation tokens are not placed in job records. The send workflow decrypts the authenticated-encrypted capability token envelope only at send time, constructs URL in memory, sends through Resend, then discards plaintext.

### `GET /api/v1/app/guest-email-batches`

Cursor-paginated history.

### `GET /api/v1/app/guest-email-batches/:batchId`

Returns counts and per-message status page link.

### `GET /api/v1/app/guest-email-batches/:batchId/messages`

Cursor-paginated recipient statuses; email may be partially masked for Organisers according to final privacy policy.

### `POST /api/v1/app/guest-email-batches/:batchId/retry-failed`

Admin/Organiser. Creates retry commands only for retryable failures. Requires idempotency and batch `If-Match`.

### `POST /api/v1/app/guest-email-batches/:batchId/cancel`

Admin/Organiser. Stops unsent messages where possible; cannot recall provider-accepted email. Requires `If-Match` and idempotency.

## 33. Resend webhook

### `POST /api/webhooks/resend`

Requirements:

- Verify provider webhook signature before parsing trusted content.
- Enforce body-size limit.
- Use provider event ID/idempotency.
- Map only supported delivery/failure/bounce events.
- Never trust recipient/provider IDs without matching stored message.
- Return quickly after durable persistence; schedule heavier reconciliation asynchronously.
- Do not expose internal error details to provider.

## 34. Dashboard endpoint

### `GET /api/v1/app/dashboard`

Returns one composed read DTO:

- Upcoming event.
- Task summary.
- Budget summary.
- Family invitation states.
- Per-event RSVP aggregates.
- Large-count review total.
- Album/photo/storage summary.
- Recent uploads.

The dashboard application query may use parallel repository reads or a MongoDB aggregation, but API contract remains stable. Avoid N+1 queries and expose no raw internal documents.

## 35. Export endpoints

### `POST /api/v1/app/exports`

Admin only. Request selects supported structured sections. Idempotency required. Returns `202` for asynchronous generation.

### `GET /api/v1/app/exports/:exportId`

Admin only. Returns status and short-lived download URL when ready.

Exports exclude:

- Capability digests/envelopes.
- Auth/session records.
- Internal provider payloads.
- Raw R2 keys.
- Other tenants.

Photo archive export is V1.1 unless explicitly promoted.

## 36. Public and guest DTO privacy

Public/guest DTOs must never expose:

- `weddingId`, internal ObjectIds unless necessary as opaque action references.
- Family phone/email.
- Internal family notes/tags.
- Other families or RSVP counts.
- Member identities/emails.
- Budget/tasks.
- Capability IDs/digests/encrypted envelopes.
- Storage object keys/checksums/provider metadata.
- Audit internals.
- Events not assigned/curated for that surface.

Guest action IDs should be scoped opaque identifiers. Knowing one internal ID must not grant access without token/resource scope verification.

## 37. Encrypted capability-token envelope

To support repeated share, QR, and email operations while avoiding plaintext token persistence:

- Generate high-entropy raw token.
- Store deterministic secure lookup digest/hash.
- Encrypt raw token using authenticated encryption under an application-managed key.
- Store ciphertext, nonce/IV, authentication tag as appropriate, and key version.
- Bind associated data to capability ID/type/wedding/resource to prevent ciphertext swapping.
- Decrypt only inside authorized share/email services.
- Never return encryption internals through APIs.
- Rotate/revoke replaces both digest and encrypted envelope.
- Key rotation supports decrypt-old/encrypt-new migration.
- Logs/Sentry must scrub raw URL/token.

Exact algorithm, key management, entropy, digest, and rotation runbook belong in the security design document.

## 38. State-transition endpoints versus generic PATCH

Use generic PATCH for field edits and dedicated command endpoints for consequential state transitions.

Dedicated commands include:

- Activate/archive/reopen/delete wedding.
- Publish/cancel event.
- Close/reopen RSVP.
- Publish/unpublish invitation/public site.
- Rotate/revoke capability.
- Publish/disable/delete album.
- Finalize upload.
- Cancel/retry email batch.

This avoids hidden side effects in generic update payloads.

## 39. API security requirements

- CSRF protection appropriate to Auth.js cookie/session and mutation route model.
- SameSite secure cookies.
- Origin checks for authenticated browser mutations and R2 CORS.
- Zod strict schemas on path/query/header/body.
- Content-type allowlists.
- Request-size limits.
- Upstash distributed rate limits.
- Tenant-scoped repositories.
- Role and lifecycle policies.
- Capability digest lookup and type/resource validation.
- Output DTO allowlists.
- URL validation for map links and public links.
- CSV formula-injection prevention on exports.
- Spreadsheet/CSV parsing safety.
- Provider webhook signature verification.
- Idempotency and optimistic concurrency.
- No token/PII request-body logging.
- `no-store` and `no-referrer` for tokenized surfaces.
- Safe redirect allowlists for auth callbacks.

## 40. API test matrix

### Contract tests

- Every request/response validates against Zod/OpenAPI-derived schema.
- Unknown request fields fail consistently.
- Enums, timestamps, IDs, money, and nullable fields serialize consistently.

### Authentication/authorization

- Missing/expired session.
- Verified email requirement.
- Admin versus Organiser route matrix.
- Archived/deletion/purging lifecycle restrictions.
- Exact-email member invitation acceptance.
- Last-Admin protection.

### Tenant isolation

- Replace every resource ID with another Wedding’s valid ID.
- Inject malicious `weddingId` in body/query.
- Cross-tenant nested reference attempts.
- Public slug cannot reveal private tenant content.
- Capability token cannot access another resource/type/wedding.

### Concurrency/idempotency

- Missing/stale/correct `If-Match`.
- Same idempotency key/same body.
- Same key/different body.
- Concurrent RSVP writes.
- Concurrent active Wedding joins.
- Concurrent quota reservations/finalizations.

### Limits/rate limits

- Oversized JSON/CSV/file declarations.
- Too many email recipients/files.
- Every Upstash policy and `Retry-After` behavior.
- Shared-IP normal usage.

### Guest/public privacy

- Unassigned events absent.
- Internal IDs/notes/contact/provider fields absent.
- Revoked/rotated tokens indistinguishable externally.
- Referrer/cache headers set.

### Media

- Signed upload authorization.
- Invalid/missing staging object finalization.
- Retry-safe finalization.
- Processing status polling.
- Cross-album photo deletion blocked.

### Provider webhook

- Invalid signature.
- Replay/duplicate provider event.
- Unknown provider message.
- Out-of-order status updates.

## 41. Open implementation decisions

These require focused security/media/frontend decisions, not API product changes:

- Exact capability token entropy, digest, authenticated-encryption algorithm, and key provider.
- Exact Auth.js adapter route/session lifetime behavior.
- CSRF implementation details for Next.js/Auth.js version.
- R2 signed-upload method and constraints.
- Processed-image delivery mechanism and URL lifetime.
- CSV parse execution mode and final row cap.
- Exact cursor signing/encryption method and expiry.
- Search implementation for families/tasks.
- Recent-authentication mechanism for deletion recovery.
- OpenAPI generation approach from Zod schemas.
- Whether Organisers see full or masked guest email in batch status.
- Final rate-limit values after load/accessibility tests.

## 42. Confirmed API decisions

- Product name is Lifafa.
- REST-style Next.js Route Handlers under `/api/v1`.
- Auth.js/provider framework routes remain outside version prefix.
- Separate member, public, invitation, gallery, and upload surfaces.
- Server-derived Wedding tenant context.
- Strict Zod schemas and DTO allowlists.
- Opaque cursor pagination everywhere.
- `ETag`/`If-Match` optimistic concurrency.
- Idempotency keys for retry-sensitive commands.
- Stable JSON error envelope and domain error codes.
- Endpoint-specific request/batch/file limits.
- Upstash distributed rate limits.
- Direct signed R2 uploads.
- Asynchronous Inngest finalization/deletion/email workflows.
- Encrypted recoverable capability-token envelope plus lookup digest.
- Guest email batches limited to 25.
- No raw tokens, provider internals, storage keys, or cross-tenant IDs in API output.
