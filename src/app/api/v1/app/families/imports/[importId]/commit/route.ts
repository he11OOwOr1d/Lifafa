import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { commitFamilyImport } from '@/lib/families/service'
import { familyBody, familyError } from '@/lib/families/http'
export async function POST(request: Request, context: { params: Promise<{ importId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { importId } = await context.params
    return NextResponse.json(
      await commitFamilyImport(session.user.id, importId, await familyBody(request, 64000)),
    )
  } catch (error) {
    return familyError(error)
  }
}
