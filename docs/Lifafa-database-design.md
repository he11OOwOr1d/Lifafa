# Sutriva — V1 Database Design

**Document type:** Database Design  
**Status:** Proposed design based on approved PRD and system architecture  
**Database:** MongoDB Atlas  
**ODM:** Mongoose  
**Runtime validation:** Zod  
**Tenant boundary:** Wedding

## 1. Design goals

The database design must:

- Enforce wedding-level tenant isolation.
- Support one draft/active managed wedding per authenticated user and unlimited archived history.
- Support Admin and Organiser memberships safely under concurrency.
- Keep growing entities in separate collections rather than unbounded embedded arrays.
- Preserve aggregate family RSVP rather than creating individual attendee records.
- Support accountless invitation, gallery, and upload capabilities without storing raw bearer tokens.
- Keep photos in Cloudflare R2 and only metadata in MongoDB.
- Support durable, idempotent Inngest and Resend workflows.
- Make deletion, archive, quota, and audit behavior explicit.
- Remain efficient at the V1 synthetic test scale.

## 2. Core conventions

### 2.1 Identifiers

- Use MongoDB `ObjectId` for internal entity IDs.
- Return string representations at API boundaries.
- Never use sequential IDs in guest URLs.
- Every tenant-owned document includes an immutable `weddingId: ObjectId`.
- References between tenant-owned entities must belong to the same `weddingId`; MongoDB does not enforce this automatically, so services and repositories must.

### 2.2 Common fields

