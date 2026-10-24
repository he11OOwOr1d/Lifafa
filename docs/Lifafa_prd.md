# Make My Marriage — V1 Product Requirements Document

**Status:** Draft for final review  
**Working product name:** Make My Marriage  
**Platform:** Responsive web application  
**Market focus:** Indian weddings  
**Version:** V1

## 1. Executive summary

Make My Marriage is an India-first wedding-planning web app for couples and trusted organisers. It provides one shared workspace for planning multiple wedding events, assigning tasks, tracking a wedding-wide budget, inviting families digitally, collecting family-level RSVPs, displaying buffet menus, and sharing wedding photos.

The product reduces reliance on disconnected spreadsheets, notes, calls, and WhatsApp chats. Internal planning remains structured while guests use accountless links.

V1 deliberately avoids individual attendee profiles, guest logistics, complex permissions, automated messaging, vendor operations, and identity-verified photo sharing.

## 2. Product vision

> Make planning and experiencing an Indian wedding simpler by bringing coordination, family invitations, RSVPs, and memories into one accessible workspace.

## 3. Problem statement

Indian weddings commonly involve several ceremonies, changing plans, extended families, multiple decision-makers, and large attendance numbers. Couples and family organisers frequently coordinate through separate spreadsheets, notebooks, calls, and WhatsApp groups. This creates duplicated information, unclear responsibilities, outdated guest counts, weak spending visibility, and fragmented photo sharing.

Existing invitation products often emphasize card design, while general project-management tools do not model multi-event Indian weddings or family-level attendance. This product combines these needs without turning V1 into a full wedding-operations platform.

## 4. Product goals

V1 must enable a real couple to:

1. Create and manage one active wedding.
2. Collaborate with trusted Admins and Organisers.
3. Configure multiple wedding events.
4. Coordinate a shared wedding checklist.
5. Track the total wedding budget and expenses.
6. Maintain one invitation record per family.
7. Send digital invitations through links, WhatsApp, and QR codes.
8. Collect unrestricted adult/child attendance counts per family and event.
9. Display optional buffet menus.
10. Create wedding photo albums and accept guest uploads through links/QR codes.
11. Archive the completed wedding as a view-only memory.

## 5. Non-goals

V1 will not include:

- Multiple simultaneous active weddings per authenticated account.
- Planner/company multi-client workspaces.
- Roles beyond Admin and Organiser.
- Guest accounts or individual attendee profiles.
- Guest travel, accommodation, room, pickup, or transport management.
- Seating plans, venue check-in, or QR attendance scanning.
- Dietary preference or allergy collection.
- Guest meal selection.
- Automated WhatsApp, SMS, or email campaigns.
- Message delivery/read receipts.
- Automated reminders.
- Vendor marketplace, vendor accounts, contracts, or procurement.
- Payment processing, UPI, accounting, tax, or reimbursements.
- Full wedding website builder or custom domains.
- Livestream hosting.
- Video uploads.
- Verified person-level album access.
- Per-photo access controls.
- Pre-publication photo moderation.
- Face recognition, tagging, comments, reactions, or social feeds.
- AI-generated planning or recommendations.

## 6. Target users

### 6.1 Admin

A couple member or primary family decision-maker who controls the wedding workspace, access, guest-facing publication, and wedding lifecycle.

### 6.2 Organiser

A trusted family member or helper who maintains operational planning data but cannot control membership, export all data, archive, or delete the wedding.

### 6.3 Guest/family contact

A person representing an invited family. The contact does not create an account. They receive a secure bearer link and may view assigned events, submit family headcounts, view albums, or upload photos when given the corresponding links.

A family contact is an invitation recipient, not an attendee profile, and is not automatically counted in RSVP totals.

## 7. Product principles

- **One source of truth:** Planning and attendance should not require parallel spreadsheets.
- **Accountless guests:** Invitation, RSVP, viewing, and uploading require no guest registration.
- **Family-first invitations:** One contact represents one family/group.
- **Multi-event by default:** Visibility and RSVP are independent per event.
- **Culturally flexible:** Attendance counts are not capped.
- **Simple permissions:** Only Admin and Organiser roles.
- **Capability-link transparency:** Anyone possessing a guest link can use its capability; links are revocable, but forwarding cannot be prevented.
- **Mobile-first guest flows:** Invitation, RSVP, album viewing, and uploads work well on common mobile browsers.
- **Privacy-conscious language:** “Unlisted” means secret-link access, not identity-verified privacy.

## 8. Core entities and terminology

