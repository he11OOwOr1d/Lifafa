import type { Metadata } from 'next'
import { GuestExperience } from '@/components/invitations/guest-experience'
export const metadata: Metadata = {
  title: 'Your invitation',
  robots: { index: false, follow: false, noarchive: true },
  referrer: 'no-referrer',
}
export default function InvitationGuestPage() {
  return <GuestExperience />
}
