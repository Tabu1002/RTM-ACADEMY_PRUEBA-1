import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import { verifyToken } from '@/lib/jwt'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export async function POST(req: NextRequest) {
  const { token } = await req.json()
  if (!token) {
    return NextResponse.json({ result: 'denied', message: 'Token vacío' }, { status: 400 })
  }

  const db = createServiceClient()

  // 1. Verify JWT signature and expiration
  let payload
  try {
    payload = verifyToken(token)
  } catch {
    return NextResponse.json({ result: 'denied', message: 'QR inválido o expirado' }, { status: 200 })
  }

  // 2. Load token from DB
  const { data: tokenRow } = await db
    .from('qr_tokens')
    .select('id, revoked, guardian_id, authorization_id, token_type')
    .eq('id', payload.token_id)
    .single()

  if (!tokenRow) {
    return NextResponse.json({ result: 'denied', message: 'Token no encontrado' }, { status: 200 })
  }
  if (tokenRow.revoked) {
    return NextResponse.json({ result: 'revoked', message: 'Este QR fue revocado' }, { status: 200 })
  }

  // 3. Validate rules based on token type
  if (payload.token_type === 'guardian') {
    const { data: guardian } = await db
      .from('guardians')
      .select('id, full_name, photo_url, active, student_id')
      .eq('id', payload.guardian_id)
      .single()

    if (!guardian?.active) {
      return NextResponse.json({ result: 'denied', message: 'Tutor inactivo' }, { status: 200 })
    }

    const { data: school } = await db
      .from('schools')
      .select('pickup_start, pickup_end')
      .eq('id', await getSchoolId(db, guardian.student_id))
      .single()

    const inSchedule = school ? isInSchedule(school.pickup_start, school.pickup_end) : true

    if (!inSchedule) {
      return NextResponse.json({
        result: 'out_of_schedule',
        message: `Fuera de horario (${school?.pickup_start} – ${school?.pickup_end})`,
        person_name: guardian.full_name,
        photo_url: guardian.photo_url,
      }, { status: 200 })
    }

    await logAccess(db, tokenRow.id, guardian.student_id, guardian.full_name, 'allowed')
    return NextResponse.json({
      result: 'allowed',
      message: '✓ Autorizado',
      person_name: guardian.full_name,
      photo_url: guardian.photo_url,
    })
  }

  // authorization token
  const { data: auth } = await db
    .from('authorizations')
    .select('id, student_id, authorized_name, authorized_photo_url, valid_from, valid_until, days_of_week, active, revoked_at')
    .eq('id', payload.authorization_id)
    .single()

  if (!auth?.active || auth.revoked_at) {
    return NextResponse.json({ result: 'revoked', message: 'Autorización revocada' }, { status: 200 })
  }

  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]
  if (todayStr < auth.valid_from || todayStr > auth.valid_until) {
    return NextResponse.json({
      result: 'denied',
      message: `Fuera del período (${auth.valid_from} – ${auth.valid_until})`,
      person_name: auth.authorized_name,
      photo_url: auth.authorized_photo_url,
    }, { status: 200 })
  }

  if (auth.days_of_week) {
    const allowedDays: string[] = auth.days_of_week
    const todayDay = DAYS[today.getDay()]
    if (!allowedDays.includes(todayDay)) {
      return NextResponse.json({
        result: 'out_of_schedule',
        message: 'Hoy no está autorizado/a',
        person_name: auth.authorized_name,
        photo_url: auth.authorized_photo_url,
      }, { status: 200 })
    }
  }

  const { data: school } = await db
    .from('schools')
    .select('pickup_start, pickup_end')
    .eq('id', await getSchoolId(db, auth.student_id))
    .single()

  const inSchedule = school ? isInSchedule(school.pickup_start, school.pickup_end) : true
  if (!inSchedule) {
    return NextResponse.json({
      result: 'out_of_schedule',
      message: `Fuera de horario (${school?.pickup_start} – ${school?.pickup_end})`,
      person_name: auth.authorized_name,
      photo_url: auth.authorized_photo_url,
    }, { status: 200 })
  }

  await logAccess(db, tokenRow.id, auth.student_id, auth.authorized_name, 'allowed')
  return NextResponse.json({
    result: 'allowed',
    message: '✓ Autorizado',
    person_name: auth.authorized_name,
    photo_url: auth.authorized_photo_url,
  })
}

type DB = ReturnType<typeof createServiceClient>

async function getSchoolId(db: DB, studentId: string) {
  const { data } = await db.from('students').select('school_id').eq('id', studentId).single()
  return data?.school_id
}

function isInSchedule(start: string, end: string): boolean {
  const now = new Date()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  return nowMinutes >= sh * 60 + sm && nowMinutes <= eh * 60 + em
}

async function logAccess(db: DB, tokenId: string, studentId: string, personName: string, result: string) {
  await db.from('access_logs').insert({
    qr_token_id: tokenId,
    student_id: studentId,
    person_name: personName,
    result,
  })
}