- **Wedding:** A planning workspace with lifecycle state and multiple events.
- **Membership:** An authenticated user’s Admin or Organiser relationship to a wedding.
- **Event:** A ceremony/function within a wedding.
- **Family invite:** A family contact, assigned events, invitation state, and invitation capability.
- **RSVP:** Adult/child attendance totals for one family and one event.
- **Task:** A planning action assigned to an Admin/Organiser.
- **Expense:** A wedding-level planned or committed cost.
- **Buffet menu:** Display-only event menu sections and dishes.
- **Album:** A public-within-wedding or unlisted photo collection.
- **Viewer capability:** A bearer URL allowing invitation or album viewing.
- **Uploader capability:** A separate bearer URL allowing uploads to one album.

## 9. Wedding lifecycle

### 9.1 States

- `DRAFT`: Created but not yet used for guest-facing publication.
- `ACTIVE`: Current planning workspace.
- `ARCHIVED`: Completed wedding retained as a historical, read-only workspace.

### 9.2 Rules

- An authenticated account may have only one `DRAFT` or `ACTIVE` wedding membership at a time.
- Historical memberships in any number of `ARCHIVED` weddings are allowed.
- Guests may open invitations for any number of weddings because they do not have accounts.
- Only an Admin may archive a wedding.
- Archiving requires explicit confirmation and immediately:
  - makes manager planning data read-only;
  - closes RSVP editing;
  - disables album upload links;
  - retains invitation and album viewing;
  - frees members to create or join another active wedding.
- Admins may separately disable invitation or album viewing after archival.
- Reopening is allowed only when none of the archived wedding’s members belongs to another draft/active wedding.
- At least one Admin must remain while a wedding is draft or active.
- Removing a member preserves their records and changes.

## 10. Roles and permission matrix

| Capability                         | Admin | Organiser |
| ---------------------------------- | ----: | --------: |
| View dashboard and planning data   |   Yes |       Yes |
| Edit wedding profile               |   Yes |        No |
| Create/edit/reorder events         |   Yes |       Yes |
| Publish/archive events             |   Yes |       Yes |
| Manage tasks                       |   Yes |       Yes |
| Manage wedding budget              |   Yes |       Yes |
| Manage buffet menus                |   Yes |       Yes |
| Manage family invites              |   Yes |       Yes |
| Generate/share/rotate family links |   Yes |       Yes |
| Record/correct RSVP                |   Yes |       Yes |
| Configure RSVP deadline            |   Yes |       Yes |
| Manually close/reopen RSVP         |   Yes |        No |
| Edit invitation content            |   Yes |       Yes |
| Publish global invitation          |   Yes |        No |
| Manage photo albums/photos         |   Yes |       Yes |
| Rotate album viewer/upload links   |   Yes |       Yes |
| Add/remove/change members          |   Yes |        No |
| Export all wedding data            |   Yes |        No |
| Archive/reopen wedding             |   Yes |        No |
| Delete wedding                     |   Yes |        No |

All permissions must be enforced server-side.

## 11. Primary user journeys

### 11.1 Create and prepare a wedding

1. Admin authenticates.
2. Product confirms no draft/active membership exists.
3. Admin creates the wedding profile and events.
4. Admin invites another Admin or Organisers.
5. Team uses tasks, budget, family invitations, menus, and albums.

### 11.2 Invite and receive RSVP

1. Admin/Organiser creates a family invite.
2. Team assigns selected published events.
3. Product generates one unguessable invitation URL and QR.
4. Admin/Organiser shares it manually.
5. Contact sees only assigned events.
6. Contact enters adult/child attendance per event.
7. Dashboard updates aggregate counts.
8. Contact can revise until RSVP closes.

### 11.3 Share wedding photos

1. Admin/Organiser creates a public-within-wedding or unlisted album.
2. Product creates separate viewer and uploader capabilities.
3. Team shares viewer and upload links/QRs separately.
4. Contributor accepts immediate-publication terms and uploads images.
5. Valid images appear immediately.
6. Admin/Organiser may delete images or rotate/revoke links.

### 11.4 Complete a wedding

1. Admin confirms archival.
2. Planning becomes read-only, RSVP closes, and uploads stop.
3. Invitation and album viewer links remain viewable unless disabled.
4. Members may create or join another active wedding while retaining history.

## 12. Functional requirements

### FR-01 Authentication

