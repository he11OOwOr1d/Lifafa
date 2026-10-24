import Link from 'next/link'
import { Brand } from '@/components/ui/brand'
import { Glyph } from '@/components/ui/icons'
import { DemoRsvpChoice } from '@/components/landing/demo-rsvp-choice'

const fragments = [
  [
    'Chat Chaos',
    'forum',
    'Agreements buried in chats',
    'Vendor notes lost under forwarded messages.',
  ],
  [
    'Broken Sheets',
    'table',
    'Formula errors & overwrites',
    'Accidental edits and conflicting guest counts.',
  ],
  [
    'Lost Memories',
    'cloudOff',
    'Compressed photo links',
    'Expired cloud links and blurry screenshots.',
  ],
  [
    'Room Mix-ups',
    'editNote',
    'Handwritten register delays',
    'Arrival bottlenecks with zero live sync.',
  ],
] as const

const paradigm = [
  ['groups', 'Elders & Family Roles', 'Couples hold master controls; family sees assigned tasks.'],
  [
    'mailRead',
    'One-Link Family RSVP',
    'Invite whole households via WhatsApp with headcount & rooms.',
  ],
  [
    'photoCamera',
    'Instant QR Photo Stream',
    'Table QR scans for direct, full-res ritual album uploads.',
  ],
] as const

const coreMetrics = [
  ['Household RSVPs', '384', '/ 420 Confirmed', '91% attendance verified via WhatsApp'],
  ['Auspicious Shagun', '₹34.8L', 'Verified', 'Private ledger balanced · ₹1 seal locked'],
  ['Family Duties', '14 / 16', 'In Motion', 'Transport, rituals & welcomes coordinated'],
  ['Guest Pulse', '42', 'Arrivals Today', 'Fleet running · 18 room check-ins ready'],
] as const

const ritualFlow = [
  ['sunny', 'Haldi Ceremony', 'Nov 24 · 11:30 AM · Courtyard Lawn', 'Lead: Rajesh Chacha', 'teal'],
  [
    'nightlife',
    'Mehndi & Sangeet',
    'Nov 25 · 6:30 PM · Grand Ballroom',
    'Lead: Kabir Brother',
    'plum',
  ],
  [
    'celebration',
    'Vedic Vivah & Pheras',
    'Nov 27 · 4:00 PM · Mandap by Lake',
    'Lead: Sunita Masi',
    'teal',
  ],
] as const

const privacyControls = [
  [
    'elderly',
    'Elder WhatsApp Portals',
    'Personal Hindi / English invites with 1-tap responses',
    'Active',
    'leaf',
  ],
  [
    'keyOff',
    'Zero Guest Passwords',
    'Each household accesses via private cryptographic magic link',
    '142 Sent',
    'teal',
  ],
  [
    'lock',
    'Confidential Financials Masked',
    'Budget and shagun totals invisible to general coordinators',
    '',
    'plain',
  ],
] as const

const phases = [
  {
    number: '01',
    phase: 'Phase 1',
    tag: 'Ceremony Blueprints',
    icon: 'wallet',
    title: '1. Planning',
    subtitle: 'Curate ceremonies & duties',
    copy: 'Set up auspicious ritual timings, manage private confidential shagun ledgers, and assign trusted relatives without awkward follow-ups.',
    footnote: 'Private budgets & role isolation',
  },
  {
    number: '02',
    phase: 'Phase 2',
    tag: 'WhatsApp Native',
    icon: 'mailRead',
    title: '2. Inviting',
    subtitle: 'Household WhatsApp links',
    copy: 'Deliver personal 1-tap passes directly to WhatsApp. Elders enjoy regional Hindi portals, large text, and zero apps, passwords, or logins.',
    footnote: 'Live room & headcount confirmation',
  },
  {
    number: '03',
    phase: 'Phase 3',
    tag: 'Live Sequence',
    icon: 'syncAlt',
    title: '3. Coordination',
    subtitle: 'Live ritual & fleet sync',
    copy: 'Real-time ceremony timelines, chauffeur contact delegation, and hotel check-in synchronization ensure families stay calm during festivities.',
    footnote: 'Zero confusion & instant vendor reach',
  },
  {
    number: '04',
    phase: 'Phase 4',
    tag: 'Original Quality',
    icon: 'photoCamera',
    title: '4. Remembering',
    subtitle: 'Table QR photo vault',
    copy: 'Brass standees on guest tables capture uncompressed ritual snaps and blessings into private, auto-sorted ceremony heirlooms forever.',
    footnote: 'Full-res stream & digital keepsake',
  },
] as const

