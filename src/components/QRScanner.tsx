import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { AlertCircle, RefreshCw, SwitchCamera } from 'lucide-react'
import { validateQRPayload } from '../lib/qr'
import supabase from '../lib/supabase'
import type { Employee } from '../types'

interface QRScannerProps {
  onSuccess: (employee: Employee) => void
  onCancel?: () => void
}

export default function QRScanner({ onSuccess, onCancel }: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const [status, setStatus] = useState<'scanning' | 'success' | 'error'>('scanning')
  const [errorMsg, setErrorMsg] = useState('')
  const [cameraId, setCameraId] = useState<string>('')
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([])
  const [foundEmployee, setFoundEmployee] = useState<Employee | null>(null)
  const containerId = 'qr-reader'

  useEffect(() => {
    Html5Qrcode.getCameras().then(devices => {
      if (devices.length > 0) {
        setCameras(devices)
        const back = devices.find(d => /back|rear|environment/i.test(d.label))
        setCameraId(back?.id || devices[0].id)
      }
    })
    return () => { scannerRef.current?.stop().catch(() => {}) }
  }, [])

  useEffect(() => {
    if (!cameraId) return
    const scanner = new Html5Qrcode(containerId)
    scannerRef.current = scanner
    scanner.start(
      cameraId,
      { fps: 10, qrbox: { width: 220, height: 220 } },
      async (decodedText) => {
        await scanner.stop()
        await handleScan(decodedText)
      },
      () => {}
    ).catch(() => {
      setErrorMsg('Gagal membuka kamera. Pastikan izin kamera diaktifkan.')
      setStatus('error')
    })
    return () => { scanner.stop().catch(() => {}) }
  }, [cameraId])

  const handleScan = async (raw: string) => {
    try {
      const parsed = JSON.parse(raw)
      const empId = parsed.employee_id
      if (!empId) throw new Error('Format QR tidak valid')
      const { data: emp, error } = await supabase.from('employees').select('*').eq('id', empId).single()
      if (error || !emp) throw new Error('Karyawan tidak ditemukan')
      const check = validateQRPayload(raw, emp.qr_secret)
      if (!check.valid) throw new Error(check.error)
      setFoundEmployee(emp as Employee)
      setStatus('success')
      setTimeout(() => onSuccess(emp as Employee), 1200)
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'QR Code tidak valid')
      setStatus('error')
    }
  }

  const handleRetry = () => {
    setStatus('scanning')
    setErrorMsg('')
    setFoundEmployee(null)
    setCameraId(c => c)
  }

  const switchCamera = () => {
    const idx = cameras.findIndex(c => c.id === cameraId)
    const next = cameras[(idx + 1) % cameras.length]
    if (next) setCameraId(next.id)
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-full max-w-xs">
        {status === 'scanning' && (
          <>
            <div id={containerId} className="w-full rounded-xl overflow-hidden" />
            {cameras.length > 1 && (
              <button onClick={switchCamera}
                className="absolute top-3 right-3 bg-black/40 text-white p-1.5 rounded-full hover:bg-black/60">
                <SwitchCamera className="w-4 h-4" />
              </button>
            )}
          </>
        )}
        {status === 'success' && foundEmployee && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center fade-in">
            <div className="w-14 h-14 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xl font-bold mx-auto mb-3">
              {foundEmployee.name.charAt(0)}
            </div>
            <div className="font-semibold text-gray-900">{foundEmployee.name}</div>
            <div className="text-sm text-gray-500">{foundEmployee.position} · {foundEmployee.department}</div>
            <div className="mt-3 text-green-600 font-medium text-sm">✓ QR Code Valid</div>
          </div>
        )}
        {status === 'error' && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-2" />
            <p className="text-red-700 text-sm font-medium">{errorMsg}</p>
            <button onClick={handleRetry} className="btn btn-danger btn-sm mt-3">
              <RefreshCw className="w-3.5 h-3.5" /> Coba Lagi
            </button>
          </div>
        )}
      </div>
      {onCancel && (
        <button onClick={onCancel} className="btn btn-ghost btn-sm">Batal</button>
      )}
    </div>
  )
}