Support email/password registration and sign-in, sign-out, and authenticated sessions. Outbound email and email verification are disabled in the current implementation; account email ownership is therefore unverified, and email-dependent recovery or invitation acceptance must remain unavailable. Guest authentication and phone OTP are excluded.

### FR-02 Active-wedding membership

- One draft/active wedding membership per account.
- Unlimited historical archived memberships.
- Admin may invite Admins or Organisers.
- Prevent accidental duplicate pending invitations.
- Never allow removal/demotion of the last Admin.

### FR-03 Wedding profile

Fields:

- Couple names: required.
- Wedding title/message: optional.
- Cover image: optional.
- Start/end date: required before publication.
- Primary city: required before publication.
- Time zone: required; defaults to `Asia/Kolkata`.
- Currency: INR in V1.
- Optional public contact text.

Only Admins edit the wedding profile.

### FR-04 Events

Fields:

- Name: required.
- Description/note: optional.
- Date: required before publication.
- Start time: required or `To be confirmed`.
- Optional end date/time; may cross midnight.
- Venue name, address/directions, landmark, and map URL.
- Dress code.
- Position/order.
- State: `DRAFT`, `PUBLISHED`, `CANCELLED`.

Only published events appear in invitations. A family sees only assigned events. Events with RSVP history are cancelled rather than hard-deleted.

### FR-05 Dashboard

Show:

- Next event.
- Tasks due, overdue, and completed.
- Estimated budget, committed/actual, paid, outstanding, and remaining.
- Family invitation states.
- Per-event family RSVP states and adult/child totals.
- Flagged large RSVP totals.
- Album/photo count, storage use, and recent uploads.

### FR-06 Task planner

Fields: title, optional notes/category/event, assignee, due date, priority (`LOW`, `MEDIUM`, `HIGH`), status (`TODO`, `DOING`, `DONE`), and audit attribution.

Support creation, editing, deletion, assignment, status changes, search, and filters. Exclude subtasks, dependencies, recurrence, attachments, comments, approvals, and notifications.

### FR-07 Wedding-level budget

The budget is wedding-wide; event mapping is excluded.

Wedding field: non-negative estimated total budget.

Expense fields:

- Category and description: required.
- Vendor/payee: optional.
- Estimated and final/actual amounts: optional non-negative INR.
- Cumulative paid amount: non-negative.
- Due date and notes: optional.
- Status: `PLANNED`, `BOOKED`, `PARTIALLY_PAID`, `PAID`.

Rules:

- Paid amount cannot exceed final/actual amount.
- `PAID` requires paid = final/actual.
- `PARTIALLY_PAID` requires 0 < paid < final/actual.
- Totals use actual when present, otherwise estimated.

Exclude instalment ledger, processing/UPI, OCR, tax, reimbursement, contribution splits, and conversion.

### FR-08 Family invitations

Fields:

- Family display/salutation name and contact name: required.
- Phone: required; international formats supported.
- Email, tags, internal notes: optional.
- Assigned events: required before sharing.
- Invitation state: `NOT_SENT`, `SENT`, `RESPONDED`.
- Invitation capability state.

Support manual CRUD/archive, search/filter, CSV import preview with row-level errors, duplicate warnings without auto-merge, and Admin export. The contact is not automatically counted as attending.

### FR-09 Invitation publication

One mobile-first layout supports a cover image, couple names, message, limited color themes, contact text, assigned published events, dates/times, venue/maps, dress code, buffet, RSVP, and enabled gallery link. Admin previews and publishes; Organiser may edit but not publish. Invitation/gallery pages must not be search-indexed.

### FR-10 Sharing and QR

Generate one high-entropy bearer URL per family. Support WhatsApp prefilled sharing, native share, copy link/message, QR display/download, manual sent state, and link rotation without deleting RSVP history.

Do not claim delivery/read status. A generic public QR cannot submit family-specific RSVP. Anyone holding the family link can edit that family’s RSVP until closure.

### FR-11 Family RSVP

Per assigned event collect:

- `ATTENDING` or `DECLINED`.
- Non-negative whole-number adults and children.
- Optional message.

Rules:

- No maximum headcount.
- Attending requires total >= 1.
- Declined sets counts to zero after confirmation.
- Responses are independent per event.
- Guests may revise until Admin closure.
- Admin/Organiser may record offline corrections.
- Record source: `ONLINE`, `PHONE`, `WHATSAPP`, `MANUAL`.
- Retried submission must be idempotent.

### FR-12 Large-count confirmation