const demonstrations = [
  {
    number: '01',
    label: 'Demonstration A',
    title: 'Clarity before the celebration.',
    copy: 'Manage all ceremonies under one umbrella without granting access to sensitive master budgets.',
    points: [
      [
        'verified',
        'Ritual Tabs',
        'Distinct views for Haldi, Mehndi, Sangeet, and Vivah with separate vendor contacts.',
      ],
      [
        'notifications',
        'Milestone Alerts',
        'Automated nudges for choreography sync, venue setup cutoffs, and entry timings.',
      ],
      [
        'shieldPerson',
        'Ownership Badges',
        'Designated family leads see only their rituals with isolated financial permissions.',
      ],
    ],
  },
  {
    number: '02',
    label: 'Demonstration B',
    title: 'Inviting a family should feel effortless.',
    copy: 'Capture accurate household responses and travel schedules without endless telephone follow-ups.',
    points: [
      [
        'link',
        'One Private Link',
        'Household head confirms for all family members in a single tap.',
      ],
      [
        'flight',
        'Travel Preferences',
        'Precise shuttle, room, and arrival notes with zero friction.',
      ],
      ['chat', 'WhatsApp-Ready', 'Opens instantly inside chat with zero logins or passwords.'],
    ],
  },
  {
    number: '03',
    label: 'Demonstration C',
    title: 'Let everyone contribute to the memories.',
    copy: 'Collect uncompressed candid moments that usually disappear inside private family chats.',
    points: [
      [
        'qrCode',
        'Table QR Standees',
        'Guests scan and upload instantly from their camera without installing an app.',
      ],
      [
        'cloudUpload',
        'Zero App Friction',
        'Uncompressed direct uploads preserved in their original camera resolution.',
      ],
      [
        'autoAwesome',
        'Automatic Sorting',
        'Snaps segregated by ritual date, timestamp, and family contributor.',
      ],
    ],
  },
] as const

const elderPillars = [
  [
    'touchApp',
    'Zero Tech Friction',
    '1-Tap Native',
    'Big readable fonts, natural Hindi/English wording, and 1-tap confirmation. No passwords, no apps to install.',
  ],
  [
    'phoneDisabled',
    'Save 50+ Phone Calls',
    'No Phone Tag',
    'Chauffeur timings, hotel room numbers, and muhurat hours stay updated right in their chat, ending repetitive queries.',
  ],
  [
    'family',
    'Private Family Circles',
    'Targeted',
    'Grandparents only see events meant for them, shielding intimate ceremonies from chaos and awkward coordination.',
  ],
  [
    'taskAlt',
    'Calm Certainty for Parents',
    'Live Headcounts',
    'Instant headcounts without awkward reminders or frantic last-minute confusion, keeping families relaxed.',
  ],
] as const

const footerColumns = [
  ['Platform', ['Product', 'How it works', 'For families', 'Photos']],
  ['Access', ['Sign in', 'Start planning free', 'Contact']],
  ['Integrity', ['Privacy', 'Terms']],
] as const

export function LandingPage() {
  return (
    <div className="bg-surface">
      <header className="bg-surface/90 border-border-strong/30 fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 sm:px-8 lg:px-12">
          <Brand href="/" />
          <nav aria-label="Main navigation" className="hidden items-center gap-10 md:flex">
            <a
              href="#how-it-works"
              className="text-plum/70 hover:text-plum text-[13px] font-medium tracking-[0.16em] uppercase transition-colors"
            >
              Product
            </a>
            <a
              href="#journey"
              className="text-plum/70 hover:text-plum text-[13px] font-medium tracking-[0.16em] uppercase transition-colors"
            >
              How it works
            </a>
            <a
              href="#family-portal"
              className="text-plum/70 hover:text-plum text-[13px] font-medium tracking-[0.16em] uppercase transition-colors"
            >
              For families
            </a>
            <a
              href="#photo-demo"
              className="text-plum/70 hover:text-plum text-[13px] font-medium tracking-[0.16em] uppercase transition-colors"
            >
              Memories
            </a>
          </nav>
          <div className="flex items-center gap-6">
            <Link
              href="/sign-in"
              className="text-plum/80 hover:text-plum hidden text-[13px] font-medium tracking-wide transition-colors sm:inline-block"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="bg-plum text-white hover:bg-plum-deep inline-flex items-center justify-center rounded-full px-5 py-2.5 text-[13px] font-medium tracking-wider shadow-sm transition-all"
            >
              Start planning free
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="pt-20">
        <Hero />
        <LayerRule label="Layer 01 · Unfolding The Reality" />
        <ProblemSection />
        <LayerRule label="Layer 02 · Master Workspace" />
        <CoreArchitecture />
        <LayerRule label="Layer 03 · The Complete Wedding Journey" />
        <Journey />
        <LayerRule label="Layer 04 · Day-Of Celebration Toolkit" />
        <Demonstrations />
        <LayerRule label="Layer 05 · Honoring Generations" />
        <ElderSanman />
        <FinalCta />
      </main>

      <SiteFooter />
    </div>
  )
}

function LayerRule({ label }: { label: string }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl items-center px-6 sm:px-8 lg:px-12">
      <span className="border-plum/20 flex-1 border-t border-dashed" />
      <span className="border-plum/25 text-plum bg-surface relative mx-4 flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
        <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
        {label}
      </span>
      <span className="border-plum/20 flex-1 border-t border-dashed" />
    </div>
  )
}