Tenant-owned documents generally include:

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  schemaVersion: number
  createdAt: Date
  updatedAt: Date
  createdBy?: ObjectId
  updatedBy?: ObjectId
}
```

`createdBy` and `updatedBy` reference global users when the change came from an authenticated member. Guest-originated records use explicit actor/source metadata instead of a fake user.

### 2.3 Date and time

- Store timestamps as BSON UTC `Date` values.
- Store the wedding IANA time zone on the Wedding document, defaulting to `Asia/Kolkata`.
- Event start/end values use UTC instants plus the wedding time zone for display.
- Date-only product values, such as a visible RSVP deadline date, must still define time-zone interpretation explicitly.

### 2.4 Email normalization

Canonical email comparison means:

```text
trim leading/trailing whitespace → lowercase using locale-independent rules
```

Do not remove Gmail dots, strip plus aliases, or apply provider-specific transformations.

Store both:

- `email`: original/display value.
- `emailCanonical`: normalized value used for identity and indexes.

### 2.5 Phone normalization

- Store `phoneDisplay` as entered.
- Store `phoneE164` when parsing succeeds.
- Support Indian and international numbers.
- Phone equality and duplicate warnings use `phoneE164` where available.
- Phone is contact data, not authentication identity in V1.

### 2.6 Money

Store money as integer paise:

```ts
estimatedAmountPaise: number
actualAmountPaise: number
paidAmountPaise: number
```

- Values must be non-negative safe integers.
- Currency is `INR` in V1.
- Formatting into rupees occurs at the presentation boundary.
- Never use floating-point rupee values for persistence or arithmetic.

### 2.7 State fields

Use explicit uppercase enums and validate transitions through domain services. Do not infer lifecycle solely from nullable timestamps.

### 2.8 Soft deletion

Do not add a universal `deletedAt` to every collection. Use domain-appropriate states:

- Wedding: lifecycle and deletion state.
- Event: draft/published/cancelled.
- Family: active/archived.
- Album: draft/published/disabled/deleted workflow.
- Tokens: active/revoked/rotated/disabled.

Permanent tenant deletion is a dedicated asynchronous purge.

## 3. Collection overview

| Collection           | Tenant-owned | Purpose                                                 |
| -------------------- | -----------: | ------------------------------------------------------- |
| `users`              |           No | Global authenticated identities and comfort preferences |
| `accounts`           |           No | Auth.js provider accounts if required by adapter        |
| `sessions`           |           No | Auth.js database sessions                               |
| `verificationTokens` |           No | Auth.js one-time email verification tokens              |
| `weddings`           |  Root tenant | Wedding profile, lifecycle, public page, quota counters |
| `weddingMemberships` |          Yes | User-to-wedding role and active-slot state              |
| `memberInvitations`  |          Yes | Exact-email Admin/Organiser invitations                 |
| `events`             |          Yes | Wedding events with bounded embedded buffet menu        |
| `tasks`              |          Yes | Planning tasks                                          |
| `budgetCategories`   |          Yes | Starter/custom categories                               |
| `expenses`           |          Yes | Wedding-level expense records                           |
| `families`           |          Yes | One invitation contact per family/group                 |
| `familyEventRsvps`   |          Yes | Event assignment plus current aggregate RSVP            |
| `rsvpAuditEvents`    |          Yes | Append-only RSVP history                                |
| `capabilityTokens`   |          Yes | Hashed invitation/gallery/upload bearer capabilities    |
| `albums`             |          Yes | Public-within-wedding or unlisted album metadata        |
| `photos`             |          Yes | R2 object and processing metadata for one album         |
| `uploadReservations` |          Yes | Atomic media-quota reservations                         |
| `guestEmailBatches`  |          Yes | Selected guest-email batch state                        |
| `guestEmailMessages` |          Yes | One provider delivery record per family email           |
| `idempotencyRecords` |  Usually yes | Retried command/result protection                       |
| `outboxEvents`       |  Usually yes | Reliable handoff of committed work to Inngest           |

There is deliberately no `familyMembers` or individual `guests` collection in V1.

## 4. Auth.js collections

Keep Auth.js-compatible user identity fields while managing user records and indexes in the identity infrastructure. The current Credentials flow does not use a database adapter.

### 4.1 `users`

```ts
{
  _id: ObjectId
  name?: string
  email: string
  emailCanonical: string
  emailVerified: Date | null
  passwordHash: string
  image?: string
  preferences: {
    textSize: 'STANDARD' | 'LARGE'
    density: 'COMFORTABLE' | 'COMPACT'
    motion: 'SYSTEM' | 'REDUCED'
  }
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ emailCanonical: 1 }`.

The current password-only implementation leaves `emailVerified` null. Possession of a password does not prove control of the email address. Email-dependent recovery and member-invitation acceptance must remain unavailable until a separate email-verification mechanism is implemented.

### 4.2 `accounts`

Retain Auth.js-compatible fields for future provider support. Index:

- Unique `{ provider: 1, providerAccountId: 1 }`.

### 4.3 Sessions

The current Credentials provider uses Auth.js JWT sessions in secure cookies; MongoDB does not store session documents for this flow. Revisit the session strategy if immediate account/session revocation becomes a product requirement.

Legacy Auth.js database session documents, if present, are unused by this flow and can be removed after migration.

### 4.4 `verificationTokens`

Store Auth.js-compatible one-time token records. Prefer hashed tokens if supported cleanly by the selected adapter/version.

Indexes:

- Unique identity/token key required by Auth.js adapter.
- TTL on `expires`.

## 5. `weddings`

```ts
{
  _id: ObjectId
  schemaVersion: number
  workingName: string
  coupleNames: {
    partnerOne: string
    partnerTwo: string
  }
  title?: string
  message?: string
  coverPhotoId?: ObjectId
  startDate?: Date
  endDate?: Date
  primaryCity?: {
    displayName: string
    placeId?: string // reserved for V1.1 vendor discovery
    coordinates?: { lat: number; lng: number }
  }
  timeZone: string
  currency: 'INR'
  publicContactText?: string
  lifecycle: 'DRAFT' | 'ACTIVE' | 'ARCHIVED' | 'DELETION_PENDING' | 'PURGING'
  lifecycleVersion: number
  invitationPublished: boolean
  rsvp: {
    deadlineAt?: Date
    state: 'OPEN' | 'CLOSED'
    closedAt?: Date
    closedBy?: ObjectId
  }
  publicSite: {
    enabled: boolean
    slug?: string
    selectedEventIds: ObjectId[] // bounded by the event limit
    showContact: boolean
  }
  storage: {
    limitBytes: number
    usedBytes: number
    reservedBytes: number
    lastReconciledAt?: Date
  }
  deletion?: {
    requestedAt: Date
    requestedBy: ObjectId
    purgeAfter: Date
    cancelledAt?: Date
  }
  createdBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Embedding `selectedEventIds` is acceptable because event count is bounded. Event data itself is never embedded.

Indexes:

- Partial unique `{ 'publicSite.slug': 1 }` where public site is enabled and slug is a string.
- `{ lifecycle: 1, updatedAt: -1 }` for operational jobs.
- `{ 'deletion.purgeAfter': 1, lifecycle: 1 }` for purge scheduling.

The 100-active-wedding figure is a test target, not a hard global cap.

## 6. `weddingMemberships`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  userId: ObjectId
  role: 'ADMIN' | 'ORGANISER'
  status: 'ACTIVE' | 'REMOVED'
  occupiesActiveSlot: boolean
  joinedAt: Date
  removedAt?: Date
  removedBy?: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Rules:

- `occupiesActiveSlot = true` only when membership is active and wedding lifecycle is `DRAFT` or `ACTIVE`.
- Archiving sets it to false for all active memberships.
- Reopening attempts to set it true and may fail due to another active wedding.

Indexes:

- Unique `{ weddingId: 1, userId: 1 }`.
- Unique partial `{ userId: 1 }` where `{ occupiesActiveSlot: true }`.
- `{ weddingId: 1, role: 1, status: 1 }`.
- `{ userId: 1, status: 1, updatedAt: -1 }` for current/history listing.

The partial unique index is the final concurrency-safe defense for the one-active-wedding rule.

## 7. `memberInvitations`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  invitedEmail: string
  invitedEmailCanonical: string
  role: 'ADMIN' | 'ORGANISER'
  tokenHash: string
  tokenFingerprint: string
  state: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED'
  pendingSlot: boolean
  expiresAt: Date
  invitedBy: ObjectId
  acceptedBy?: ObjectId
  acceptedAt?: Date
  revokedAt?: Date
  revokedBy?: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ tokenHash: 1 }`.
- Unique partial `{ weddingId: 1, invitedEmailCanonical: 1 }` where `{ pendingSlot: true }`.
- `{ weddingId: 1, state: 1, createdAt: -1 }`.
- TTL `{ expiresAt: 1 }` may purge old records only after audit-retention needs are satisfied; application reads must always enforce expiry.

Recommended: retain terminal invitation records for a bounded security/audit period before TTL purge instead of deleting exactly at link expiry.

## 8. `events`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  name: string
  description?: string
  startAt?: Date
  startTimeTbc: boolean
  endAt?: Date
  venue?: {
    name?: string
    address?: string
    landmark?: string
    mapUrl?: string
  }
  dressCode?: string
  position: number
  state: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  publicOnWeddingSite: boolean
  buffet: {
    enabled: boolean
    sections: Array<{
      _id: ObjectId
      title: string
      position: number
      dishes: Array<{
        _id: ObjectId
        name: string
        position: number
      }>
    }>
  }
  createdBy: ObjectId
  updatedBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Bounds enforced by Zod/domain rules and Mongoose defense-in-depth:

- Maximum 20 menu sections per event.
- Maximum 50 dishes per section.
- Practical string-length limits.

Indexes:

- `{ weddingId: 1, state: 1, position: 1 }`.
- `{ weddingId: 1, startAt: 1 }`.

## 9. `tasks`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  title: string
  description?: string
  category?: string
  eventId?: ObjectId
  assigneeUserId?: ObjectId
  dueAt?: Date
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  status: 'TODO' | 'DOING' | 'DONE'
  completedAt?: Date
  createdBy: ObjectId
  updatedBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- `{ weddingId: 1, status: 1, dueAt: 1 }`.
- `{ weddingId: 1, assigneeUserId: 1, status: 1 }`.
- `{ weddingId: 1, eventId: 1, status: 1 }`.
- Tenant-scoped text/search strategy chosen after measuring Atlas search needs; V1 may use escaped prefix/contains search within bounded datasets.

## 10. Budget collections

### 10.1 `budgetCategories`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  name: string
  normalizedName: string
  kind: 'STARTER' | 'CUSTOM'
  position: number
  state: 'ACTIVE' | 'ARCHIVED'
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique partial `{ weddingId: 1, normalizedName: 1 }` where `{ state: 'ACTIVE' }`.
- `{ weddingId: 1, state: 1, position: 1 }`.

### 10.2 `expenses`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  categoryId: ObjectId
  description: string
  vendorName?: string
  estimatedAmountPaise?: number
  actualAmountPaise?: number
  paidAmountPaise: number
  dueAt?: Date
  status: 'PLANNED' | 'BOOKED' | 'PARTIALLY_PAID' | 'PAID'
  notes?: string
  createdBy: ObjectId
  updatedBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Rules:

- No `eventId` in V1.
- Amount fields are non-negative safe integers.
- Paid amount cannot exceed actual amount when actual exists.
- Status/amount invariants are validated by the budget service.

Indexes:

- `{ weddingId: 1, categoryId: 1, status: 1 }`.
- `{ weddingId: 1, dueAt: 1, status: 1 }`.
- `{ weddingId: 1, updatedAt: -1 }`.

Budget totals are computed through aggregation/query. Do not persist authoritative totals initially. Add reconciled summary fields only if measured dashboard performance requires them.

## 11. `families`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  displayName: string
  normalizedDisplayName: string
  contactName: string
  normalizedContactName: string
  phoneDisplay: string
  phoneE164?: string
  email?: string
  emailCanonical?: string
  tags: string[]
  notes?: string
  state: 'ACTIVE' | 'ARCHIVED'
  invitationState: 'NOT_SENT' | 'QUEUED' | 'SENT_TO_PROVIDER' | 'RESPONDED' | 'FAILED'
  lastMarkedSentAt?: Date
  lastRespondedAt?: Date
  createdBy: ObjectId
  updatedBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Tags must be bounded in count and length.

Indexes:

- `{ weddingId: 1, state: 1, normalizedDisplayName: 1 }`.
- `{ weddingId: 1, phoneE164: 1 }` non-unique sparse/partial for duplicate warnings.
- `{ weddingId: 1, emailCanonical: 1 }` non-unique partial for duplicate warnings.
- `{ weddingId: 1, invitationState: 1, updatedAt: -1 }`.

Duplicate contacts warn but do not automatically merge or enforce uniqueness.

## 12. `familyEventRsvps`

This collection combines event assignment and the current RSVP. One document means the family is invited to that event.

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  familyId: ObjectId
  eventId: ObjectId
  response: 'AWAITING' | 'ATTENDING' | 'DECLINED'
  adults: number
  children: number
  message?: string
  source?: 'ONLINE' | 'PHONE' | 'WHATSAPP' | 'MANUAL'
  largeCount: {
    flagged: boolean
    threshold: number
    confirmedAt?: Date
    reviewedAt?: Date
    reviewedBy?: ObjectId
  }
  version: number
  respondedAt?: Date
  actor?: {
    type: 'GUEST_CAPABILITY' | 'MEMBER'
    userId?: ObjectId
    capabilityId?: ObjectId
  }
  createdAt: Date
  updatedAt: Date
}
```