- Prompt when one family reports at least 15 attendees for one event.
- Repeat adult, child, and total counts neutrally.
- Confirmation accepts the response; never enforce a hard limit.
- Flag confirmed large responses for manager review.
- Allow manager to mark reviewed.

### FR-13 RSVP deadline and closure

- Admin/Organiser may set an informational deadline in the wedding time zone.
- Deadline does not automatically block submissions.
- Only Admin manually closes/reopens guest RSVP.
- After closure, invitation remains viewable and managers can record corrections.
- Archiving closes RSVP.

### FR-14 Buffet menu

Each event may have ordered menu sections and ordered dish names. It is display-only, collapsed by default, and follows event visibility. No selection, allergy/diet collection, quantity, pricing, or voting.

### FR-15 Album management

Fields:

- Title required; optional description/event/cover.
- Visibility: `PUBLIC_WITHIN_WEDDING` or `UNLISTED`.
- State: `DRAFT`, `PUBLISHED`, `DISABLED`.
- Independent viewer/uploader capability states.
- Position, photo count, and storage use.

Public-within-wedding albums appear inside that wedding experience but are not globally discoverable. Unlisted albums require possession of the viewer URL. Admins/Organisers manage albums and independently rotate viewer/uploader links. Upload capability grants no management/deletion rights.

### FR-16 Guest photo upload

Anyone with a valid uploader URL/QR may upload without an account.

Upload UI includes album context, optional unverified display name, picker, immediate-publication warning, required sharing-permission affirmation, progress, and per-file result.

Supported: JPEG, PNG, WebP.

Defaults:

- 10 MB source image maximum.
- 20 images per batch.
- 2 GB normalized storage per wedding.

Requirements:

- Validate actual content and decodability.
- Reject malformed/unsupported/oversized/over-quota files clearly.
- Strip EXIF/GPS.
- Generate optimized display variants/thumbnails.
- Hide raw storage paths.
- Publish accepted images immediately.
- Prevent duplicate successful uploads on retry.
- Rate-limit abuse.
- Allow manager deletion and link revocation.
- Disable uploads when archived.

Exclude HEIC, GIF, RAW, video, archives, and documents.

### FR-17 Photo deletion and disabling

Manager deletion removes a photo from album listings and delivery. Album deletion requires confirmation and revokes links. Albums may be disabled without media deletion. Provide a public contact/support route for takedown requests.

### FR-18 Archive behavior

Archival makes management read-only, closes RSVP, disables uploads, preserves invitation/album viewing unless disabled, keeps Admin export available, and releases members for a new active wedding.

### FR-19 Data export and deletion

Admin can export structured wedding, event, task, expense, family, assignment, and RSVP data. Photo download-all is V1.1 unless promoted before implementation. Wedding deletion uses high-friction confirmation, invalidates all links, and schedules structured/media deletion under the published retention policy.

## 13. Screen inventory

### Authenticated

1. Email/password sign-in result.
2. Create/join wedding.
3. Dashboard.
4. Archived weddings/read-only detail.
5. Wedding settings.
6. Team/roles.
7. Events list/editor.
8. Task planner.
9. Budget/expense editor.
10. Families & RSVP list.
11. CSV import preview/results.
12. Family detail/manual RSVP/share controls.
13. RSVP summary/large-count review.
14. Invitation editor/preview/publish.
15. Buffet editor.
16. Albums list/editor/photo management.
17. Storage usage.
18. Archive/export/delete controls.

### Guest

1. Family invitation.
2. Event details/buffet.
3. RSVP form/confirmation/success/closed state.
4. Wedding gallery.
5. Unlisted album viewer.
6. Album upload/progress/result.
7. Invalid/revoked/disabled link.
8. Archived view-only notice.
9. Upload terms/privacy notice.

Primary manager navigation: **Dashboard, Events, Tasks, Budget, Families & RSVP, Invitation, Photos, Settings**.

## 14. Empty, loading, and error states

Every major screen needs first-use empty, loading, permission denied, network failure/retry, field validation, partial CSV/batch-upload success, invalid bearer-link, quota reached, and archived/read-only states. Destructive actions require confirmation. Mutation retries must not create duplicate records.

## 15. Notifications and sharing

There is no automated outbound messaging. V1 opens WhatsApp with editable prefilled text, uses native browser sharing where supported, copies links/messages, displays/downloads QR codes, and allows manual sent marking. Copy/native fallback must work where WhatsApp is unavailable.

## 16. Project telemetry and diagnostics

This is an engineering project, not a startup analytics program. Telemetry exists to demonstrate correctness, reliability, performance, and system behavior—not conversion or growth.

