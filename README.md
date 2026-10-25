# Lifafa

Lifafa is an India-first wedding-planning application for couples, trusted organisers, and accountless family contacts. **Lifafa is the authoritative product name**; older source documents may retain historical working names without changing their technical meaning.

This repository currently contains the Next.js app scaffold, three design-approved surfaces, and the first account flow:

- `/` — landing page
- `/sign-in` and `/sign-up` — email/password sign-in and account creation backed by Auth.js and MongoDB
- `/onboarding` — authenticated wedding setup
- `/onboarding/success` — saved wedding summary for members
- `/app` — authenticated wedding dashboard with saved wedding details, team roster, and planning section empty states

MongoDB stores users and scrypt password hashes. Auth.js issues signed JWT sessions in secure cookies. Password signup does not verify email, and email-based password recovery is unavailable. Member invitation APIs remain implemented; acceptance verifies the exact signed-in email before creating membership. Email ownership is established for invited members by confirming their single-use email link. Wedding creation and initial Admin membership are implemented; other tenant-scoped product APIs remain unimplemented.

## Design sources

The supplied Stitch packages are the visual authority and remain unchanged:

- `Lifafa_Landing_page/`
- `Lifafa_Auth/`
- `Lifafa_Dashboard/`

Each contains `DESIGN.md`, `code.html`, and `screen.png`. Production components adapt their visual and interaction intent into accessible React without CDN Tailwind, remote icons, or copied prototype scripts.

**Design gate:** do not create a product page until its Stitch design and functional slice are approved. The dashboard reuses the approved Stitch package. Unimplemented planning modules link to clearly marked empty sections; no sample metrics or activity are presented as saved data.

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

`.env.local` is git-ignored. The local setup currently uses the MongoDB values supplied in `atlas-credentials.env`; keep both files out of version control. Password authentication requires `MONGODB_URI`, `MONGODB_DB_NAME`, and `AUTH_SECRET`. Never commit secrets.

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

Email/password signup/sign-in and MongoDB-backed password hashes are implemented. Standalone signup does not verify email; accepting a member invitation does. Onboarding creates a draft wedding and Admin membership in one MongoDB transaction. A partial unique membership index enforces one active wedding per user. Users without an active wedding enter onboarding; existing members see their wedding summary. Wedding title, names, date, and city are persisted. The onboarding and ceremonial success screens follow Stitch project 4568375254183970834, screens 0ec66b971bac4e06a057260f93d373c0 and 0aa840bf816848898402cbbf640fdeaf.

## Deferred providers and dependencies

- Zod
- Upstash Redis for distributed rate limiting (current auth uses a MongoDB-backed limiter)
- Sentry
- Inngest
- Cloudflare R2 SDK and image processing
- QR, CSV, OpenAPI, and k6 tooling

See `docs/` for product, architecture, database, and API decisions.

## Member invitations

The wedding summary navbar opens a Wedding members dialog where Admins invite an Admin or Organiser. Organisers can view the team but cannot invite members. Invitations expire after 24 hours and can be accepted once, by the exact invited account.

The email link opens `/join` with wedding, inviter, and assigned-role details. New invitees enter their name and a password directly on that page. The invitation registration endpoint atomically creates their account, verifies email ownership through the token, creates wedding membership with the invitation’s role, and consumes the invitation. The browser then signs them in and opens the wedding summary. Existing users enter their existing password and accept the invitation; existing account passwords are never overwritten. A different signed-in account must switch to the invited account. Invited names appear in the member list.

The email and role are read from the stored invitation, never trusted from the form. Preview uses a rate-limited POST with a token in the body and a no-store response; previews and GET requests never accept invitations. Registration requires a same-origin request and a transaction-capable MongoDB deployment. The unique active-membership index still enforces one active wedding per user.