Rules:

- Counts are non-negative integers and unrestricted by invitation cap.
- `ATTENDING` requires adults + children >= 1.
- `DECLINED` requires zero counts.
- `AWAITING` starts with zero counts.
- Guest updates may use optimistic `version` checks to prevent silent overwrites.

Indexes:

- Unique `{ weddingId: 1, familyId: 1, eventId: 1 }`.
- `{ weddingId: 1, eventId: 1, response: 1 }`.
- `{ weddingId: 1, familyId: 1 }`.
- `{ weddingId: 1, 'largeCount.flagged': 1, 'largeCount.reviewedAt': 1 }`.

## 13. `rsvpAuditEvents`

Append-only history:

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  familyEventRsvpId: ObjectId
  familyId: ObjectId
  eventId: ObjectId
  previous?: RsvpSnapshot
  next: RsvpSnapshot
  source: 'ONLINE' | 'PHONE' | 'WHATSAPP' | 'MANUAL'
  actor: {
    type: 'GUEST_CAPABILITY' | 'MEMBER'
    userId?: ObjectId
    capabilityId?: ObjectId
  }
  commandId: string
  createdAt: Date
}
```

Indexes:

- Unique `{ weddingId: 1, commandId: 1 }` for idempotent history writing.
- `{ weddingId: 1, familyEventRsvpId: 1, createdAt: -1 }`.
- `{ weddingId: 1, eventId: 1, createdAt: -1 }`.

Do not embed history in the current RSVP document.

## 14. `capabilityTokens`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  type: 'FAMILY_INVITATION' | 'ALBUM_VIEWER' | 'ALBUM_UPLOADER'
  resourceType: 'FAMILY' | 'ALBUM'
  resourceId: ObjectId
  tokenHash: string
  tokenFingerprint: string
  state: 'ACTIVE' | 'REVOKED' | 'ROTATED' | 'DISABLED'
  rotatedFromId?: ObjectId
  expiresAt?: Date
  lastUsedAt?: Date
  createdBy: ObjectId
  revokedBy?: ObjectId
  revokedAt?: Date
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ tokenHash: 1 }`.
- `{ weddingId: 1, resourceType: 1, resourceId: 1, type: 1, state: 1 }`.
- TTL `{ expiresAt: 1 }` only if expiry is enabled later.