Do not collect raw tokens, phone numbers, photo URLs, RSVP messages, or internal notes in telemetry.

Record operational events such as:

- Authentication success/failure category.
- Authorization denial.
- Invitation/album link invalidation or revocation.
- RSVP submission success/failure, latency, and idempotent replay.
- CSV import success/error counts.
- Image-processing success/failure and duration.
- Upload rejection category.
- Rate-limit activation.
- Storage quota usage.
- Background-job retry/failure.
- Wedding archival and deletion-job state.

The project dashboard/logs should make failures diagnosable without exposing personal data.

## 17. Project completion and quality criteria

### 17.1 Functional completion

V1 is functionally complete when every required workflow works end-to-end using realistic seed data. Completion is based on capability coverage, not fixed minimum counts of user-created events, tasks, expenses, or invitations.

Required demonstrations:

- Create one active wedding and archive it.
- Add Admins/Organisers and enforce permissions.
- Create and publish multiple events, including a TBC or cross-midnight case.
- Create, assign, filter, and complete tasks.
- Record expenses and reconcile budget totals.
- Add/import family invitations and assign different event combinations.
- Share a family invitation through link and QR.
- Submit, edit, manually record, close, and review RSVP responses.
- Display an event buffet.
- Create public-within-wedding and unlisted albums.
- Upload valid photos, reject invalid files, remove metadata, delete photos, and revoke links.
- Preserve view-only invitation/gallery access after archival.
- Prevent an account from joining two active weddings.

The number of records used in a demonstration may vary; scale testing uses separate controlled datasets defined in Section 18.

### 17.2 Quality gates

V1 release requires:

- All critical acceptance tests pass.
- No known critical/high-severity authorization or cross-wedding data-isolation defect.
- No duplicate RSVP totals under retries/concurrent updates.
- No storage quota bypass under concurrent uploads.
- Unit tests pass for business rules and calculations.
- Integration tests pass for auth, role enforcement, RSVP, links, archive, and media flows.
- End-to-end tests pass for the primary Admin, Organiser, family RSVP, and photo-upload journeys.
- Accessibility checks pass for core flows, with no critical automated findings and keyboard/manual verification completed.
- Load and performance targets in Section 18 are verified and documented with measured results.
- Backup/restore and data deletion are tested in a non-production environment.
- README contains architecture, setup, test instructions, diagrams, known limitations, and measured results.
- Major architecture choices are recorded as ADRs.
- Real defects and fixes are captured in a learning journal.

### 17.3 Evaluation evidence

For a portfolio/academic evaluation, present:

- Requirements traceability from each must-ship feature to tests.
- Role/permission test matrix.
- Load-test report with p50/p95 latency, throughput, and errors.
- Before/after image optimization size measurements.
- Security checklist and threat-model summary.
- Accessibility report.
- Database schema and architecture diagrams.
- Deployment evidence and monitoring screenshots.
- Demonstration data that is synthetic and contains no real personal information.

No startup activation, retention, payment, or conversion targets are required for V1.

## 18. V1 scalability, performance, and reliability requirements

V1 must implement practical scaling foundations and prove them at a realistic portfolio/demo load. It does not need premature distributed-system complexity.

### 18.1 Supported V1 design targets

Test with controlled synthetic data representing:

- 100 simultaneously active weddings.
- Up to 25 events per wedding.
- Up to 1,000 family invitations per wedding.
- Up to 2,000 tasks per wedding.
- Up to 2,000 expense records per wedding.
- Aggregate attendance counts up to 10,000 per wedding.
- Up to 2 GB normalized image storage per wedding.
- 25–50 concurrent active users across manager, RSVP, gallery, and upload flows.

These are engineering test targets, not limits imposed on normal UI record creation unless storage/security limits are explicitly defined.

### 18.2 Architecture requirements

- Use a stateless application/API layer so additional instances can be added without session affinity.
- Use a relational database as the authoritative source for memberships, permissions, events, invitations, RSVP, tasks, budget, album metadata, and quotas.
- Enforce wedding isolation and role authorization on every protected query/mutation.
- Store images in object storage, not the relational database or application filesystem.
- Serve processed images through a CDN or cacheable object delivery layer.
- Process image normalization, EXIF removal, and thumbnails through asynchronous background jobs when needed to protect request latency.
- Use direct-to-object-storage uploads with short-lived signed credentials when supported, followed by server validation/finalization.
- Keep manager sessions independent of a single application process.
- Use durable queues/jobs for image processing and deletion; operations must be retryable and idempotent.
- Apply bounded pagination to family, task, expense, album, and photo lists.
- Avoid unbounded `SELECT`, response payloads, and in-memory media processing.

