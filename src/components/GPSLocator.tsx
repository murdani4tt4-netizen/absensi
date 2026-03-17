import { useState } from 'react'
import { MapPin, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { getCurrentPosition, isWithinRadius, type GPSResult } from '../lib/gps'
import { useAppStore } from '../store'

interface GPSLocatorProps {
  onLocated: (result: GPSResult, valid: boolean) => void
  showMap?: boolean
}

export default function GPSLocator({ onLocated, showMap = true }: GPSLocatorProps) {
  const { company } = useAppStore()
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [gpsResult, setGpsResult] = useState<GPSResult | null>(null)
  const [radiusCheck, setRadiusCheck] = useState<{ valid: boolean; distance: number; message: string } | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const handleDetect = async () => {
    setStatus('loading')
    setErrorMsg('')
    try {
      const result = await getCurrentPosition()
      setGpsResult(result)
      let check = { valid: true, distance: 0, message: 'Lokasi berhasil dideteksi' }
      if (company && company.lat && company.lng) {
        check = isWithinRadius(result.lat, result.lng, company.lat, company.lng, company.radius_meters)
      }
      setRadiusCheck(check)
      setStatus('success')
      onLocated(result, check.valid)
    } catch (err: unknown) {
      setErrorMsg((err as Error).message)
      setStatus('error')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Mini map placeholder */}
      {showMap && gpsResult && (
        <div className="relative w-full h-36 bg-green-100 rounded-xl overflow-hidden border border-green-200">
          <div className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: 'repeating-linear-gradient(0deg,rgba(0,0,0,0.08) 0,rgba(0,0,0,0.08) 1px,transparent 1px,transparent 24px),repeating-linear-gradient(90deg,rgba(0,0,0,0.08) 0,rgba(0,0,0,0.08) 1px,transparent 1px,transparent 24px)'
            }}
          />
          {company && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="w-16 h-16 border-2 border-blue-500/40 rounded-full bg-blue-100/40" />
            </div>
          )}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full text-2xl drop-shadow">📍</div>
          <a
            href={`https://www.openstreetmap.org/?mlat=${gpsResult.lat}&mlon=${gpsResult.lng}#map=18/${gpsResult.lat}/${gpsResult.lng}`}
            target="_blank" rel="noreferrer"
            className="absolute bottom-2 right-2 bg-white/80 text-blue-700 text-xs px-2 py-1 rounded hover:bg-white transition-colors"
          >
            Buka Peta ↗
          </a>
        </div>
      )}

      {/* GPS Info */}
      {gpsResult && (
        <div className={`rounded-lg p-3 text-sm ${radiusCheck?.valid ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
          <div className={`flex items-center gap-2 font-medium ${radiusCheck?.valid ? 'text-green-700' : 'text-red-700'}`}>
            {radiusCheck?.valid ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {radiusCheck?.message}
          </div>
          {gpsResult.address && (
            <div className="text-gray-500 text-xs mt-1 ml-6">{gpsResult.address}</div>
          )}
          <div className="text-gray-400 text-xs mt-1 ml-6">
            Akurasi: ±{Math.round(gpsResult.accuracy)}m · {gpsResult.lat.toFixed(6)}, {gpsResult.lng.toFixed(6)}
          </div>
        </div>
      )}

      {/* Error */}
      {status === 'error' && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {errorMsg}
        </div>
      )}

      {/* Button */}
      <button onClick={handleDetect} disabled={status === 'loading'}
        className={`btn w-full justify-center ${status === 'success' && radiusCheck?.valid ? 'btn-success' : 'btn-primary'}`}>
        {status === 'loading'
          ? <><Loader2 className="w-4 h-4 animate-spin" /> Mendeteksi Lokasi...</>
          : status === 'success'
          ? <><MapPin className="w-4 h-4" /> Perbarui Lokasi</>
          : <><MapPin className="w-4 h-4" /> Deteksi Lokasi GPS</>
        }
      </button>
    </div>
  )
}