V1 guest capabilities are valid until revoked/disabled/deleted; `expiresAt` is normally absent. Raw tokens are never persisted.

The service must verify token type, state, wedding lifecycle, resource state, and resource/wedding match before granting capability.

## 15. Media collections

### 15.1 `albums`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  title: string
  description?: string
  eventId?: ObjectId
  coverPhotoId?: ObjectId
  visibility: 'PUBLIC_WITHIN_WEDDING' | 'UNLISTED'
  state: 'DRAFT' | 'PUBLISHED' | 'DISABLED'
  position: number
  photoCount: number
  usedBytes: number
  createdBy: ObjectId
  updatedBy: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- `{ weddingId: 1, visibility: 1, state: 1, position: 1 }`.
- `{ weddingId: 1, eventId: 1, state: 1 }`.

`photoCount` and `usedBytes` are denormalized operational summaries and must be reconcilable from Photos.

### 15.2 `photos`

A photo belongs to exactly one album in V1.

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  albumId: ObjectId
  state: 'STAGING' | 'PROCESSING' | 'READY' | 'FAILED' | 'DELETING' | 'DELETED'
  uploader?: {
    type: 'MEMBER' | 'GUEST_CAPABILITY'
    userId?: ObjectId
    capabilityId?: ObjectId
    displayName?: string
  }
  source: {
    stagingKey?: string
    sourceBytes: number
    claimedMimeType?: string
  }
  normalized?: {
    masterKey: string
    masterBytes: number
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
    width: number
    height: number
    checksum: string
    variants: Array<{
      kind: 'THUMBNAIL' | 'DISPLAY'
      objectKey: string
      bytes: number
      width: number
      height: number
      mimeType: string
    }>
  }
  processing?: {
    workflowRunId?: string
    attemptCount: number
    errorCode?: string
  }
  positionKey: string
  idempotencyKey: string
  createdAt: Date
  readyAt?: Date
  deletedAt?: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ weddingId: 1, idempotencyKey: 1 }`.
- Unique partial index on each durable R2 object identity where practical, or enforce unique generated object keys globally.
- `{ weddingId: 1, albumId: 1, state: 1, positionKey: 1 }`.
- `{ weddingId: 1, state: 1, createdAt: 1 }` for cleanup/reconciliation.
- `{ 'normalized.checksum': 1, weddingId: 1 }` optional for duplicate diagnostics, not automatic deduplication.

Raw staging source is deleted after safe normalization. Only normalized master and derivatives remain.

### 15.3 `uploadReservations`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  albumId: ObjectId
  capabilityId?: ObjectId
  idempotencyKey: string
  state: 'RESERVED' | 'COMMITTED' | 'RELEASED' | 'EXPIRED'
  reservedBytes: number
  actualBytes?: number
  expiresAt: Date
  photoId?: ObjectId
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ weddingId: 1, idempotencyKey: 1 }`.
- `{ weddingId: 1, state: 1, expiresAt: 1 }`.
- TTL on a later `purgeAt`, not directly on active `expiresAt`, because expiry must first release quota through a workflow.

