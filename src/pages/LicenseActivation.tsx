import { useState } from 'react'
import { Key, Loader2, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react'
import { validateLicense, saveLicenseToStorage, TIER_CONFIG } from '../lib/license'
import { useAppStore } from '../store'
import toast from 'react-hot-toast'

export default function LicenseActivation() {
  const [key, setKey] = useState('')
  const [ownerPw, setOwnerPw] = useState('')
  const [showOwner, setShowOwner] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'activate' | 'owner'>('activate')
  const { setLicense, setLicenseValid, setOwnerMode } = useAppStore()

  const activate = async () => {
    if (!key.trim()) { toast.error('Masukkan kode lisensi terlebih dahulu'); return }
    setLoading(true)
    const result = await validateLicense(key.trim().toUpperCase())
    setLoading(false)
    if (result.valid && result.license) {
      saveLicenseToStorage(key.trim().toUpperCase())
      setLicense(result.license)
      setLicenseValid(true)
      toast.success(`Lisensi ${result.license.tier.toUpperCase()} berhasil diaktifkan!`)
    } else {
      toast.error(result.error || 'Lisensi tidak valid')
    }
  }

  const loginOwner = () => {
    const ownerPassword = import.meta.env.VITE_OWNER_PASSWORD || 'owner_secret_2026'
    if (ownerPw === ownerPassword) {
      setOwnerMode(true)
      setLicenseValid(true)
      toast.success('Mode owner aktif')
    } else {
      toast.error('Password owner salah')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">📱</div>
          <h1 className="text-3xl font-bold text-white">AbsensiKu Pro</h1>
          <p className="text-blue-200 text-sm mt-2">Sistem Absensi Modern — Kamera · QR · GPS · Device ID</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-gray-100">
            <button
              onClick={() => setTab('activate')}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${tab === 'activate' ? 'text-blue-700 border-b-2 border-blue-700' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <Key size={14} className="inline mr-1.5" />Aktivasi Lisensi
            </button>
            <button
              onClick={() => setTab('owner')}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${tab === 'owner' ? 'text-blue-700 border-b-2 border-blue-700' : 'text-gray-400 hover:text-gray-600'}`}
            >
              🔐 Owner / Admin
            </button>
          </div>

          <div className="p-6">
            {tab === 'activate' ? (
              <div className="space-y-4">
                <div>
                  <label className="label">Kode Lisensi</label>
                  <input
                    className="input font-mono text-center tracking-widest text-lg"
                    placeholder="ABSN-PRO-2026-XXXXX-YYYYY"
                    value={key}
                    onChange={(e) => setKey(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && activate()}
                  />
                </div>
                <button onClick={activate} disabled={loading} className="btn btn-primary w-full justify-center py-3">
                  {loading
                    ? <><Loader2 size={16} className="animate-spin" /> Memvalidasi...</>
                    : <><CheckCircle size={16} /> Aktifkan Lisensi</>
                  }
                </button>
                <div className="bg-blue-50 rounded-xl p-4 text-xs text-blue-700">
                  <div className="font-medium mb-2">Tier Lisensi Tersedia:</div>
                  {Object.entries(TIER_CONFIG).map(([k, v]) => (
                    <div key={k} className="flex justify-between py-1 border-b border-blue-100 last:border-0">
                      <span className="font-medium capitalize">{v.label}</span>
                      <span>{v.maxEmployees === 99999 ? 'Tidak terbatas' : `${v.maxEmployees} karyawan`} · Rp {v.price.toLocaleString('id')}/thn</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-amber-700 text-xs">
                  <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
                  Mode owner hanya untuk pemilik sistem. Seluruh lisensi dapat dikelola di sini.
                </div>
                <div>
                  <label className="label">Password Owner</label>
                  <div className="relative">
                    <input
                      type={showOwner ? 'text' : 'password'}
                      className="input pr-10"
                      placeholder="Masukkan password owner"
                      value={ownerPw}
                      onChange={(e) => setOwnerPw(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loginOwner()}
                    />
                    <button
                      onClick={() => setShowOwner(!showOwner)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showOwner ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button onClick={loginOwner} className="btn btn-primary w-full justify-center py-3">
                  🔐 Masuk sebagai Owner
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-blue-200/60 text-xs mt-6">
          AbsensiKu Pro v1.0.0 · Dibuat dengan ❤️ · Deploy via Vercel
        </p>
      </div>
    </div>
  )
}