### 18.3 Database requirements

- Index foreign keys and common filters, including wedding membership, event order/state, family name/phone/state, RSVP family-event key, task status/assignee/due date, expense category/status, album visibility/state, and photo album/created time.
- Enforce one RSVP row per family-event with a unique database constraint.
- Enforce one draft/active wedding membership per account through a concurrency-safe transaction/constraint strategy.
- Use atomic transactions for RSVP replacement, role/lifecycle changes, and quota reservation.
- Prevent N+1 query behavior on dashboards and lists.
- Obtain query plans for the largest test datasets and document slow-query improvements.
- Use connection pooling appropriate to the hosting/database limits.

### 18.4 Caching strategy

- Cache published invitation/event content and gallery metadata where safe.
- Never cache authenticated/private responses across wedding or family capabilities incorrectly.
- Use token-aware cache keys for bearer-link content.
- Invalidate or version cached invitation/album content after publication, revocation, rotation, deletion, or archival.
- Use browser/CDN caching for immutable versioned thumbnails and display images.
- Do not add Redis solely for V1 unless measured database/cache pressure justifies it; framework/CDN caching is sufficient initially.

### 18.5 Photo scalability

- Reserve storage quota atomically before finalizing uploads.
- Prevent concurrent uploads from exceeding the wedding quota.
- Generate at least thumbnail and display-size variants.
- Strip metadata and avoid serving unprocessed originals directly.
- Lazy-load/paginate gallery content.
- Limit simultaneous client uploads to avoid saturating mobile connections.
- Retry failed files independently.
- Make image deletion asynchronous but remove viewer access immediately.
- Track storage by wedding and verify periodic reconciliation between metadata and object storage.
- Define lifecycle cleanup for abandoned, rejected, and deleted objects.

### 18.6 Rate limiting and abuse controls

Apply separately scoped limits to:

- Magic-link requests.
- Invitation and album token lookups.
- RSVP writes.
- Upload-session creation.
- Image upload/finalization.
- Link rotation.

Limits must distinguish normal family photo batches from abuse. Rate-limit responses must be understandable and retryable. Do not rely on IP address as identity; treat it only as one abuse signal because households may share networks.

### 18.7 Performance targets

Under the V1 load profile:

- Authenticated non-media API p95 latency: <= 500 ms.
- Public invitation/RSVP API p95 latency: <= 500 ms.
- Dashboard API p95 latency: <= 1 second for the largest target dataset.
- Invitation/RSVP usable content: <= 3 seconds at p75 on a representative mobile connection.
- Manager dashboard usable content: <= 3 seconds at p75.
- Error rate under planned load: < 1%, excluding deliberate validation/rate-limit responses.
- RSVP write correctness: 100% in retry and concurrency tests.
- Image upload API should acknowledge/finalize promptly while processing progress remains visible; large image processing is asynchronous and measured separately.

Measured results, environment, dataset, and tooling must be documented; targets must not be claimed without a reproducible test.

### 18.8 Reliability and recovery

- Mutations use idempotency or natural unique constraints where retries are plausible.
- Partial batch uploads preserve successful files and report failures individually.
- Background jobs use bounded retry and dead-letter/failure visibility.
- Application health and readiness endpoints support deployment checks.
- Structured logs include request correlation IDs without personal data.
- Monitor error rate, latency, database health, queue depth/failures, upload failures, storage usage, and quota reconciliation.
- Automate database backups using the selected managed provider or documented process.
- Test restoration and record achieved recovery results.
- Failed deployment can roll back without destructive schema reversal.

### 18.9 Scaling path beyond V1

The architecture should permit later growth by:

1. Adding stateless app instances.
2. Increasing managed database capacity and adding read replicas only if measured reads require them.
3. Expanding workers independently for image processing.
4. Using CDN/object-storage scaling for galleries.
5. Introducing Redis only for demonstrated cache, rate-limit, or queue needs.
6. Partitioning/archiving high-volume audit/media metadata only when measured database size warrants it.

Do not introduce microservices, Kubernetes, database sharding, multi-region writes, or event streaming in V1 without measured necessity.

## 19. Accessibility requirements

Target WCAG 2.1 AA for core flows: keyboard operation, programmatic labels/errors, sufficient contrast, visible focus, meaningful alternatives, and no color-only meaning. Complete automated and manual keyboard checks.

