import { useRef, useState, useCallback, useEffect } from 'react'
import { Camera as CameraIcon, RefreshCw, Check, X, Loader2, AlertCircle } from 'lucide-react'
import supabase from '../lib/supabase'

interface CameraProps {
  onCapture: (photoUrl: string) => void
  onCancel?: () => void
  bucketName?: string
}

export default function Camera({ onCapture, onCancel, bucketName = 'attendance-photos' }: CameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [phase, setPhase] = useState<'starting' | 'preview' | 'captured' | 'uploading' | 'error'>('starting')
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')

  const startCamera = useCallback(async () => {
    setPhase('starting')
    setErrorMsg('')
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 640 } }
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setPhase('preview')
    } catch (err: unknown) {
      const e = err as { name?: string }
      const msgs: Record<string, string> = {
        NotAllowedError: 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser.',
        NotFoundError: 'Kamera tidak ditemukan di perangkat ini.',
        NotReadableError: 'Kamera sedang digunakan aplikasi lain.',
        OverconstrainedError: 'Kamera tidak mendukung resolusi yang diminta.',
      }
      setErrorMsg(msgs[e.name || ''] || 'Gagal mengakses kamera. Pastikan browser mendukung HTTPS.')
      setPhase('error')
    }
  }, [facingMode])

  useEffect(() => {
    startCamera()
    return () => { streamRef.current?.getTracks().forEach(t => t.stop()) }
  }, [startCamera])

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')!
    if (facingMode === 'user') {
      ctx.scale(-1, 1)
      ctx.drawImage(video, -canvas.width, 0)
    } else {
      ctx.drawImage(video, 0, 0)
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    setCapturedDataUrl(dataUrl)
    setPhase('captured')
    streamRef.current?.getTracks().forEach(t => t.stop())
  }

  const handleRetake = () => {
    setCapturedDataUrl(null)
    startCamera()
  }

  const handleUse = async () => {
    if (!capturedDataUrl) return
    setPhase('uploading')
    try {
      const blob = await (await fetch(capturedDataUrl)).blob()
      const filename = `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`
      const { data, error } = await supabase.storage.from(bucketName).upload(filename, blob, {
        contentType: 'image/jpeg', upsert: false
      })
      if (error) throw error
      const { data: urlData } = supabase.storage.from(bucketName).getPublicUrl(data.path)
      onCapture(urlData.publicUrl)
    } catch {
      setErrorMsg('Gagal mengupload foto. Periksa koneksi internet.')
      setPhase('captured')
    }
  }

  const toggleCamera = () => {
    setFacingMode(f => f === 'user' ? 'environment' : 'user')
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Camera/Preview box */}
      <div className="relative w-full max-w-xs aspect-square bg-gray-900 rounded-2xl overflow-hidden">
        {/* Live video */}
        <video
          ref={videoRef}
          className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''} ${phase !== 'preview' ? 'hidden' : ''}`}
          playsInline muted
        />
        {/* Captured photo */}
        {capturedDataUrl && (phase === 'captured' || phase === 'uploading') && (
          <img src={capturedDataUrl} className="w-full h-full object-cover" alt="Foto" />
        )}
        {/* Face guide overlay */}
        {phase === 'preview' && (
          <>
            <div className="absolute inset-0 pointer-events-none">
              {/* Corner guides */}
              {[['top-3 left-3','border-t-2 border-l-2'],['top-3 right-3','border-t-2 border-r-2'],
                ['bottom-3 left-3','border-b-2 border-l-2'],['bottom-3 right-3','border-b-2 border-r-2']
              ].map(([pos, border], i) => (
                <div key={i} className={`absolute w-6 h-6 border-blue-400 rounded-sm ${pos} ${border}`} />
              ))}
            </div>
            {/* Scan line */}
            <div className="absolute left-4 right-4 h-0.5 bg-blue-400/60 scan-line" />
            <div className="absolute bottom-3 left-0 right-0 text-center text-white/60 text-xs">
              Posisikan wajah di tengah
            </div>
          </>
        )}
        {/* Loading state */}
        {phase === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/50">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-sm">Memuat kamera...</span>
          </div>
        )}
        {/* Uploading state */}
        {phase === 'uploading' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 text-white">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-sm">Mengupload foto...</span>
          </div>
        )}
        {/* Error state */}
        {phase === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <p className="text-white/70 text-sm">{errorMsg}</p>
          </div>
        )}
        {/* Switch camera button */}
        {phase === 'preview' && (
          <button onClick={toggleCamera}
            className="absolute top-3 right-3 bg-black/40 text-white p-1.5 rounded-full hover:bg-black/60 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>
      <canvas ref={canvasRef} className="hidden" />

      {/* Controls */}
      <div className="flex items-center gap-3 w-full max-w-xs">
        {phase === 'error' && (
          <button onClick={startCamera} className="btn btn-primary flex-1 justify-center">
            <RefreshCw className="w-4 h-4" /> Coba Lagi
          </button>
        )}
        {phase === 'preview' && (
          <>
            {onCancel && (
              <button onClick={onCancel} className="btn btn-ghost p-2.5">
                <X className="w-5 h-5" />
              </button>
            )}
            <button onClick={handleCapture} className="btn btn-primary flex-1 justify-center py-3">
              <CameraIcon className="w-5 h-5" /> Ambil Foto
            </button>
          </>
        )}
        {phase === 'captured' && (
          <>
            <button onClick={handleRetake} className="btn btn-ghost flex-1 justify-center">
              <RefreshCw className="w-4 h-4" /> Ulangi
            </button>
            <button onClick={handleUse} className="btn btn-success flex-1 justify-center">
              <Check className="w-4 h-4" /> Gunakan Foto
            </button>
          </>
        )}
      </div>
    </div>
  )
}
