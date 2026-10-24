import type { Metadata } from 'next'
import { AuthExperience } from '@/components/auth/auth-experience'

export const metadata: Metadata = { title: 'Create your account' }

export default function SignUpPage() {
  return <AuthExperience mode="signup" />
}
