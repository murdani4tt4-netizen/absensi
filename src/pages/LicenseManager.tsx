import { useState, useEffect, useCallback } from 'react'
import { Plus, Copy, RefreshCw, Ban, RotateCcw, ShieldCheck, KeyRound } from 'lucide-react'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import supabase from '../lib/supabase'
import { generateLicenseKey, TIER_CONFIG } from '../lib/license'
import { useAppStore } from '../store'
import type { License } from '../types'
import toast from 'react-hot-toast'

const OWNER_PASSWORD = import.meta.env.VITE_OWNER_PASSWORD || 'owner_secret_2026'

export default function LicenseManager() {
  const { license: currentLicense } = useAppStore()
  const [authed, setAuthed] = useState(false)
  const [password, setPassword] = useState('')
  const [licenses, setLicenses] = useState<License[]>([])
  const [loading, setLoading] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ company_name: '', buyer_email: '', buyer_phone: '', tier: 'pro' as License['tier'], expires_at: '', domain_bound: '' })

  const checkAuth = () => {
    if (password === OWNER_PASSWORD) { setAuthed(true); toast.success('Akses diberikan') }
    else toast.error('Password salah')
  }

  const fetchLicenses = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('licenses').select('*').order('created_at', { ascending: false })
    setLicenses((data || []) as License[])
    setLoading(false)
  }, [])

  useEffect(() => { if (authed) fetchLicenses() }, [authed, fetchLicenses])

  const handleCreate = async () => {
    if (!form.company_name || !form.buyer_email || !form.expires_at) { toast.error('Lengkapi semua field'); return }
    const licenseKey = generateLicenseKey(form.tier)
    const maxEmployees = TIER_CONFIG[form.tier].maxEmployees
    const id = `lic_${Date.now()}`
    const { error } = await supabase.from('licenses').insert({
      id, license_key: licenseKey, ...form, max_employees: maxEmployees,
      status: 'active', watermark_id: `WM-${id}`,
    })
    if (!error) {
      toast.success(`Lisensi dibuat: ${licenseKey}`)
      navigator.clipboard.writeText(licenseKey).catch(() => {})
      setShowCreate(false)
      fetchLicenses()
    } else toast.error('Gagal membuat lisensi')
  }

  const updateStatus = async (id: string, status: License['status']) => {
    const { error } = await supabase.from('licenses').update({ status }).eq('id', id)
    if (!error) { toast.success('Status diperbarui'); fetchLicenses() }
  }

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key).then(() => toast.success('Disalin!')).catch(() => {})
  }

  const statusBadge: Record<string, string> = { active:'badge-success', expired:'badge-gray', revoked:'badge-danger', suspended:'badge-warning' }
  const tierBadge: Record<string, string> = { starter:'badge-success', pro:'badge-info', enterprise:'badge-warning' }

  if (!authed) {
    return (
      <div className="max-w-sm mx-auto mt-12">
        <div className="card card-body text-center">
          <KeyRound className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h2 className="font-semibold text-lg mb-1">License Manager</h2>
          <p className="text-sm text-gray-500 mb-5">Masukkan Owner Password untuk melanjutkan</p>
          <input type="password" className="input mb-3" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && checkAuth()} placeholder="Owner password..." />
          <button onClick={checkAuth} className="btn btn-primary w-full justify-center">Masuk</button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="page-title">License Manager</h1>
          <p className="text-sm text-gray-500 mt-0.5">{licenses.length} total lisensi terdaftar</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchLicenses} disabled={loading} className="btn btn-ghost btn-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
            <Plus className="w-3.5 h-3.5" /> Buat Lisensi
          </button>
        </div>
      </div>

      {/* Current license */}
      {currentLicense && (
        <div className="card card-body mb-5 bg-blue-50 border border-blue-200">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <h2 className="font-semibold text-blue-800">Lisensi Aktif Anda</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div><div className="text-blue-500 text-xs">Kode</div><div className="font-mono text-xs font-medium">{currentLicense.license_key}</div></div>
            <div><div className="text-blue-500 text-xs">Tier</div><div className="font-medium capitalize">{currentLicense.tier}</div></div>
            <div><div className="text-blue-500 text-xs">Max Karyawan</div><div className="font-medium">{currentLicense.max_employees === 99999 ? '∞' : currentLicense.max_employees}</div></div>
            <div><div className="text-blue-500 text-xs">Berlaku hingga</div><div className="font-medium">{format(new Date(currentLicense.expires_at), 'dd MMM yyyy', { locale: localeId })}</div></div>
          </div>
        </div>
      )}

      {/* Tier pricing */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {Object.entries(TIER_CONFIG).map(([key, cfg]) => (
          <div key={key} className={`card card-body text-center ${key === 'pro' ? 'border-2 border-blue-400' : ''}`}>
            {key === 'pro' && <div className="text-xs bg-blue-600 text-white rounded-full px-2 py-0.5 mb-2 inline-block">Terlaris</div>}
            <div className="font-semibold capitalize">{cfg.label}</div>
            <div className="text-2xl font-bold text-blue-700 my-1">Rp {(cfg.price/1000).toFixed(0)}K</div>
            <div className="text-xs text-gray-500">{cfg.maxEmployees === 99999 ? 'Tak terbatas' : cfg.maxEmployees} karyawan / thn</div>
          </div>
        ))}
      </div>

      {/* Licenses table */}
      <div className="card overflow-hidden">
        <div className="card-header"><h2 className="font-semibold">Semua Lisensi</h2></div>
        {loading ? (
          <div className="p-8 text-center text-gray-400">Memuat...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>{['Kode Lisensi','Perusahaan','Tier','Max Karyawan','Berlaku s/d','Status','Aksi'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {licenses.map(lic => (
                  <tr key={lic.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs">{lic.license_key}</span>
                        <button onClick={() => copyKey(lic.license_key)} className="text-gray-300 hover:text-blue-500">
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{lic.company_name}</div>
                      <div className="text-xs text-gray-400">{lic.buyer_email}</div>
                    </td>
                    <td className="px-4 py-3"><span className={`badge ${tierBadge[lic.tier] || 'badge-gray'} capitalize`}>{lic.tier}</span></td>
                    <td className="px-4 py-3 text-gray-700">{lic.max_employees === 99999 ? '∞' : lic.max_employees}</td>
                    <td className="px-4 py-3 text-gray-700">{format(new Date(lic.expires_at), 'dd MMM yyyy', { locale: localeId })}</td>
                    <td className="px-4 py-3"><span className={`badge ${statusBadge[lic.status] || 'badge-gray'} capitalize`}>{lic.status}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {lic.status === 'active' && (
                          <button onClick={() => updateStatus(lic.id, 'revoked')} title="Cabut" className="p-1.5 text-gray-400 hover:text-red-600 rounded">
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {lic.status !== 'active' && (
                          <button onClick={() => updateStatus(lic.id, 'active')} title="Aktifkan Kembali" className="p-1.5 text-gray-400 hover:text-green-600 rounded">
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {licenses.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Belum ada lisensi</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md fade-in">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">Buat Lisensi Baru</h3>
              <button onClick={() => setShowCreate(false)} className="text-gray-400 text-xl">×</button>
            </div>
            <div className="p-6 space-y-3">
              <div><label className="label">Nama Perusahaan *</label><input className="input" value={form.company_name} onChange={e => setForm(f=>({...f,company_name:e.target.value}))} placeholder="PT Nama Perusahaan" /></div>
              <div><label className="label">Email Pembeli *</label><input type="email" className="input" value={form.buyer_email} onChange={e => setForm(f=>({...f,buyer_email:e.target.value}))} /></div>
              <div><label className="label">No. HP</label><input className="input" value={form.buyer_phone} onChange={e => setForm(f=>({...f,buyer_phone:e.target.value}))} /></div>
              <div><label className="label">Tier</label>
                <select className="select" value={form.tier} onChange={e => setForm(f=>({...f,tier:e.target.value as License['tier']}))}>
                  {Object.entries(TIER_CONFIG).map(([k,v]) => <option key={k} value={k}>{v.label} — {v.maxEmployees===99999?'Unlimited':v.maxEmployees} karyawan</option>)}
                </select>
              </div>
              <div><label className="label">Domain (opsional)</label><input className="input" value={form.domain_bound} onChange={e => setForm(f=>({...f,domain_bound:e.target.value}))} placeholder="app.perusahaan.com" /></div>
              <div><label className="label">Berlaku hingga *</label><input type="date" className="input" value={form.expires_at} onChange={e => setForm(f=>({...f,expires_at:e.target.value}))} /></div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button onClick={() => setShowCreate(false)} className="btn btn-ghost flex-1 justify-center">Batal</button>
              <button onClick={handleCreate} className="btn btn-primary flex-1 justify-center">Buat & Salin Kode</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