TTL cannot update Wedding counters; Inngest performs idempotent expiry/release before eventual purge.

## 16. Guest email collections

### 16.1 `guestEmailBatches`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  requestedBy: ObjectId
  idempotencyKey: string
  subject: string
  messageTemplate: string
  state: 'CREATED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'PARTIAL_FAILURE' | 'CANCELLED'
  counts: {
    total: number
    queued: number
    sentToProvider: number
    failed: number
    bounced: number
  }
  createdAt: Date
  updatedAt: Date
  completedAt?: Date
}
```

Indexes:

- Unique `{ weddingId: 1, idempotencyKey: 1 }`.
- `{ weddingId: 1, state: 1, createdAt: -1 }`.

Maximum 25 recipients is enforced by service validation.

### 16.2 `guestEmailMessages`

```ts
{
  _id: ObjectId
  weddingId: ObjectId
  batchId: ObjectId
  familyId: ObjectId
  recipientEmailCanonical: string
  invitationCapabilityId: ObjectId
  state: 'QUEUED' | 'SENDING' | 'SENT_TO_PROVIDER' | 'FAILED' | 'BOUNCED'
  providerMessageId?: string
  attemptCount: number
  lastErrorCode?: string
  nextAttemptAt?: Date
  createdAt: Date
  updatedAt: Date
  sentAt?: Date
}
```

Do not store rendered magic links or raw invitation tokens. Generate the final capability URL only inside the send workflow from securely obtained capability material; if raw token recovery is intentionally impossible, issue a short-lived send artifact at batch creation or design token encryption separately. This must be finalized in the email/security design before implementation.

Indexes:

- Unique `{ batchId: 1, familyId: 1 }`.
- Unique partial `{ providerMessageId: 1 }` where it exists.
- `{ weddingId: 1, batchId: 1, state: 1 }`.
- `{ state: 1, nextAttemptAt: 1 }` for operational review.

Retain delivery status while removing unnecessary provider payloads and message content according to retention policy.

## 17. Idempotency and outbox

### 17.1 `idempotencyRecords`

```ts
{
  _id: ObjectId
  weddingId?: ObjectId
  scope: string
  key: string
  requestHash?: string
  state: 'PROCESSING' | 'COMPLETED' | 'FAILED'
  resultRef?: { type: string; id: ObjectId }
  responseSnapshot?: unknown // small bounded safe response only
  expiresAt: Date
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ weddingId: 1, scope: 1, key: 1 }` where tenant-owned.
- TTL `{ expiresAt: 1 }`.

Use specialized natural unique keys instead of generic idempotency records when possible.

### 17.2 `outboxEvents`

```ts
{
  _id: ObjectId
  weddingId?: ObjectId
  eventId: string
  eventType: string
  aggregateType: string
  aggregateId: ObjectId
  payload: Record<string, unknown> // identifiers and safe bounded metadata
  state: 'PENDING' | 'DISPATCHED' | 'FAILED'
  attempts: number
  nextAttemptAt?: Date
  dispatchedAt?: Date
  createdAt: Date
  updatedAt: Date
}
```

Indexes:

- Unique `{ eventId: 1 }`.
- `{ state: 1, nextAttemptAt: 1, createdAt: 1 }`.

Use the outbox only for asynchronous work that must not be lost after a successful database commit, such as confirmed media finalization, deletion, and guest-email batch dispatch.

## 18. Transaction boundaries

MongoDB transactions must be short and must never include Resend, R2, Upstash, or Inngest network calls.

### 18.1 Create wedding

In one transaction:

1. Create Wedding.
2. Create Admin membership with `occupiesActiveSlot = true`.
3. Let the partial unique index reject an existing active membership.
4. Create starter budget categories if kept within transaction size; otherwise initialize idempotently after commit.

### 18.2 Accept member invitation

In one transaction:

1. Match authenticated canonical email to invitation.
2. Verify invitation is pending and not expired.
3. Verify wedding is writable.
4. Create/reactivate membership.
5. Acquire active slot through partial unique index.
6. Mark invitation accepted and `pendingSlot = false`.

### 18.3 Remove/demote Admin

In one transaction:

1. Update/lock Wedding through `lifecycleVersion` or membership mutation version.
2. Count active Admin memberships.
3. Reject removal/demotion of last Admin.
4. Apply membership change.

The serialization write prevents two Admins concurrently demoting each other based on stale counts.

### 18.4 Archive wedding

In one transaction:

1. Verify Admin and lifecycle version.
2. Set Wedding to `ARCHIVED`, close RSVP, and disable uploads logically.
3. Set active memberships’ `occupiesActiveSlot = false`.
4. Write required outbox events for capability/upload changes.

Do not update every child document.

### 18.5 Reopen wedding

In one transaction:

1. Verify all current active members can reacquire active slots.
2. Set `occupiesActiveSlot = true`; partial unique indexes reject conflicts.
3. Move Wedding to `ACTIVE`.
4. RSVP/upload reopening remains a separate explicit product action if desired; do not silently enable everything.

### 18.6 RSVP change

In one transaction:

1. Verify wedding/event/family/capability scope.
2. Conditionally update current RSVP by unique key and expected version/idempotency command.
3. Append one `rsvpAuditEvent`.
4. Update family response summary fields if required.

Dashboard aggregates should read source RSVP records unless measured performance requires summaries.

### 18.7 Quota reservation/finalization

Reserve:

1. Atomically verify `usedBytes + reservedBytes + requestedBytes <= limitBytes`.
2. Increment Wedding reserved bytes.
3. Create UploadReservation.

Finalize:

1. Transition reservation `RESERVED → COMMITTED` once.
2. Decrement reserved bytes.
3. Increment used bytes by normalized actual size.
4. Mark Photo ready and update Album summaries.

Release:

1. Transition `RESERVED → RELEASED/EXPIRED` once.
2. Decrement reserved bytes once.

### 18.8 Request deletion

In one transaction:

1. Set Wedding `DELETION_PENDING`.
2. Record `purgeAfter = requestedAt + 30 days`.
3. Disable guest capabilities and authenticated normal operation.
4. Create outbox event for scheduled purge.

Recovery before purge restores the prior safe lifecycle and deliberately reissues/re-enables capabilities rather than assuming old links should return automatically.

## 19. Tenant-scoped repository design

Normal tenant repositories are created from trusted server-derived context:

```ts
interface TenantContext {
  weddingId: string
  userId: string
  role: 'ADMIN' | 'ORGANISER'
  lifecycle: WeddingLifecycle
}

