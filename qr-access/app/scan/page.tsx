'use client'

import { useEffect, useRef, useState } from 'react'

type ScanResult = {
  result: 'allowed' | 'denied' | 'revoked' | 'out_of_schedule' | 'expired'
  message: string
  person_name?: string
  photo_url?: string
}

const BG_COLOR: Record<string, string> = {
  allowed: 'bg-green-500',
  denied: 'bg-red-500',
  revoked: 'bg-red-700',
  out_of_schedule: 'bg-yellow-500',
  expired: 'bg-gray-500',
}

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const [scanning, setScanning] = useState(false)
  const scanningRef = useRef(false)

  useEffect(() => {
    startCamera()
    return () => stopCamera()
  }, [])

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
    } catch {
      alert('No se pudo acceder a la cámara. Verifica los permisos.')
    }
  }

  function stopCamera() {
    const stream = videoRef.current?.srcObject as MediaStream
    stream?.getTracks().forEach(t => t.stop())
  }

  // Use BarcodeDetector API if available, otherwise show manual input
  useEffect(() => {
    if (!('BarcodeDetector' in window)) return
    const detector = new (window as unknown as { BarcodeDetector: new (opts: object) => { detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector({
      formats: ['qr_code'],
    })

    async function scan() {
      if (!videoRef.current || scanningRef.current) return
      try {
        const codes = await detector.detect(videoRef.current)
        if (codes.length > 0) {
          await handleToken(codes[0].rawValue)
        }
      } catch { /* ignore */ }
    }

    const interval = setInterval(scan, 500)
    return () => clearInterval(interval)
  }, [])

  async function handleToken(token: string) {
    if (scanningRef.current) return
    scanningRef.current = true
    setScanning(true)

    try {
      const res = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const data: ScanResult = await res.json()
      setScanResult(data)
      // Auto-clear after 5 seconds
      setTimeout(() => {
        setScanResult(null)
        scanningRef.current = false
        setScanning(false)
      }, 5000)
    } catch {
      setScanResult({ result: 'denied', message: 'Error de conexión' })
      setTimeout(() => {
        setScanResult(null)
        scanningRef.current = false
        setScanning(false)
      }, 3000)
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-2xl font-bold mb-4">Escáner de Acceso</h1>

      {/* Camera view */}
      <div className="relative w-full max-w-sm aspect-square rounded-xl overflow-hidden border-4 border-white/20">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="hidden" />
        {/* Crosshair overlay */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-48 h-48 border-4 border-white rounded-xl opacity-60" />
        </div>
      </div>

      {/* Manual input fallback */}
      {!('BarcodeDetector' in (typeof window !== 'undefined' ? window : {})) && (
        <form
          className="mt-4 flex gap-2 w-full max-w-sm"
          onSubmit={e => {
            e.preventDefault()
            const input = (e.target as HTMLFormElement).token as HTMLInputElement
            handleToken(input.value)
            input.value = ''
          }}
        >
          <input
            name="token"
            placeholder="Pegar token QR manualmente"
            className="flex-1 px-3 py-2 rounded bg-white/10 border border-white/20 text-sm"
          />
          <button type="submit" className="px-4 py-2 bg-blue-600 rounded font-semibold text-sm">
            Validar
          </button>
        </form>
      )}

      <p className="mt-3 text-white/50 text-sm">
        {scanning ? 'Validando...' : 'Apunta la cámara al código QR'}
      </p>

      {/* Result overlay */}
      {scanResult && (
        <div
          className={`fixed inset-0 flex flex-col items-center justify-center p-8 ${BG_COLOR[scanResult.result] ?? 'bg-gray-700'}`}
        >
          {scanResult.photo_url && (
            <img
              src={scanResult.photo_url}
              alt={scanResult.person_name}
              className="w-40 h-40 rounded-full object-cover border-4 border-white mb-6 shadow-xl"
            />
          )}
          <p className="text-4xl font-bold text-white text-center mb-3">
            {scanResult.person_name ?? ''}
          </p>
          <p className="text-xl text-white/90 text-center">{scanResult.message}</p>
          <p className="mt-8 text-white/60 text-sm">Se cierra automáticamente en 5 segundos</p>
        </div>
      )}
    </div>
  )
}
