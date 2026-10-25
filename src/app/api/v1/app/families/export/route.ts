import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { familyWorkspace } from '@/lib/families/service'
import { familyError } from '@/lib/families/http'
import { FamilyError, filterFamilies, emptyFamilyFilters } from '@/lib/family-validation'
import { familiesCsv } from '@/lib/families/csv'
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const data = await familyWorkspace(session.user.id)
    if (data.role !== 'ADMIN') throw new FamilyError('Only Admins can export family contacts.', 403)
    const p = new URL(request.url).searchParams,
      filters =
        p.get('scope') === 'filtered'
          ? {
              ...emptyFamilyFilters,
              search: p.get('search') || '',
              state: p.get('state') || '',
              eventId: p.get('eventId') || '',
              tag: p.get('tag') || '',
              unassigned: p.get('unassigned') === 'true',
            }
          : emptyFamilyFilters
    return new Response(familiesCsv(filterFamilies(data.families, filters), data.events), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="lifafa-families.csv"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    return familyError(error)
  }
}