function Hero() {
  return (
    <section className="mx-auto w-full max-w-7xl overflow-hidden px-6 pt-8 pb-16 sm:px-8 md:pt-14 md:pb-24 lg:px-12">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="z-10 flex flex-col items-start lg:col-span-6">
          <div className="border-plum/20 bg-surface-low mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 shadow-sm">
            <span className="bg-plum flex size-4 items-center justify-center rounded-full text-[9px] font-bold text-white">
              ₹1
            </span>
            <span className="text-plum text-[11px] font-semibold tracking-wider uppercase">
              The Digital Shagun Lifafa
            </span>
            <span className="bg-border-strong h-2 w-px" aria-hidden="true" />
            <span className="text-teal text-[11px] font-medium">Reimagined for Families</span>
          </div>

          <h1 className="display text-plum text-4xl leading-[1.08] font-normal sm:text-5xl lg:text-6xl">
            The wedding lifafa,{' '}
            <em className="text-plum italic">reimagined for modern families.</em>
          </h1>
          <p className="text-ink-muted mt-6 max-w-xl text-lg leading-relaxed">
            Traditionally, a lifafa carried gold, blessings, and shared duty. Lifafa brings every
            ritual, private pass, and family duty into one quiet digital home.
          </p>

          <div className="mt-8 flex w-full flex-wrap items-center gap-4 sm:w-auto">
            <Link href="/sign-up" className="btn-primary px-7 py-3.5">
              Open Your Wedding Lifafa
              <Glyph name="arrowForward" className="size-[18px]" />
            </Link>
            <a href="#how-it-works" className="btn-secondary px-6 py-3.5">
              Explore the Anatomy
            </a>
          </div>

          <div className="text-ink-muted mt-8 flex items-center gap-2.5 text-[13px]">
            <span className="bg-teal-container text-teal flex size-5 items-center justify-center rounded-full">
              <Glyph name="check" className="size-3" />
            </span>
            A shared digital heirloom for couples, parents, organisers, and guests.
          </div>
        </div>

        <div className="relative flex items-center justify-center py-6 lg:col-span-6">
          <div className="bg-plum-fixed/30 pointer-events-none absolute -top-10 -right-10 size-96 rounded-full blur-3xl" />
          <div className="bg-teal-container/40 pointer-events-none absolute -bottom-8 left-10 size-80 rounded-full blur-3xl" />
          <AuspiciousEnvelope />
        </div>
      </div>
    </section>
  )
}

