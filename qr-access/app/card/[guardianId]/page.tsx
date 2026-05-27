import { connection } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import { notFound } from 'next/navigation'

type Props = { params: Promise<{ guardianId: string }> }

export default async function PrintableCard({ params }: Props) {
  await connection()
  const { guardianId } = await params
  const db = createServiceClient()

  const { data: guardian } = await db
    .from('guardians')
    .select('id, full_name, relationship, photo_url, student_id')
    .eq('id', guardianId)
    .single()

  if (!guardian) notFound()

  const { data: student } = await db
    .from('students')
    .select('full_name, grade, "group", school_id')
    .eq('id', guardian.student_id)
    .single()

  const { data: school } = await db
    .from('schools')
    .select('name, pickup_start, pickup_end')
    .eq('id', student?.school_id)
    .single()

  // Fetch QR for this guardian
  const { data: tokenRow } = await db
    .from('qr_tokens')
    .select('token_hash')
    .eq('guardian_id', guardianId)
    .eq('revoked', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  let qrDataURL = ''
  if (tokenRow) {
    const { generateQRDataURL } = await import('@/lib/qr')
    qrDataURL = await generateQRDataURL(tokenRow.token_hash)
  }

  return (
    <html>
      <head>
        <title>Tarjetón — {guardian.full_name}</title>
        <style>{`
          @page { size: 85.6mm 53.98mm; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; background: white; }
          .card {
            width: 85.6mm; height: 53.98mm;
            display: flex; align-items: center;
            padding: 4mm; gap: 4mm;
            border: 1px solid #ccc;
          }
          .photo {
            width: 25mm; height: 25mm; border-radius: 50%;
            object-fit: cover; border: 2px solid #333; flex-shrink: 0;
          }
          .photo-placeholder {
            width: 25mm; height: 25mm; border-radius: 50%;
            background: #eee; display: flex; align-items: center;
            justify-content: center; font-size: 8px; color: #999; flex-shrink: 0;
          }
          .info { flex: 1; overflow: hidden; }
          .school { font-size: 6pt; color: #666; margin-bottom: 1mm; }
          .guardian-name { font-size: 9pt; font-weight: bold; margin-bottom: 1mm; }
          .relationship { font-size: 7pt; color: #444; margin-bottom: 2mm; }
          .label { font-size: 6pt; color: #888; }
          .student-name { font-size: 8pt; font-weight: bold; }
          .grade { font-size: 7pt; color: #444; }
          .qr { width: 22mm; height: 22mm; flex-shrink: 0; }
          .schedule { font-size: 6pt; color: #666; margin-top: 1mm; }
        `}</style>
      </head>
      <body>
        <div className="card">
          {guardian.photo_url ? (
            <img src={guardian.photo_url} alt={guardian.full_name} className="photo" />
          ) : (
            <div className="photo-placeholder">Sin foto</div>
          )}

          <div className="info">
            <div className="school">{school?.name}</div>
            <div className="guardian-name">{guardian.full_name}</div>
            <div className="relationship">{guardian.relationship}</div>
            <div className="label">Autorizado para recoger a:</div>
            <div className="student-name">{student?.full_name}</div>
            <div className="grade">{student?.grade} {student?.group}</div>
            {school && (
              <div className="schedule">
                Horario: {school.pickup_start} – {school.pickup_end}
              </div>
            )}
          </div>

          {qrDataURL && (
            <img src={qrDataURL} alt="QR" className="qr" />
          )}
        </div>

        <script dangerouslySetInnerHTML={{ __html: 'window.print()' }} />
      </body>
    </html>
  )
}
