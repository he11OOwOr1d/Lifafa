import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { familyWorkspace, mutateFamily } from '@/lib/families/service'
import { familyBody, familyError } from '@/lib/families/http'
import { FamilyError } from '@/lib/family-validation'
export const runtime = 'nodejs'
type Context = { params: Promise<{ familyId: string }> }
export async function GET(_request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { familyId } = await context.params,
      data = await familyWorkspace(session.user.id),
      family = data.families.find((f) => f.id === familyId)
    if (!family) throw new FamilyError('Family not found.', 404)
    return NextResponse.json({ family })
  } catch (error) {
    return familyError(error)
  }
}
export async function PATCH(request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { familyId } = await context.params
    return NextResponse.json(
      await mutateFamily(
        session.user.id,
        await familyBody(request),
        familyId,
        'save',
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
    )
  } catch (error) {
    return familyError(error)
  }
}