## 20. Security and privacy requirements

- Encrypt traffic in transit and use platform-supported encryption at rest.
- Enforce tenant/wedding authorization server-side.
- Generate high-entropy bearer tokens; never place phone/email/sequential IDs in URLs.
- Store capability tokens securely and support independent revocation/rotation.
- Prevent cross-wedding token/media access.
- Validate and safely render user text and URLs.
- Validate image content in an isolated/safe pipeline.
- Strip EXIF/GPS and hide raw object paths.
- Exclude personal data from logs and diagnostics.
- Restrict family contact data to authenticated wedding members.
- Provide Admin export/deletion.
- Explain bearer-link forwarding and unverified uploader identity.
- Require upload permission affirmation and provide takedown support, including for children’s images.
- Do not reuse contacts for unrelated marketing by default.

## 21. Key business rules

1. Family contact is not automatically an attendee.
2. Every family-event RSVP is independent.
3. `Not invited`, `Not sent`, `Awaiting response`, and `Declined` differ.
4. Attendance counts have no hard maximum.
5. Large-count warnings never reject confirmed responses.
6. Event assignment controls invitation visibility.
7. Public-within-wedding albums are not open-web discoverable.
8. Unlisted access is possession-based, not identity-based.
9. Viewer and uploader capabilities are separate.
10. Uploads appear immediately and only managers delete them.
11. Archived weddings reject RSVP/upload changes but retain viewing.
12. Guest links remain valid until revoked/disabled/deleted.
13. Generic public QR cannot submit family RSVP.
14. Budget entries belong to the wedding, not events.
15. Buffet is informational only.

## 22. Critical acceptance scenarios

### Membership/lifecycle

- Prevent second active wedding membership.
- Archive releases members while preserving history.
- Reopen fails if a member has another active wedding.
- Last Admin cannot be removed/demoted.

### Invitation/RSVP

- Show only assigned published events.
- Accept different unrestricted counts per event.
- Confirm and accept a large count.
- Do not count contact automatically.
- Forwarded link modifies only its family RSVP.
- Link rotation invalidates old link without deleting response.
- Retries/concurrency do not double-count.
- Cancelled/unassigned event rejects RSVP.
- Deadline is informational; closure is manual.

### Tasks/budget/buffet

- Tasks may optionally reference events.
- Expenses cannot reference events.
- Totals prefer actual over estimated.
- Buffet follows event visibility and accepts no guest input.

### Photos

- Public-within-wedding is listed only inside the wedding experience.
- Unlisted album is absent from navigation.
- Viewer cannot upload; uploader cannot manage/delete.
- Accepted image becomes visible immediately after processing.
- Unsupported/malformed/oversized/over-quota upload fails clearly.
- Served derivatives contain no EXIF GPS.
- Manager deletion removes viewer access.
- Revoking uploader leaves viewer access unchanged.
- Cross-wedding media access fails.
- Concurrent upload cannot bypass quota.
- Archived wedding rejects uploads while viewing remains.

## 23. Naming direction and shortlist

The current name is a working title. “Make My Marriage” can be mistaken for matchmaking and sounds functional rather than premium. The final name should communicate celebration, union, shared planning, and lasting memories.

### Recommended naming criteria

- Easy to pronounce in India and internationally.
- Short enough for an app name and domain.
- Does not imply matrimonial matchmaking.
- Broad enough to cover planning, invitation, RSVP, and memories.
- Has an explainable emotional story.
- Avoids difficult spelling after hearing it once.
- Must pass trademark, company-name, domain, app-store, and social-handle checks before selection.

### Premium name candidates

