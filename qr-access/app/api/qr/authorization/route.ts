import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import { signAuthorizationToken } from '@/lib/jwt'
import { generateQRDataURL } from '@/lib/qr'

export async function POST(req: NextRequest) {
  const { authorization_id } = await req.json()
  if (!authorization_id) {
    return NextResponse.json({ error: 'authorization_id requerido' }, { status: 400 })
  }

  const db = createServiceClient()

  const { data: auth, error } = await db
    .from('authorizations')
    .select('id, student_id, authorized_name, valid_until, active')
    .eq('id', authorization_id)
    .single()

  if (error || !auth) {
    return NextResponse.json({ error: 'Autorización no encontrada' }, { status: 404 })
  }
  if (!auth.active) {
    return NextResponse.json({ error: 'Autorización inactiva o revocada' }, { status: 400 })
  }

  const expiresAt = new Date(auth.valid_until)
  expiresAt.setHours(23, 59, 59, 999)

  // Revoke any existing active token for this authorization
  await db
    .from('qr_tokens')
    .update({ revoked: true, revoked_at: new Date().toISOString() })
    .eq('authorization_id', authorization_id)
    .eq('revoked', false)

  const { data: tokenRow } = await db
    .from('qr_tokens')
    .insert({
      token_type: 'authorization',
      authorization_id,
      token_hash: 'placeholder',
      expires_at: expiresAt.toISOString(),
    })
    .select('id')
    .single()

  if (!tokenRow) {
    return NextResponse.json({ error: 'Error al crear token' }, { status: 500 })
  }

  const jwtToken = signAuthorizationToken(
    {
      token_id: tokenRow.id,
      authorization_id,
      student_id: auth.student_id,
    },
    expiresAt,
  )

  await db.from('qr_tokens').update({ token_hash: jwtToken }).eq('id', tokenRow.id)

  const qrDataURL = await generateQRDataURL(jwtToken)

  return NextResponse.json({ qr: qrDataURL, token_id: tokenRow.id })
}
