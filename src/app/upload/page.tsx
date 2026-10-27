import { GuestMediaExperience } from '@/components/media/guest-media'
export const metadata = {
  title: 'Share your wedding photos',
  robots: { index: false, follow: false, noarchive: true },
  referrer: 'no-referrer' as const,
}
export default function UploadPage() {
  return <GuestMediaExperience kind="upload" />
}