| Name          | Meaning/story                                                                                                                                                        | Brand fit                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **Sutriva**   | Inspired by _sutra_—a thread that binds separate pieces into one whole. The product becomes the digital thread connecting plans, people, celebrations, and memories. | Strongest product story; elegant and broad.                          |
| **Aikya**     | Sanskrit-derived word for unity or oneness. It represents two people, two families, and many wedding activities coming together.                                     | Short, meaningful, premium; pronunciation should be tested.          |
| **Saanjh**    | Evokes coming together and shared moments; also associated with the warmth of evening celebrations.                                                                  | Emotional and culturally rooted; less explicitly wedding-specific.   |
| **Anvaya**    | Conveys connection, continuity, and lineage—the relationships joining through a wedding and memories continuing afterward.                                           | Elegant and meaningful; may have existing uses.                      |
| **Vowra**     | A coined blend around “vow” with a soft premium sound. It frames the product around the promise at the centre of a wedding.                                          | Global and brandable, but meaning is less Indian.                    |
| **Bandhanly** | Based on _bandhan_, the bond joining people and families, with a modern digital-product suffix.                                                                      | Clear cultural meaning, less premium than Sutriva/Aikya.             |
| **Utsavia**   | Derived from _utsav_, celebration. It represents managing the full celebration journey, not only the ceremony.                                                       | Warm and broad; spelling/pronunciation needs testing.                |
| **Milanya**   | Inspired by _milan_, a meeting or union, extended into a softer coined name.                                                                                         | Romantic and premium; requires brand storytelling.                   |
| **Vivaara**   | Inspired by _vivaah_ while remaining a coined, flowing brand name. It connects traditional wedding meaning to a modern product.                                      | Clearly wedding-adjacent; legal/domain availability must be checked. |
| **Evara**     | A coined name evoking “ever” and enduring memories. The story extends from planning the day to preserving it afterward.                                              | Premium and global, but less culturally specific.                    |

### Recommended shortlist to validate

1. **Sutriva** — best story for an all-in-one wedding product.
2. **Aikya** — strongest compact meaning of unity.
3. **Anvaya** — elegant connection and continuity story.
4. **Milanya** — emotional union-focused alternative.
5. **Vivaara** — closest to a modern Indian wedding identity.

### Naming validation process

Do not treat these as legally or digitally available until verified.

1. Test pronunciation, recall, spelling, and perceived meaning with 10–15 target users.
2. Ask what category each name suggests before explaining it.
3. Reject names frequently interpreted as matchmaking, jewellery, fashion, or unrelated finance/health products.
4. Search Indian trademark records in relevant software/event-service classes.
5. Check company names, domain variants, app stores, and social handles.
6. Select the name only after both audience and availability checks.

Until then, keep **Make My Marriage** as the internal working title.

## 24. Risks and mitigations

- **Broad V1:** Keep modules shallow and prioritize the end-to-end flow.
- **Unrestricted attendance:** Use confirmation and review flags without caps.
- **Bearer-link forwarding:** Minimize exposed data and support revocation.
- **Immediate photo publication:** Use clear notice, rate limits, deletion, revocation, and takedown support.
- **Storage cost:** Enforce quotas, optimization, and image-only uploads.
- **One-wedding recovery:** Use deterministic archive/reopen rules.
- **Brand confusion:** Validate a replacement name before branding investment.
- **Overengineering scale:** Implement pagination, object storage, stateless services, queues, indexes, and measurements; defer microservices and distributed complexity.

## 25. Release priority

### Must ship

- Authentication and one active wedding plus archived history.
- Admin/Organiser permissions.
- Wedding/event setup and dashboard.
- Task planner and wedding-wide budget.
- Family invitations, CSV import, event assignment.
- Invitation publication/sharing/QR.
- Unrestricted family-event RSVP with manual closure.
- Buffet display.
- Public-within-wedding/unlisted albums.
- Separate viewer/uploader links and QR.
- Immediate image uploads with validation, metadata stripping, quotas, deletion, and revocation.
- Archive/view-only behavior.
- Structured-data export/deletion.
- Scalability, reliability, security, accessibility, and testing gates in Sections 17–20.

### Should ship after must-ship quality

- Native share sheet.
- Large-count review queue.
- Album covers/order.
- Recent-upload dashboard widget.

### V1.1 candidates

- Manual reminder text.
- Activity history.
- More invitation themes.
- Better CSV mapping/duplicate review.
- Regional-language invitation content.
- External livestream link.
- Photo download-all/export.
- Optional pre-publication moderation.

## 26. Open technical decisions for the Technical Requirements Document

The PRD fixes behavior and scale expectations but not:

- Frontend/backend framework.
- Database/provider.
- Auth provider.
- Hosting platform.
- One-active-wedding transaction/constraint strategy.
- Token generation/hashing.
- Object storage/CDN/image pipeline.
- Queue/background jobs.
- Exact rate-limit algorithms.
- Monitoring, backups, recovery, retention/deletion jobs.
- Load-testing and analytics tooling.
- Cost model for storage and bandwidth.

These belong in the Technical Requirements Document after PRD approval.

## 27. Definition of V1 complete

V1 is complete when all functional demonstrations and quality gates in Section 17 pass, the scale targets in Section 18 are verified with reproducible measurements, and a real couple can operate the end-to-end wedding workflow without guest accounts or normal-flow support intervention.
