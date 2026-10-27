'use client'
/* eslint-disable @next/next/no-img-element -- Bounded, server-sanitized inline cover images have no public asset URL. */
import { BuffetDisclosure } from '@/components/buffet/menu-display'
import { eventDateLabel } from '@/lib/event-validation'
import type { GuestInvitation } from '@/lib/invitation-validation'
export function GuestCard({
  invitation,
  preview = false,
  showRsvp = false,
}: {
  invitation: GuestInvitation
  preview?: boolean
  showRsvp?: boolean
}) {
  const CoupleHeading = preview ? 'h2' : 'h1'
  const ink = invitation.theme === 'TEAL' ? '#205c56' : '#4a2835',
    paper =
      invitation.theme === 'IVORY' ? '#fffaf0' : invitation.theme === 'TEAL' ? '#f3f9f7' : '#fcf8fa'
  return (
    <article
      className="overflow-hidden rounded-2xl border border-[#e5dfd5] shadow-sm"
      style={{ backgroundColor: paper, color: ink }}
    >
      {preview && (
        <p className="bg-plum px-4 py-2 text-center text-[10px] font-semibold tracking-widest text-white uppercase">
          Preview — not a guest link
        </p>
      )}
      {invitation.cover && (
        <img
          src={invitation.cover}
          alt="Wedding invitation cover"
          className="max-h-80 w-full object-cover"
        />
      )}
      <div className="p-6 sm:p-10">
        <header className="text-center">
          <p className="text-xs tracking-[.2em] uppercase">{invitation.heading}</p>
          <CoupleHeading className="display mt-7 text-4xl break-words sm:text-5xl">
            {invitation.brideName} <span className="italic">&amp;</span> {invitation.groomName}
          </CoupleHeading>
          <p className="mt-4 text-xs tracking-widest uppercase">
            {invitation.city} · {eventDateLabel(invitation.date)}
          </p>
          {invitation.familyName ? (
            <h2 className="display mt-7 text-2xl break-words">Dear {invitation.familyName}</h2>
          ) : (
            <p className="mt-7 text-xs">
              {preview ? 'General content preview' : 'Together with our loved ones'}
            </p>
          )}
          <p className="mx-auto mt-6 max-w-lg text-sm leading-7 break-words whitespace-pre-wrap">
            {invitation.message}
          </p>
          {showRsvp && !preview && (
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('family-rsvp')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="btn-primary mt-6"
            >
              Family RSVP ↓
            </button>
          )}
          {showRsvp && !preview && (
            <button
              type="button"
              className="btn-secondary mt-3 ml-2"
              onClick={() =>
                document
                  .getElementById('wedding-gallery')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              Photos & memories ↓
            </button>
          )}
        </header>
        <section className="mt-10" aria-label="Your celebrations">
          <h2 className="display mb-5 text-center text-2xl">Your celebrations</h2>
          {!invitation.events.length ? (
            <p className="rounded-lg bg-white p-5 text-center text-sm">
              This family has no published events assigned.
            </p>
          ) : (
            <div className="space-y-4">
              {invitation.events.map((event, index) => (
                <section
                  key={`${event.name}-${index}`}
                  className="rounded-xl border border-[#e5dfd5] bg-white p-5"
                >
                  <h3 className="display text-2xl break-words">{event.name}</h3>
                  <p className="mt-3 text-xs leading-6">
                    {eventDateLabel(event.date)} ·{' '}
                    {event.startTimeTbc ? 'Time to be confirmed' : event.startTime}
                    {event.endDate ? ` → ${eventDateLabel(event.endDate)} ${event.endTime}` : ''}
                  </p>
                  <p className="mt-1 text-[10px]">{invitation.timeZone}</p>
                  {event.description && (
                    <p className="mt-4 text-sm leading-relaxed break-words whitespace-pre-wrap">
                      {event.description}
                    </p>
                  )}
                  <p className="mt-4 text-sm font-semibold break-words">
                    {event.venue.name || 'Venue to be decided'}
                  </p>
                  {event.venue.address && (
                    <p className="mt-2 text-xs leading-relaxed break-words">
                      {event.venue.address}
                    </p>
                  )}
                  {event.venue.landmark && (
                    <p className="mt-2 text-xs break-words">Landmark: {event.venue.landmark}</p>
                  )}
                  {/^https?:\/\//i.test(event.venue.mapUrl) && (
                    <a
                      href={event.venue.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold underline"
                    >
                      Open map ↗
                    </a>
                  )}
                  {event.buffet && <BuffetDisclosure menu={event.buffet} />}
                  {event.dressCode && (
                    <p className="mt-4 text-xs break-words">Dress code: {event.dressCode}</p>
                  )}
                </section>
              ))}
            </div>
          )}
        </section>
        {invitation.contactName && invitation.contactPhone && (
          <section className="mt-9 text-center">
            <h2 className="display text-xl">Host assistance</h2>
            <p className="mt-3 text-sm">{invitation.contactName}</p>
            <a
              className="mt-2 inline-flex min-h-11 items-center text-sm underline"
              href={`tel:${invitation.contactPhone}`}
            >
              Call {invitation.contactPhone}
            </a>
          </section>
        )}
        <footer className="mt-10 text-center text-[10px] tracking-widest uppercase">
          Wrapped with care · Lifafa
        </footer>
      </div>
    </article>
  )
}
