import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { mutateFamily } from '@/lib/families/service'
import { familyBody, familyError } from '@/lib/families/http'
export const runtime = 'nodejs'
export async function POST(request: Request, context: { params: Promise<{ familyId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { familyId } = await context.params
    return NextResponse.json(
      await mutateFamily(
        session.user.id,
        await familyBody(request),
        familyId,
        'state',
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
    )
  } catch (error) {
    return familyError(error)
  }
}
