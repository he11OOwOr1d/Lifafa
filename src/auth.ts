import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { consumeRateLimit, verifyPassword } from '@/lib/security'
import clientPromise from '@/lib/mongodb'
import { getUsersCollection } from '@/lib/users'

const MAX_PASSWORD_LENGTH = 128

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 7 },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email address', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        const email =
          typeof credentials.email === 'string' ? credentials.email.trim().toLowerCase() : ''
        const password = typeof credentials.password === 'string' ? credentials.password : ''
        if (!email || !password || password.length > MAX_PASSWORD_LENGTH) return null

        const client = await clientPromise
        const db = client.db(process.env['MONGODB_DB_NAME'] || 'lifafa')
        const users = await getUsersCollection()
        const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
        const allowed = await Promise.all([
          consumeRateLimit(db, 'login-email', email, 10, 15 * 60_000),
          consumeRateLimit(db, 'login-ip', ipAddress, 40, 15 * 60_000),
        ])
        if (allowed.some((isAllowed) => !isAllowed)) {
          console.warn('[Lifafa auth] Sign-in rejected: rate limit')
          return null
        }

        const user = await users.findOne({ emailCanonical: email })
        if (!user?.passwordHash) {
          console.warn('[Lifafa auth] Sign-in rejected: account missing or password unavailable')
          return null
        }
        if (!(await verifyPassword(password, user.passwordHash))) {
          console.warn('[Lifafa auth] Sign-in rejected: password mismatch')
          return null
        }

        return {
          id: user._id.toHexString(),
          email: user.email,
          name: user['name'] ?? null,
        }
      },
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub
      return session
    },
  },
  pages: { signIn: '/sign-in' },
  trustHost: process.env['AUTH_TRUST_HOST'] === 'true' || process.env['VERCEL'] === '1',
})
