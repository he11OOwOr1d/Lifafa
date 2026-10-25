import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { familyWorkspace, mutateFamily } from '@/lib/families/service'
import { familyBody, familyError } from '@/lib/families/http'
import { filterFamilies, emptyFamilyFilters, FamilyError } from '@/lib/family-validation'
export const runtime = 'nodejs'
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const data = await familyWorkspace(session.user.id),
      p = new URL(request.url).searchParams,
      rows = filterFamilies(data.families, {
        ...emptyFamilyFilters,
        search: p.get('search') || '',
        state: p.has('state') ? p.get('state') || '' : 'ACTIVE',
        eventId: p.get('eventId') || '',
        tag: p.get('tag') || '',
        unassigned: p.get('unassigned') === 'true',
      }),
      cursor = p.get('cursor'),
      start = cursor ? rows.findIndex((f) => f.id === cursor) + 1 : 0
    if (cursor && !start) throw new FamilyError('Invalid cursor.')
    const families = rows.slice(start, start + 50)
    return NextResponse.json({
      families,
      nextCursor: start + families.length < rows.length ? families.at(-1)?.id : null,
    })
  } catch (error) {
    return familyError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      await mutateFamily(
        session.user.id,
        await familyBody(request),
        undefined,
        'save',
        null,
        request.headers.get('Idempotency-Key'),
      ),
      { status: 201 },
    )
  } catch (error) {
    return familyError(error)
  }
}
