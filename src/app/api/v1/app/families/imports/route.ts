import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { createFamilyImport } from '@/lib/families/service'
import { familyBody, familyError } from '@/lib/families/http'
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const b = (await familyBody(request, 2200000)) as Record<string, unknown>
    return NextResponse.json(await createFamilyImport(session.user.id, b?.['csv']))
  } catch (error) {
    return familyError(error)
  }
}
