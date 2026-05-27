import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-8 gap-6">
      <h1 className="text-3xl font-bold text-gray-800">Control de Accesos Escolar</h1>
      <p className="text-gray-500 text-center max-w-md">
        Sistema de identificación por QR para el control de salida de alumnos.
      </p>
      <div className="flex flex-col sm:flex-row gap-4">
        <Link
          href="/scan"
          className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold text-center hover:bg-blue-700"
        >
          Escáner (Portero)
        </Link>
        <Link
          href="/admin"
          className="px-6 py-3 bg-gray-800 text-white rounded-lg font-semibold text-center hover:bg-gray-900"
        >
          Panel Admin
        </Link>
      </div>
    </main>
  )
}