const repository = createTaskRepository(tenantContext)
await repository.findById(taskId)
```

Repository query:

```ts
TaskModel.findOne({
  _id: taskId,
  weddingId: tenantContext.weddingId,
})
```

Rules:

- Protected repositories do not expose `findById(id)` without tenant injection.
- Controllers cannot provide the trusted `weddingId`.
- Create operations overwrite/ignore any input `weddingId` and inject the trusted one.
- Update filters include both `_id` and trusted `weddingId`.
- Referenced entities are loaded with the same tenant filter.
- Cross-tenant support/admin operations use separate explicit audited repositories unavailable to product routes.
- Capability repositories derive tenant/resource from the hashed token record, then verify all referenced documents share that tenant.

## 20. Archival, deletion, and retention

### 20.1 Archive

Archive is not deletion:

- Wedding becomes read-only.
- Children remain unchanged.
- Membership active-slot flags are released.
- RSVP closes and uploads disable.
- Allowed invitation/gallery viewing remains.

### 20.2 Deletion recovery

- Admin deletion starts a 30-day recovery window.
- Security-sensitive guest capabilities are disabled immediately.
- Normal member access is replaced with deletion/recovery status.
- Admin may cancel deletion during the window through strong re-authentication/confirmation.

### 20.3 Permanent purge

An idempotent Inngest workflow:

1. Transitions Wedding to `PURGING`.
2. Prevents all normal reads/writes.
3. Deletes/revokes capabilities and sessions/access as appropriate.
4. Deletes tenant collections in bounded batches.
5. Deletes R2 objects idempotently.
6. Reconciles failures and retries.
7. Deletes memberships and Wedding last.
8. Records minimal non-personal operational proof if legally/operationally required.

Never attempt a giant cross-collection transaction for tenant purge.

### 20.4 Proposed retention defaults requiring final security review

- Auth verification tokens/sessions: until expiry, then TTL.
- Idempotency records: 24 hours to 7 days by operation type.
- Outbox terminal records: 30 days.
- Member invitation terminal audit: 90 days after terminal state.
- Guest email provider status: 90 days; minimize stored content.
- Failed/staging media: clean within 24 hours after terminal failure/expiry.
- RSVP audit: retained with wedding until tenant deletion.
- Archived wedding: retained until Admin deletion.

## 21. Migration and index management

- Keep `schemaVersion` on core documents for controlled data evolution.
- Use explicit versioned migration scripts.
- Disable Mongoose `autoIndex` in production.
- Create/validate indexes through deployment migrations.
- Treat failed required index creation as a deployment failure.
- Run migrations backward-compatibly before deploying code that requires new fields/indexes.
- Use expand/migrate/contract for destructive changes.
- Back up and test restore before high-risk migrations.
- Record major schema decisions as ADRs.

## 22. MongoDB-specific safeguards

- Never use unbounded arrays for memberships, tasks, expenses, families, RSVP, photos, emails, or audit events.
- Remember MongoDB has no foreign keys; enforce same-wedding references in services/repositories.
- TTL cleanup is delayed; reads must enforce expiry/state.
- TTL is not a business workflow and cannot release quota or update counters.
- Restrict raw Mongoose update operators; validate commands with Zod and perform updates through services.
- Avoid floating-point currency.
- Handle ObjectId and integer serialization explicitly in DTOs.
- Use transactions only for multi-document invariants, not ordinary independent writes.
- Treat duplicate-key errors from unique indexes as expected concurrency outcomes and map them to domain errors.
- Use connection reuse/caching appropriate for Vercel execution.
- Obtain `explain()` plans for largest synthetic datasets and document index effectiveness.

## 23. Required database tests

### Isolation

- Substituting another wedding’s task, expense, family, RSVP, album, or photo ID returns not found/forbidden without data leakage.
- Creating a document ignores malicious input `weddingId`.
- Capability token cannot cross resource, type, or wedding boundaries.

### Membership

- Concurrent attempts to join two active weddings allow at most one.
- Concurrent Admin demotions cannot remove the last Admin.
- Archive releases all active slots atomically.
- Reopen fails when any member belongs to another active wedding.
- Exact normalized invite email is required.

### RSVP

- One family-event document only.
- Concurrent first submissions do not duplicate records.
- Idempotent retry does not duplicate audit events.
- Version conflict is detected or deterministically resolved.
- Large counts remain valid.

### Budget

- Paise arithmetic remains exact.
- Invalid status/amount combinations fail.
- Totals prefer actual over estimated.
- Cross-wedding category references fail.

### Media

- Concurrent reservations cannot exceed Wedding limit.
- Reservation finalize/release is exactly once.
- Processing retries do not duplicate Photos or quota.
- Album/photo summary reconciliation repairs drift.
- Tenant purge removes all MongoDB metadata and R2 objects idempotently.

### Email/outbox

- Batch retry creates no duplicate family message.
- Provider webhook retry is idempotent.
- Outbox dispatch retry does not duplicate external effects.
- No raw bearer token appears in persistent email job records.

## 24. V1 scale verification

Generate synthetic tenant-scoped data for:

- 100 active weddings.
- 25 events per wedding.
- 1,000 families and associated event RSVP rows per wedding.
- 2,000 tasks per wedding.
- 2,000 expenses per wedding.
- Album/photo metadata representing 2 GB media per wedding.
- Concurrent membership, RSVP, dashboard, family-list, and quota operations.

Measure:

- Query p50/p95.
- Documents examined versus returned.
- Index usage.
- Connection pool behavior.
- Transaction conflict/retry rate.
- Dashboard aggregation time.
- RSVP write correctness.
- Quota correctness.

These figures are test targets, not hard product caps, except explicit media/request/batch limits.

## 25. Decisions confirmed in this design

- MongoDB Atlas with Mongoose and Zod.
- Wedding is the tenant boundary.
- Normalized collections with bounded embedding.
- No individual guest/family-member records in V1.
- One family-event document stores assignment and current RSVP.
- Separate append-only RSVP audit collection.
- Event buffet embedded as a bounded value structure.
- Money stored as integer paise.
- Photos belong to one album in V1.
- Raw bearer tokens are never stored.
- Raw uploaded images are removed after normalization.
- Partial unique index enforces one active managed wedding per user.
- Transactions protect memberships, lifecycle, RSVP history, quota, and deletion requests.
- 30-day wedding-deletion recovery window.
- Outbox/idempotency used where committed work must safely trigger external workflows.
- Archive is read-only retention, not deletion.

## 26. Follow-up design dependencies

Before implementing related modules, finalize these in separate design documents:

- API resource paths, DTOs, pagination, idempotency headers, and error envelope.
- Token entropy, hashing/digest, raw-token delivery, rotation, and guest-email token handling.
- Exact Auth.js adapter/session schema for the selected library version.
- R2 object-key layout, signed-upload protocol, image dimensions, and cleanup windows.
- Exact Inngest outbox relay and workflow retry/concurrency policies.
- Upstash rate-limit numbers and key derivation.
- Final retention policy and recovery authentication.
- Search implementation for family/task lists.
- Backup, restore, and database migration runbooks.
