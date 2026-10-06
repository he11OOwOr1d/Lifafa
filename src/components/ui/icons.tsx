type IconProps = { className?: string }

export function MailIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="m3 7 9 6 9-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function HelpIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.3" strokeLinecap="round" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function ArrowBackIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M20 12H5m0 0 6-6m-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ArrowForwardIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M4 12h15m0 0-6-6m6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function InboxIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="m3 8 9 6 9-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ShieldCheckIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2 4.5 5v6.2c0 4.6 3.1 8.6 7.5 10.3 4.4-1.7 7.5-5.7 7.5-10.3V5L12 2Zm-1 13-3-3 1.4-1.4L11 12.2l4.1-4.1L16.5 9.5 11 15Z" />
    </svg>
  )
}

export function VerifiedIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M12 3l2.2 1.6 2.7-.2 1 2.5 2.4 1.3-.6 2.6.6 2.6-2.4 1.3-1 2.5-2.7-.2L12 21l-2.2-1.6-2.7.2-1-2.5L3.7 15.8l.6-2.6-.6-2.6 2.4-1.3 1-2.5 2.7.2L12 3Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PinIcon({ className = 'size-3.5' }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )
}

const glyphs: Record<string, React.ReactNode> = {
  groups: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <path d="M16 5.4a3 3 0 0 1 0 5.9M17.5 14.9c2 .7 3.5 2.4 3.5 4.6" />
    </>
  ),
  mailRead: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="m3 7 9 6 9-6" />
      <path d="m15 17.5 1.8 1.8 3.2-3.6" />
    </>
  ),
  photoCamera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.4" />
    </>
  ),
  forum: (
    <path d="M4 5.5h11a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z" />
  ),
  table: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <path d="M3 9.5h18M9 9.5v10M3 14.5h18" />
    </>
  ),
  cloudOff: (
    <>
      <path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 8.2 8.2" />
      <path d="m3 3 18 18" />
    </>
  ),
  editNote: (
    <>
      <path d="M4 6h10M4 10.5h7M4 15h5" />
      <path d="m15 18 4-4 1.5 1.5-4 4H15V18Z" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3.5v3M16 3.5v3" />
    </>
  ),
  assignment: (
    <>
      <rect x="5" y="4.5" width="14" height="16" rx="2" />
      <path d="M9 4.5V3h6v1.5M9 10h6M9 14h4" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M16 14.5h1.5" />
    </>
  ),
  badge: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M9.5 17h5" />
    </>
  ),
  schedule: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  sunny: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </>
  ),
  nightlife: (
    <>
      <path d="M12 3v9.5M9 6h6" />
      <path d="M12 12.5c-2 0-2.5 3-2.5 4.5h5c0-1.5-.5-4.5-2.5-4.5ZM8 20h8" />
    </>
  ),
  celebration: (
    <>
      <path d="M4 20l4.5-11 6.5 6.5L4 20Z" />
      <path d="M14.5 5.5 16 4M18 9l1.5-1.5" />
    </>
  ),
  syncAlt: <path d="M4 8h13l-3-3M20 16H7l3 3" />,
  shield: <path d="M12 3l7 2.5v6c0 4.3-3 7.9-7 9.5-4-1.6-7-5.2-7-9.5v-6L12 3Z" />,
  keyOff: (
    <>
      <circle cx="8" cy="12" r="3.2" />
      <path d="M11 12h9m-3 0v3m-3-3v2" />
      <path d="m3.5 3.5 17 17" />
    </>
  ),
  elderly: (
    <>
      <circle cx="13" cy="5" r="2" />
      <path d="M13 8v6l-3 7M13 12l3 3v6M10 10 7 12" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  lockOpen: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.9-.6" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1-1" />
    </>
  ),
  flight: <path d="M4 13.5 20 5l-4.5 6.5L20 19l-5-2-3 3-1-4-7-2.5Z" />,
  chat: <path d="M4 5.5h16v10H9l-5 3.5v-13.5Z" />,
  qrCode: (
    <>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
      <path d="M14 14h3v3h-3zM20.5 14v2M14 20.5h6.5" />
    </>
  ),
  cloudUpload: (
    <>
      <path d="M7 17.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 10.2 3.8 3.8 0 0 0 7 17.5Z" />
      <path d="M12 20v-5.5m0 0-2 2m2-2 2 2" />
    </>
  ),
  autoAwesome: (
    <>
      <path d="M12 3.5 13.6 8 18 9.6 13.6 11.2 12 15.7 10.4 11.2 6 9.6 10.4 8 12 3.5Z" />
      <path d="m18.5 16.5.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" />
    </>
  ),
  phoneDisabled: (
    <>
      <path d="M6 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.7 1.5C11 18 6 13 4.5 5.2A1.5 1.5 0 0 1 6 3.5Z" />
      <path d="m4 4 16 16" />
    </>
  ),
  family: (
    <>
      <circle cx="8" cy="7" r="2.2" />
      <circle cx="16.5" cy="7.5" r="1.8" />
      <path d="M4 19c0-2.8 1.8-4.8 4-4.8s4 2 4 4.8M13.5 19c0-2.2 1.4-3.8 3-3.8s3 1.6 3 3.8" />
    </>
  ),
  taskAlt: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12 2.3 2.3 4.7-5" />
    </>
  ),
  supportAgent: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
      <path d="M5 6.5A7 7 0 0 1 19 6.5" />
    </>
  ),
  touchApp: (
    <>
      <path d="M9.5 12V6a1.8 1.8 0 0 1 3.6 0v5" />
      <path d="M13 11.5V10a1.7 1.7 0 0 1 3.4 0v2.2M16.4 12.5a1.7 1.7 0 0 1 3.2.7v3.3c0 3-2.3 5-5.4 5h-2.3c-2 0-3.4-1.1-4.3-2.8l-2-3.7a1.7 1.7 0 0 1 2.9-1.7l1.1 1.7" />
    </>
  ),
  notifications: (
    <>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10Z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </>
  ),
  shieldPerson: (
    <>
      <path d="M12 3l7 2.5v6c0 4.3-3 7.9-7 9.5-4-1.6-7-5.2-7-9.5v-6L12 3Z" />
      <circle cx="12" cy="11" r="1.8" />
      <path d="M9 15.5c.6-1.2 1.7-1.9 3-1.9s2.4.7 3 1.9" />
    </>
  ),
  verified: (
    <>
      <path d="m9 12 2 2 4-4" />
      <circle cx="12" cy="12" r="8.5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12 2.3 2.3 4.7-5" />
    </>
  ),
  checkBox: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="m8 12 2.6 2.6L16 9" />
    </>
  ),
  checkBoxOutline: <rect x="3.5" y="3.5" width="17" height="17" rx="3" />,
  favorite: <path d="M12 20s-7-4.3-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.7 12 20 12 20Z" />,
  favoriteBorder: (
    <path d="M12 19.2s-6.3-3.9-6.3-8.4A3.6 3.6 0 0 1 12 8.4a3.6 3.6 0 0 1 6.3 2.4c0 4.5-6.3 8.4-6.3 8.4Z" />
  ),
  musicNote: (
    <>
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </>
  ),
  editCalendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3.5v3M16 3.5v3" />
      <path d="m10.5 16 3.5-3.5 1.5 1.5-3.5 3.5h-1.5V16Z" />
    </>
  ),
  downloads: (
    <>
      <path d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5" />
      <path d="M5 18h14" />
    </>
  ),
}

export function Glyph({ name, className = 'size-5' }: { name: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {glyphs[name] ?? glyphs['checkCircle']}
    </svg>
  )
}