Invitations use Nodemailer with authenticated SMTP. Copy the SMTP settings from `.env.example` into `.env.local`, then configure:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-google-app-password
SMTP_FROM="Lifafa <your-email@gmail.com>"
APP_BASE_URL=http://localhost:3000
```

For Gmail, enable 2-Step Verification and create an [app password](https://myaccount.google.com/apppasswords). Use that password for `SMTP_PASSWORD`, and use the same Gmail address for `SMTP_USER` and `SMTP_FROM`. App passwords may be unavailable under some Google account or Workspace policies. See [Nodemailer’s Gmail guide](https://nodemailer.com/usage/using-gmail/). Restart the development server after updating environment settings. Previous `AUTH_RESEND_KEY` and `AUTH_EMAIL_FROM` settings can be removed; they are no longer used.

Other SMTP providers work with the same settings. Port 465 uses `SMTP_SECURE=true`; port 587 uses `SMTP_SECURE=false` with mandatory STARTTLS. TLS certificate verification stays enabled. Provider sending limits and sender policies still apply. Set `APP_BASE_URL` to your externally reachable app URL before inviting people on other devices; localhost links work only on the machine running the app.

Failed sends appear in invitation history. Send a new invitation to retry. A successful send means the SMTP server accepted the message, not that inbox delivery is confirmed. SMTP has no provider idempotency key, so an interrupted connection after acceptance can leave delivery uncertain. Invitation acceptance remains single-use, tied to the invited account, and expires after 24 hours. Changing or removing existing members remains deferred.

## Dashboard flow

New users sign in, complete onboarding, and enter the dashboard manually from the success screen. Returning wedding members go directly to `/app`. Wedding identity, date, location, role, and the active team roster come from MongoDB; the countdown uses the wedding time zone. Events, tasks, families/RSVP, budget, guest invitation publishing, and photo albums are marked as coming soon until their functional slices are built. Wedding members controls remain available from the dashboard header.

### Events

`/app/events` provides wedding-scoped event creation, editing, status filters, details, publication, and confirmed cancellation. Admins and Organisers share event permissions. Drafts may omit scheduling details; publication requires a valid date and either a start time or explicit time-to-be-confirmed choice. End times may cross midnight. Dates and times are interpreted in the wedding time zone and stored as UTC instants alongside the editable local schedule.

The dashboard displays the actual planned-event count and next upcoming published event. Cancelling retains the event and audit attribution; cancelled events are read-only. No invitations or emails are sent by publishing or cancelling. Guest invitation integration remains a later feature. Event writes check active membership and wedding lifecycle inside a transaction, serialize with member/lifecycle changes, enforce the 25-event limit, and reject stale edit versions. Events currently follow creation order.

### Tasks

`/app/tasks` provides a shared task list grouped into overdue, upcoming/in-progress, and completed work. Admins and Organisers can create, edit, assign, complete/reopen, and permanently delete tasks after confirmation. Titles are required; notes, category, ceremony, assignee, and scheduling are optional. New assignments use active wedding members, and new event links use non-cancelled events belonging to the same wedding. Historical assignments to former members and cancelled events remain visible and can be retained while editing.

Due dates use the wedding time zone; date-only deadlines mean 23:59. The editable local date/time is retained alongside the UTC `dueAt` instant. Completion records `completedAt`; reopening clears it. Writes check membership and lifecycle in MongoDB transactions, serialize with event/member changes, enforce the 2,000-task wedding limit, and reject stale versions. Assigning a task does not send email or notifications.

The workspace supports title search, status/priority/event/assignee filters, overdue and assigned-to-me shortcuts, and incremental list rendering. The authenticated GET API returns 50 matching tasks per cursor page. The dashboard shows live task totals and upcoming open tasks, with links for due today, overdue, and completed work. Comments, attachments, dependencies, recurring tasks, and notifications are outside this version.

### Budget and expenses

`/app/budget` provides a wedding-wide INR spending target and expense records for Admins and Organisers. Expenses support category (suggested or custom), description, vendor/payee, optional estimated and actual amounts, amount paid, payment status, due date, notes, editing, and confirmed permanent deletion. Search, category/status filters, and an outstanding-payments shortcut operate on the saved ledger. The desktop table becomes expense cards on mobile.

Money is stored as bounded safe integer paise. UI decimal INR strings convert directly into paise; API inputs must already be integer paise. Blank estimates/actuals are unknown, while zero is a known amount. Actual replaces estimated in projected spending. Paid cannot exceed actual, and positive payments require an actual amount and a matching Partially paid/Paid status. Unpriced expenses are explicitly flagged as excluded from projected totals. A zero wedding budget is supported and differs from an unset target.

Totals are computed from saved expenses rather than persisted as authoritative counters. The dashboard displays budget, projected spending, paid, outstanding, and remaining/over-budget amounts. Mutations check active wedding access and lifecycle in transactions, serialize with member changes, enforce the 2,000-expense cap, and reject stale edit versions using `If-Match`. `Idempotency-Key` receipts protect budget and expense mutations from duplicate retries for 30 days. Categories are resolved within the current wedding and created transactionally when needed.

This is manual financial coordination: no money is transferred, and no vendors are notified. Event allocation, payment processing, instalment ledgers, CSV export, and separate category-management screens are outside this version.

### Families and household contacts

`/app/families` provides family/contact records, international phone formatting, optional email, bounded tags and internal notes, event assignment, duplicate review, archive/restore, and search/filter tools. Admins and Organisers manage records. Newly assigned events must belong to the wedding and cannot be cancelled; drafts can be assigned for planning. Assignments use `familyEventRsvps` rows initialized to `AWAITING` with zero adult/child counts. Archiving retains details and assignments, and an event with RSVP history cannot be unassigned. No invitation is sent and the contact is never automatically counted as attending.

CSV imports accept files or pasted CSV up to 1 MB and 1,000 rows. Required headers are `familyName,contactName,phone`; optional headers are `email,tags,notes`. Separate tags with `|`. Server previews show validation errors and duplicate warnings. Invalid rows are excluded by default, and selected duplicate rows require explicit acknowledgement. Commit rechecks duplicates against current data, reports actual imported/skipped/failed rows, and stores results so a retry does not duplicate records. Previews expire after 24 hours; failed rows can be corrected and uploaded again. The wedding limit is 1,000 total family records, including archives.

Admin-only CSV export supports all active families or the current filtered list. Exports include contacts, tags, assigned event names and status, exclude internal notes/private invitation credentials, and neutralize spreadsheet formula cells. Phone values in protected CSV exports may have a leading apostrophe for spreadsheet safety.

Manual changes check current wedding membership/lifecycle inside transactions, enforce optimistic versions through `If-Match`, and use 30-day idempotency receipts. Event assignments and duplicate checks serialize with concurrent event/member changes. The dashboard shows active families and active families without assigned events. Invitation publishing, links/QR sharing, and RSVP collection remain upcoming features.
