import { connection } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import Link from 'next/link'

export default async function AdminPage() {
  await connection()
  const db = createServiceClient()

  const { data: students } = await db
    .from('students')
    .select('id, full_name, grade, "group", active, guardians(id, full_name, relationship, photo_url)')
    .eq('active', true)
    .order('full_name')

  const { data: recentLogs } = await db
    .from('access_logs')
    .select('id, person_name, result, scanned_at, student_id')
    .order('scanned_at', { ascending: false })
    .limit(20)

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Panel de Administración</h1>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Inicio</Link>
        </div>

        {/* Students & Guardians */}
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">Alumnos y Tutores</h2>
          <div className="bg-white rounded-xl shadow divide-y">
            {students?.map(student => (
              <div key={student.id} className="p-4">
                <p className="font-semibold text-gray-800">
                  {student.full_name}{' '}
                  <span className="text-sm text-gray-400">{student.grade} {student.group}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {(student.guardians as Array<{ id: string; full_name: string; relationship: string; photo_url: string | null }>)?.map(g => (
                    <div key={g.id} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                      {g.photo_url ? (
                        <img src={g.photo_url} alt={g.full_name} className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs text-gray-500">
                          {g.full_name[0]}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium text-gray-700">{g.full_name}</p>
                        <p className="text-xs text-gray-400">{g.relationship}</p>
                      </div>
                      <div className="flex gap-2 ml-2">
                        <GenerateCardButton guardianId={g.id} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {!students?.length && (
              <p className="p-4 text-gray-400 text-sm">No hay alumnos registrados.</p>
            )}
          </div>
        </section>

        {/* Recent Access Log */}
        <section>
          <h2 className="text-lg font-semibold text-gray-700 mb-3">Últimos Accesos</h2>
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600">
                <tr>
                  <th className="text-left px-4 py-2">Persona</th>
                  <th className="text-left px-4 py-2">Resultado</th>
                  <th className="text-left px-4 py-2">Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentLogs?.map(log => (
                  <tr key={log.id}>
                    <td className="px-4 py-2 text-gray-800">{log.person_name}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        log.result === 'allowed' ? 'bg-green-100 text-green-700' :
                        log.result === 'revoked' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {log.result}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-gray-500">
                      {new Date(log.scanned_at).toLocaleString('es-MX')}
                    </td>
                  </tr>
                ))}
                {!recentLogs?.length && (
                  <tr><td colSpan={3} className="px-4 py-3 text-gray-400">Sin registros aún.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  )
}

// Server component button that links to the printable card page
function GenerateCardButton({ guardianId }: { guardianId: string }) {
  return (
    <Link
      href={`/card/${guardianId}`}
      target="_blank"
      className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      Imprimir tarjetón
    </Link>
  )
}