function AuspiciousEnvelope() {
  return (
    <div className="border-plum bg-plum relative z-10 mx-auto w-full max-w-lg rounded-3xl border p-2.5 shadow-[0_24px_50px_rgba(42,30,36,0.18)] sm:p-3">
      <div className="bg-plum-deep relative flex items-center justify-between overflow-hidden rounded-t-2xl border-b border-white/15 px-5 pt-4 pb-3">
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
          preserveAspectRatio="none"
          viewBox="0 0 400 48"
          aria-hidden="true"
        >
          <path
            d="M0,0 L200,34 L400,0"
            fill="none"
            stroke="#e4c3a2"
            strokeDasharray="5,4"
            strokeWidth="1.2"
          />
        </svg>
        <div className="relative flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#a8405a] text-sm font-bold text-white">
            ₹1
          </span>
          <div>
            <p className="text-[10px] font-semibold tracking-widest text-white/80 uppercase">
              Auspicious Envelope
            </p>
            <p className="text-[10px] text-white/50">Seal No. LF-2025 · Udaipur Vivah</p>
          </div>
        </div>
        <span className="relative rounded-full border border-white/20 px-2.5 py-0.5 text-[10px] text-white/70">
          Unsealed Pocket
        </span>
      </div>

      <div className="bg-surface-white rounded-b-2xl p-5">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex gap-1" aria-hidden="true">
              <span className="bg-border-strong size-2 rounded-full" />
              <span className="bg-border-strong size-2 rounded-full" />
              <span className="bg-border-strong size-2 rounded-full" />
            </span>
            <span className="text-ink ml-2 text-[11px] font-semibold">
              Lifafa Workspace · Central Hub
            </span>
          </div>
          <span className="bg-teal-soft text-teal flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
            <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
            Ceremony Hub · Live Sync
          </span>
        </div>

        <div className="flex items-start justify-between pt-4">
          <div>
            <p className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
              Udaipur Vivah · 4 Ceremonies
            </p>
            <h2 className="display text-plum mt-1 text-2xl font-medium">Rohan & Priyam</h2>
            <p className="text-ink-muted mt-0.5 text-[11px]">
              Nov 24–28, 2025 · 142 Households Connected
            </p>
          </div>
          <span className="bg-plum flex size-10 items-center justify-center rounded-lg text-xs font-semibold text-white">
            R&P
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            ['Attending', '384', '(91%)'],
            ['Committed', '₹34.8L', '/ 40L'],
            ['Haldi In', '64 Days', ''],
          ].map(([label, value, suffix]) => (
            <div key={label} className="bg-surface-low rounded-lg p-2.5">
              <p className="text-ink-subtle text-[10px] tracking-wide uppercase">{label}</p>
              <p className="mt-0.5">
                <span className="display text-plum text-lg font-medium">{value}</span>
                {suffix && <span className="text-ink-subtle ml-1 text-[10px]">{suffix}</span>}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-2">
          <div className="bg-surface-low flex items-center justify-between rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="bg-teal-soft text-teal flex size-7 items-center justify-center rounded-md">
                <Glyph name="assignment" className="size-3.5" />
              </span>
              <div>
                <p className="text-ink text-[11px] font-semibold">Rajesh Chacha · Logistics</p>
                <p className="text-ink-subtle text-[10px]">Airport shuttles & baraat locked</p>
              </div>
            </div>
            <span className="bg-leaf-fixed text-on-leaf-fixed rounded px-2 py-0.5 text-[10px] font-semibold">
              On Track
            </span>
          </div>

          <div className="bg-surface-low flex items-center justify-between rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="bg-surface-container text-ink-muted flex size-7 items-center justify-center rounded-md">
                <Glyph name="mailRead" className="size-3.5" />
              </span>
              <div>
                <p className="text-ink flex items-center gap-1.5 text-[11px] font-semibold">
                  The Kapoor Family
                  <span className="bg-leaf-fixed text-on-leaf-fixed rounded px-1.5 py-0.5 text-[9px] font-semibold">
                    4 Confirmed
                  </span>
                </p>
                <p className="text-ink-subtle text-[10px]">Ground floor room · RSVP via WhatsApp</p>
              </div>
            </div>
            <span className="text-teal">
              <Glyph name="checkCircle" className="size-4" />
            </span>
          </div>

          <div className="bg-surface-low flex items-center justify-between rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="bg-plum-fixed text-on-plum-fixed flex size-7 items-center justify-center rounded-md">
                <Glyph name="photoCamera" className="size-3.5" />
              </span>
              <div>
                <p className="text-ink flex items-center gap-1.5 text-[11px] font-semibold">
                  Haldi Photos
                  <span className="text-ink-subtle text-[10px] font-normal">· 48 raw snaps</span>
                </p>
              </div>
            </div>
            <span className="bg-teal-fixed text-on-teal-fixed rounded px-2 py-0.5 text-[10px] font-semibold">
              Live Stream
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function ProblemSection() {
  return (
    <section className="bg-surface-warm border-border-strong/40 border-y py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="mb-12 max-w-2xl md:mb-16">
          <span className="text-teal text-xs font-semibold tracking-wider uppercase">
            The Planning Reality
          </span>
          <h2 className="display text-plum mt-2 text-3xl sm:text-4xl">
            Wedding planning shouldn’t live in ten different places.
          </h2>
          <p className="text-ink-muted mt-4 text-lg leading-relaxed">
            Plans change, duties overlap, and details vanish across scattered group chats,
            spreadsheet overwrites, and handwritten registers.
          </p>
        </div>

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            {fragments.map(([label, icon, title, copy]) => (
              <div
                key={label}
                className="bg-surface-white border-border-strong/40 rounded-lg border p-4 shadow-sm"
              >
                <div className="text-ink-subtle mb-2 flex items-center justify-between">
                  <span className="text-error text-[11px] font-semibold">{label}</span>
                  <Glyph name={icon} className="size-[18px]" />
                </div>
                <p className="text-plum text-sm font-medium">{title}</p>
                <p className="text-ink-subtle mt-1 text-xs">{copy}</p>
              </div>
            ))}
          </div>

          <div className="bg-surface-white border-border-strong/50 rounded-xl border p-6 shadow-md md:p-7 lg:col-span-6">
            <div className="border-border-strong/30 flex items-center justify-between border-b pb-3.5">
              <div className="flex items-center gap-2">
                <span className="bg-teal size-2.5 rounded-full" aria-hidden="true" />
                <span className="text-teal text-[11px] font-semibold tracking-wider uppercase">
                  The Lifafa Paradigm
                </span>
              </div>
              <span className="bg-teal-container text-teal rounded px-2 py-0.5 text-[11px] font-semibold">
                Unified Clarity
              </span>
            </div>
            <div className="mt-5 space-y-3.5">
              {paradigm.map(([icon, title, copy]) => (
                <div
                  key={title}
                  className="bg-surface-low/60 border-border-strong/30 flex items-start gap-3 rounded-lg border p-3.5"
                >
                  <span className="text-teal mt-0.5">
                    <Glyph name={icon} className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-plum text-sm font-semibold">{title}</h3>
                    <p className="text-ink-muted mt-0.5 text-xs">{copy}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function CoreArchitecture() {
  return (
    <section
      id="how-it-works"
      className="mx-auto w-full max-w-7xl px-6 py-16 sm:px-8 md:py-24 lg:px-12"
    >
      <div className="mx-auto mb-14 max-w-3xl text-center">
        <span className="text-plum border-plum/20 bg-surface inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
          <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
          Layer 02 · Master Workspace · Core Architecture
        </span>
        <h2 className="display text-plum mt-4 text-3xl sm:text-4xl">
          One place for everything that brings the wedding together.
        </h2>
        <p className="text-ink-muted mt-4 text-lg leading-relaxed">
          A calm command center for couples and families. Manage duties, track shagun, and guide
          every guest without confusing anyone with apps or jargon.
        </p>
      </div>

      <div className="bg-surface-white border-border-strong/50 overflow-hidden rounded-xl border shadow-lg">
        <div className="bg-plum flex flex-wrap items-center justify-between gap-4 px-6 py-5 md:px-7">
          <div className="flex items-center gap-4">
            <span className="bg-surface flex size-11 items-center justify-center rounded-lg text-sm font-bold text-[#a8405a]">
              ₹1
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="display text-base font-medium text-white">
                  Udaipur Celebration Hub
                </h3>
                <span className="bg-plum-fixed text-on-plum-fixed rounded px-2 py-0.5 text-[10px] font-semibold">
                  Live Sync · Couple Command
                </span>
              </div>
              <p className="text-[11px] text-white/60">
                Rohan & Priyam · Leela Palace & Jagmandir Island
              </p>
            </div>
          </div>
          <span className="bg-plum-deep rounded-full px-3 py-1 text-[11px] font-semibold text-[#e4c3a2]">
            Countdown: 64 Days to Haldi
          </span>
        </div>

        <div className="border-border-strong/30 grid grid-cols-2 divide-x divide-y border-b lg:grid-cols-4 lg:divide-y-0">
          {coreMetrics.map(([label, value, suffix, note]) => (
            <div key={label} className="p-5">
              <p className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                {label}
              </p>
              <p className="mt-1.5 flex items-baseline gap-1.5">
                <span className="display text-plum text-3xl font-medium">{value}</span>
                <span className="text-ink-muted text-[11px] font-semibold">{suffix}</span>
              </p>
              <p className="text-ink-subtle mt-1 text-[10px]">{note}</p>
            </div>
          ))}
        </div>

        <div className="divide-border-strong/30 grid grid-cols-1 divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="p-6">
            <div className="border-border-strong/30 flex items-center justify-between border-b pb-3">
              <span className="text-plum flex items-center gap-2 text-xs font-semibold">
                <Glyph name="schedule" className="size-4" />
                Upcoming Ritual Flow
              </span>
              <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                Live Sequence
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {ritualFlow.map(([icon, title, when, lead, tone]) => (
                <div
                  key={title}
                  className="bg-surface-low/70 border-border-strong/30 flex items-center justify-between rounded-xl border p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="bg-teal-soft text-teal flex size-8 items-center justify-center rounded-md">
                      <Glyph name={icon} className="size-4" />
                    </span>
                    <div>
                      <p className="text-plum text-xs font-semibold">{title}</p>
                      <p className="text-ink-subtle text-[11px]">{when}</p>
                    </div>
                  </div>
                  <span
                    className={
                      tone === 'plum'
                        ? 'bg-plum-fixed text-on-plum-fixed rounded-full px-2 py-0.5 text-[10px] font-semibold'
                        : 'bg-leaf-fixed text-on-leaf-fixed rounded-full px-2 py-0.5 text-[10px] font-semibold'
                    }
                  >
                    {lead}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6">
            <div className="border-border-strong/30 flex items-center justify-between border-b pb-3">
              <span className="text-plum flex items-center gap-2 text-xs font-semibold">
                <Glyph name="shield" className="size-4" />
                Quiet Delegation & Privacy Controls
              </span>
              <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                Real-time
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {privacyControls.map(([icon, title, copy, chip, tone]) => (
                <div
                  key={title}
                  className="bg-surface-low/70 border-border-strong/30 flex items-center justify-between gap-3 rounded-xl border p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="bg-surface-container text-ink-muted flex size-8 items-center justify-center rounded-md">
                      <Glyph name={icon} className="size-4" />
                    </span>
                    <div>
                      <p className="text-plum text-xs font-semibold">{title}</p>
                      <p className="text-ink-subtle text-[11px]">{copy}</p>
                    </div>
                  </div>
                  {chip ? (
                    tone === 'leaf' ? (
                      <span className="bg-leaf-fixed text-on-leaf-fixed rounded-full px-2 py-0.5 text-[10px] font-semibold">
                        {chip}
                      </span>
                    ) : (
                      <span className="bg-teal-fixed text-on-teal-fixed rounded-full px-2 py-0.5 text-[10px] font-semibold">
                        {chip}
                      </span>
                    )
                  ) : (
                    <span className="text-teal">
                      <Glyph name="checkCircle" className="size-4" />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-surface-low border-border-strong/30 flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4 text-[11px]">
          <p className="text-ink-muted flex items-center gap-2">
            <span className="text-teal">
              <Glyph name="shield" className="size-3.5" />
            </span>
            Protected with end-to-end family privacy · Relatives only see their ritual duties, while
            couples retain full clarity
          </p>
          <p className="text-teal font-semibold">100% WhatsApp Native · Zero App Downloads</p>
        </div>
      </div>
    </section>
  )
}

function Journey() {
  return (
    <section
      id="journey"
      className="bg-surface-warm border-border-strong/40 scroll-mt-20 border-t py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="mb-14 max-w-2xl">
          <span className="text-plum border-plum/20 bg-surface inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
            <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
            Lifecycle & Sequence · 4 Unsealed Stages
          </span>
          <h2 className="display text-plum mt-2 text-3xl sm:text-4xl">
            From first thought to forever cherished.
          </h2>
          <p className="text-ink-muted mt-4 text-lg leading-relaxed">
            An auspicious Indian wedding unfolds across distinct ceremonial phases. Lifafa quietly
            orchestrates every step from initial family delegation to preserved heirloom memories.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {phases.map((phase) => (
            <article
              key={phase.number}
              className="bg-surface-white border-border-strong/50 flex flex-col justify-between rounded-xl border p-5 shadow-sm"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="display text-plum text-xl italic">{phase.number}</span>
                  <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                    {phase.phase}
                  </span>
                  <span className="bg-teal-soft text-teal rounded px-2 py-0.5 text-[10px] font-semibold">
                    {phase.tag}
                  </span>
                </div>
                <span className="bg-surface-container text-plum mb-3 flex size-10 items-center justify-center rounded-xl">
                  <Glyph name={phase.icon} className="size-5" />
                </span>
                <h3 className="display text-plum text-lg font-medium">{phase.title}</h3>
                <p className="text-teal mt-0.5 text-xs font-medium">{phase.subtitle}</p>
                <p className="text-ink-muted mt-2.5 text-xs leading-relaxed">{phase.copy}</p>
              </div>
              <div className="border-border-strong/30 text-teal mt-5 flex items-center gap-1.5 border-t pt-3">
                <Glyph name="checkCircle" className="size-4" />
                <span className="text-[11px]">{phase.footnote}</span>
              </div>
            </article>
          ))}
        </div>

        <div className="bg-surface-white border-border-strong/40 mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border px-6 py-5 shadow-sm">
          <div className="flex items-center gap-4">
            <span className="bg-plum flex size-9 items-center justify-center rounded-full text-xs font-bold text-white">
              ₹1
            </span>
            <p className="text-ink-muted text-sm">
              Every stage is linked in one quiet Lifafa, preserving warmth and eliminating friction
              across generations.
            </p>
          </div>
          <Link href="/sign-up" className="text-plum flex items-center gap-2 text-sm font-semibold">
            Explore Workspace
            <Glyph name="arrowForward" className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}

function Demonstrations() {
  return (
    <section
      id="photo-demo"
      className="mx-auto w-full max-w-7xl space-y-10 px-6 py-16 sm:px-8 md:py-24 lg:px-12"
    >
      <div className="max-w-2xl">
        <span className="text-plum border-plum/20 bg-surface inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
          <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
          Layer 04 · On-The-Ground Clarity
        </span>
        <h2 className="display text-plum mt-4 text-3xl sm:text-4xl">
          How Lifafa brings calm to the celebration.
        </h2>
        <p className="text-ink-muted mt-4 text-base leading-relaxed">
          From vendor coordination and household RSVP tracking to spontaneous table memories,
          designed for seamless real-world execution.
        </p>
      </div>

      {demonstrations.map((demo, index) => (
        <article
          key={demo.number}
          className="bg-surface-white border-border-strong/40 rounded-2xl border p-6 shadow-sm md:p-8"
        >
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className={index === 1 ? 'lg:order-2 lg:col-span-6' : 'lg:order-1 lg:col-span-6'}>
              <div className="flex items-baseline gap-3">
                <span className="display text-teal text-xl italic">{demo.number}</span>
                <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                  {demo.label}
                </span>
              </div>
              <h3 className="display text-plum mt-2 text-2xl font-medium sm:text-3xl">
                {demo.title}
              </h3>
              <p className="text-ink-muted mt-3 leading-relaxed">{demo.copy}</p>
              <ul className="mt-5 space-y-3">
                {demo.points.map(([icon, title, copy]) => (
                  <li key={title} className="flex items-start gap-2.5">
                    <span className="text-teal mt-0.5">
                      <Glyph name={icon} className="size-[18px]" />
                    </span>
                    <span className="text-ink text-[13px]">
                      <strong className="font-semibold">{title}</strong>{' '}
                      <span className="text-ink-muted">{copy}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={index === 1 ? 'lg:order-1 lg:col-span-6' : 'lg:order-2 lg:col-span-6'}>
              {index === 0 && <SangeetCard />}
              {index === 1 && <HouseholdPassCard />}
              {index === 2 && <PhotoStreamCard />}
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}

function SangeetCard() {
  const rows = [
    ['checkCircle', 'LED Stage Backdrop & Audio Rigs', 'Confirmed', 'leaf'],
    ['schedule', 'Choreography Rehearsal Slots (8 Families)', 'In Progress', 'teal'],
    ['checkCircle', 'Anchor Script & Entry Music Review', 'Locked', 'leaf'],
  ] as const
  return (
    <div className="border-border-strong/60 bg-surface-warm rounded-xl border p-6 shadow-md md:p-8">
      <div className="border-border-strong/30 flex items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-plum-soft text-plum flex size-9 items-center justify-center rounded-lg">
            <Glyph name="nightlife" className="size-5" />
          </span>
          <div>
            <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
              Assigned Organiser Card
            </span>
            <h4 className="display text-plum text-lg font-medium">
              Sangeet Production & Entertainment
            </h4>
            <p className="text-ink-subtle text-[11px]">Lead Organiser: Kabir (Brother)</p>
          </div>
        </div>
        <span className="bg-teal-soft text-teal rounded px-2.5 py-1 text-[10px] font-semibold">
          Ceremony Lead
        </span>
      </div>
      <div className="mt-5 space-y-3">
        {rows.map(([icon, title, chip, tone]) => (
          <div
            key={title}
            className="bg-surface-white flex items-center justify-between rounded-lg p-3.5"
          >
            <div className="flex items-center gap-3">
              <span className="text-teal">
                <Glyph name={icon} className="size-[22px]" />
              </span>
              <p className="text-ink text-[13px]">{title}</p>
            </div>
            <span
              className={
                tone === 'leaf'
                  ? 'bg-leaf-fixed text-on-leaf-fixed rounded px-2 py-1 text-[10px] font-semibold'
                  : 'bg-teal-fixed text-on-teal-fixed rounded px-2 py-1 text-[10px] font-semibold'
              }
            >
              {chip}
            </span>
          </div>
        ))}
      </div>
      <div className="border-border-strong/30 text-ink-muted mt-5 flex items-center justify-between border-t pt-4 text-[13px]">
        <span>
          Budget Allocated to Sangeet <strong className="text-plum font-semibold">₹6,20,000</strong>
        </span>
        <span className="text-teal font-medium">All receipts synced</span>
      </div>
    </div>
  )
}

function HouseholdPassCard() {
  const chips = ['Need Airport Shuttle', 'Ground Floor Room', 'Early Arrival 10 AM']
  return (
    <div className="border-border-strong/60 bg-surface-warm rounded-xl border p-6 shadow-md">
      <div className="border-border-strong/30 flex items-start justify-between border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-teal-soft text-teal flex size-9 items-center justify-center rounded-lg">
            <Glyph name="mailRead" className="size-5" />
          </span>
          <div>
            <h4 className="display text-plum text-lg font-medium">The Kapoor Family</h4>
            <p className="text-ink-subtle text-[11px]">Invited by Priyam’s Parents · 4 Members</p>
          </div>
        </div>
        <span className="bg-leaf-fixed text-on-leaf-fixed rounded-full px-2.5 py-1 text-[10px] font-semibold">
          All 4 Confirmed
        </span>
      </div>
      <div className="bg-surface-white mt-4 flex items-center justify-between rounded-lg px-3.5 py-2.5">
        <span className="text-ink text-[13px] font-medium">Attending All 4 Events</span>
        <span className="text-plum text-[13px] font-semibold">4 Guests</span>
      </div>
      <div className="bg-surface-white mt-3 rounded-lg p-3.5">
        <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
          Stay & Travel Preferences
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <span
              key={chip}
              className="bg-surface-container text-ink rounded-full px-2.5 py-1 text-[11px] font-medium"
            >
              {chip}
            </span>
          ))}
        </div>
      </div>
      <Link href="/sign-up" className="btn-primary mt-4 w-full py-3">
        <Glyph name="editCalendar" className="size-[18px]" />
        Create an RSVP link
      </Link>
    </div>
  )
}

function PhotoStreamCard() {
  const albums = [
    ['sunny', 'Haldi & Phoolon Ki Holi', '62 Photos'],
    ['musicNote', 'Sangeet Highlights', '128 Photos'],
    ['favorite', 'Mandap Moments', '94 Photos'],
  ] as const
  return (
    <div className="border-border-strong/60 bg-surface-warm rounded-xl border p-6 shadow-md md:p-8">
      <div className="border-border-strong/30 flex items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-plum-soft text-plum flex size-9 items-center justify-center rounded-lg">
            <Glyph name="photoCamera" className="size-5" />
          </span>
          <div>
            <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
              Live Wedding Photo Stream
            </span>
            <h4 className="display text-plum text-lg font-medium">Vedic Vivah & Pheras Album</h4>
          </div>
        </div>
        <span className="bg-teal-fixed text-on-teal-fixed rounded px-2.5 py-1 text-[10px] font-semibold">
          184 New Uploads Today · Real-time Stream
        </span>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {albums.map(([icon, title, count]) => (
          <div
            key={title}
            className="bg-teal-soft/60 flex flex-col items-center rounded-lg px-3 py-6 text-center"
          >
            <span className="text-teal">
              <Glyph name={icon} className="size-7" />
            </span>
            <p className="text-plum mt-3 text-xs font-semibold">{title}</p>
            <p className="text-ink-subtle text-[11px]">{count}</p>
          </div>
        ))}
      </div>
      <div className="bg-surface-white mt-4 flex items-center justify-between gap-3 rounded-lg px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-teal">
            <Glyph name="qrCode" className="size-6" />
          </span>
          <p className="text-ink-muted text-[12px]">
            Table QR Standee Ready — High-res printable cards generated for 40 tables
          </p>
        </div>
        <Link href="/sign-up" className="btn-secondary shrink-0 px-3 py-1.5 text-[11px]">
          Create a photo album
        </Link>
      </div>
    </div>
  )
}

function ElderSanman() {
  return (
    <section
      id="family-portal"
      className="bg-surface-warm border-border-strong/40 border-t py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="mb-14 max-w-2xl">
          <span className="text-plum border-plum/20 bg-surface inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-widest uppercase">
            <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
            Layer 05 · Honoring Generations · Elder Sanman
          </span>
          <h2 className="display text-plum mt-2 text-3xl sm:text-4xl">
            Dignified for grandparents. Effortless for you.
          </h2>
          <p className="text-ink-muted mt-4 text-lg leading-relaxed">
            Weddings are about family, not tech support. Lifafa gives elders gentle 1-tap WhatsApp
            invitations in clear regional language—freeing you and your parents from answering the
            same venue questions fifty times.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="bg-surface-white border-border-strong/60 rounded-2xl border p-6 shadow-lg">
              <div className="border-border-strong/30 flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-3">
                  <span className="bg-plum flex size-9 items-center justify-center rounded-full text-xs font-bold text-white">
                    ₹1
                  </span>
                  <div>
                    <p className="text-plum text-base font-semibold">Udaipur Vivah</p>
                    <p className="text-ink-subtle text-[11px]">Elder Family Portal</p>
                  </div>
                </div>
                <span className="bg-teal-soft text-teal rounded px-2.5 py-1 text-[10px] font-semibold">
                  1-Tap Invite
                </span>
              </div>

              <div className="pt-5">
                <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                  Personal Sanman Patra
                </span>
                <h3 className="display text-plum mt-1 text-xl font-medium">
                  आदरणीय दादाजी एवं दादीजी
                </h3>
                <p className="text-ink-subtle text-[12px]">(Dada & Dadi ji)</p>
                <p className="text-ink-muted mt-3 text-[13px] leading-relaxed">
                  You are cordially invited to celebrate the auspicious Haldi ceremony at Courtyard
                  Pavilion, Leela Palace.
                </p>

                <div className="bg-surface-low mt-4 flex items-center justify-between rounded-lg px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="text-teal">
                      <Glyph name="sunny" className="size-5" />
                    </span>
                    <div>
                      <p className="text-plum text-[13px] font-semibold">Haldi Ceremony</p>
                      <p className="text-ink-subtle text-[11px]">Seating arrangement:</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-plum text-[13px] font-semibold">Nov 24 · 11:30 AM</p>
                    <p className="text-ink-subtle text-[11px]">Ground-level elder lounge</p>
                  </div>
                </div>

                <DemoRsvpChoice />

                <div className="bg-surface-low mt-4 flex items-center justify-between rounded-lg px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="text-teal">
                      <Glyph name="supportAgent" className="size-5" />
                    </span>
                    <div>
                      <p className="text-plum text-[13px] font-semibold">Dedicated Assistance</p>
                      <p className="text-ink-subtle text-[11px]">Chauffeur & venue escort: Kabir</p>
                    </div>
                  </div>
                  <span className="text-teal text-[13px] font-semibold">+91 98200 12345</span>
                </div>

                <div className="text-ink-subtle mt-4 flex items-center justify-between text-[11px]">
                  <span>Delivered via WhatsApp</span>
                  <span className="flex items-center gap-1.5">
                    <Glyph name="lockOpen" className="size-3.5" />
                    Large Text · No Login
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            {elderPillars.map(([icon, title, chip, copy]) => (
              <div
                key={title}
                className="bg-surface-white border-border-strong/30 rounded-lg border p-4"
              >
                <div className="mb-1 flex items-center justify-between">
                  <div className="text-teal flex items-center gap-2">
                    <Glyph name={icon} className="size-[18px]" />
                    <h4 className="text-plum text-sm font-semibold">{title}</h4>
                  </div>
                  <span className="bg-teal-soft text-teal rounded px-2 py-0.5 text-[10px] font-semibold">
                    {chip}
                  </span>
                </div>
                <p className="text-ink-muted text-xs">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-16 sm:px-8 md:py-24 lg:px-12">
      <div className="border-plum-soft mx-auto max-w-4xl overflow-hidden rounded-2xl border shadow-lg">
        <div className="bg-plum relative overflow-hidden px-6 pt-8 pb-20 text-center">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
            preserveAspectRatio="none"
            viewBox="0 0 600 64"
            aria-hidden="true"
          >
            <path
              d="M0,0 L300,50 L600,0"
              fill="none"
              stroke="#e6b980"
              strokeDasharray="6,4"
              strokeWidth="1.5"
            />
          </svg>
          <span className="bg-plum-deep relative mx-auto flex size-14 items-center justify-center rounded-xl text-lg font-bold text-white">
            ₹1
          </span>
          <p className="display relative mt-4 text-lg text-[#e4c3a2] italic">
            “हर योगदान, नई शुरुआत के नाम।”
          </p>
          <p className="relative mt-2 text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">
            Give your wedding the grace of a true Lifafa
          </p>
        </div>
        <div className="bg-surface-white px-6 pt-12 pb-12 text-center sm:px-14">
          <h2 className="display text-plum text-3xl leading-tight font-normal sm:text-4xl">
            Every contribution, for a new beginning.
          </h2>
          <p className="text-ink-muted mx-auto mt-5 max-w-2xl leading-relaxed">
            A wedding lifafa traditionally carries blessings and shared duty. Lifafa brings that
            grace to every plan, RSVP, and cherished memory.
          </p>
          <div className="mt-8 flex flex-col flex-wrap items-center justify-center gap-4 sm:flex-row">
            <Link href="/sign-up" className="btn-primary px-8 py-4">
              Open your wedding Lifafa free
              <Glyph name="arrowForward" className="size-[18px]" />
            </Link>
            <a href="#how-it-works" className="btn-secondary px-7 py-4">
              Explore the Anatomy
            </a>
          </div>
          <p className="text-ink-subtle mt-5 text-[13px]">
            Free for your entire wedding party · No credit card required · Up to 500 guests included
          </p>
        </div>
      </div>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="bg-surface-warm border-border-strong/60 border-t pt-16 pb-8">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 pb-14 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Brand href="/" />
            <p className="text-ink-muted max-w-sm leading-relaxed">
              A calm, shared space for couples, parents, and organisers to plan Indian weddings
              together.
            </p>
            <p className="display text-plum text-[22px] italic">
              Designed for weddings planned together.
            </p>
          </div>
          <div className="flex flex-wrap justify-between gap-10 md:col-span-7">
            {footerColumns.map(([heading, links]) => (
              <div key={heading} className="flex min-w-[140px] flex-col gap-2">
                <span className="text-ink-subtle text-xs font-semibold tracking-wider uppercase">
                  {heading}
                </span>
                {links.map((link) => {
                  const destinations: Record<string, string> = {
                    Product: '#how-it-works',
                    'How it works': '#journey',
                    'For families': '#family-portal',
                    Photos: '#photo-demo',
                    'Sign in': '/sign-in',
                    'Start planning free': '/sign-up',
                  }
                  const destination = destinations[link]

                  return destination ? (
                    <Link
                      key={link}
                      href={destination}
                      className="text-ink-muted hover:text-ink text-[13px] transition-colors"
                    >
                      {link}
                    </Link>
                  ) : (
                    <span key={link} className="text-ink-muted text-[13px]">
                      {link}
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="border-border-strong/60 text-ink-muted flex flex-col items-center justify-between gap-3 border-t pt-6 text-[13px] sm:flex-row">
          <p>© 2025 Lifafa Technologies Inc. All rights reserved.</p>
          <p className="display text-ink-subtle text-lg italic">
            Crafted with shagun + ₹1 for auspicious new beginnings.
          </p>
        </div>
      </div>
    </footer>
  )
}
