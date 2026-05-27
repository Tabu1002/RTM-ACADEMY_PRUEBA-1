import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import { signGuardianToken } from '@/lib/jwt'
import { generateQRDataURL } from '@/lib/qr'

export async function POST(req: NextRequest) {
  const { guardian_id } = await req.json()
  if (!guardian_id) {
    return NextResponse.json({ error: 'guardian_id requerido' }, { status: 400 })
  }

  const db = createServiceClient()

  // Verify guardian exists and is active
  const { data: guardian, error } = await db
    .from('guardians')
    .select('id, full_name, student_id, active')
    .eq('id', guardian_id)
    .single()

  if (error || !guardian) {
    return NextResponse.json({ error: 'Tutor no encontrado' }, { status: 404 })
  }
  if (!guardian.active) {
    return NextResponse.json({ error: 'Tutor inactivo' }, { status: 400 })
  }

  // Revoke any existing active token for this guardian
  await db
    .from('qr_tokens')
    .update({ revoked: true, revoked_at: new Date().toISOString() })
    .eq('guardian_id', guardian_id)
    .eq('revoked', false)

  // Generate new token
  const { data: tokenRow } = await db
    .from('qr_tokens')
    .insert({
      token_type: 'guardian',
      guardian_id,
      token_hash: 'placeholder',
    })
    .select('id')
    .single()

  if (!tokenRow) {
    return NextResponse.json({ error: 'Error al crear token' }, { status: 500 })
  }

  const jwtToken = signGuardianToken({
    token_id: tokenRow.id,
    guardian_id,
    student_id: guardian.student_id,
  })

  // Store actual JWT hash
  await db.from('qr_tokens').update({ token_hash: jwtToken }).eq('id', tokenRow.id)

  const qrDataURL = await generateQRDataURL(jwtToken)

  return NextResponse.json({ qr: qrDataURL, token_id: tokenRow.id })
}
