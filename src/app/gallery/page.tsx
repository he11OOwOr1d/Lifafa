import { GuestMediaExperience } from '@/components/media/guest-media'
export const metadata = {
  title: 'Your wedding album',
  robots: { index: false, follow: false, noarchive: true },
  referrer: 'no-referrer' as const,
}
export default function GalleryPage() {
  return <GuestMediaExperience kind="view" />
}
