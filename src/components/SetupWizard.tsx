import { useState } from 'react'
import { Building2, MapPin, Clock, Loader2, CheckCircle, Layers } from 'lucide-react'
import supabase from '../lib/supabase'
import { getCurrentPosition } from '../lib/gps'
import { ORG_MODES, OrgMode } from '../types'
import type { Company } from '../types'
import toast from 'react-hot-toast'

interface Props { onComplete: (company: Company) => void }

export default function SetupWizard({ onComplete }: Props) {
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [loadingGps, setLoadingGps] = useState(false)
  const [form, setForm] = useState({
    org_mode: 'office' as OrgMode,
    name: '', address: '',
    lat: '-6.2088', lng: '106.8456',
    radius_meters: '100',
    work_start: '08:00', work_end: '17:00',
    late_tolerance_minutes: '15',
    academic_year: '2025/2026',
    semester: 'Ganjil',
  })
  const setF = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const cfg = ORG_MODES[form.org_mode]

  const detectLocation = async () => {
    setLoadingGps(true)
    try {
      const pos = await getCurrentPosition()
      setF('lat', pos.lat.toFixed(6))
      setF('lng', pos.lng.toFixed(6))
      toast.success('Koordinat berhasil dideteksi')
    } catch (err: unknown) { toast.error((err as Error).message) }
    setLoadingGps(false)
  }

  const save = async () => {
    setSaving(true)
    const { data, error } = await supabase.from('companies').insert({
      name: form.name, address: form.address,
      lat: parseFloat(form.lat), lng: parseFloat(form.lng),
      radius_meters: parseInt(form.radius_meters),
      work_start: form.work_start, work_end: form.work_end,
      late_tolerance_minutes: parseInt(form.late_tolerance_minutes),
      org_mode: form.org_mode,
      academic_year: form.academic_year,
      semester: form.semester,
    }).select().single()
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success('Setup selesai! Selamat datang di AbsensiKu Pro.')
    onComplete(data as Company)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-8">
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">📱</div>
          <h1 className="text-xl font-bold text-gray-900">Setup AbsensiKu Pro</h1>
          <p className="text-gray-400 text-sm">Konfigurasi awal sistem absensi Anda</p>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-2 mb-8">
          {[1,2,3,4].map((s) => (
            <div key={s} className={`flex items-center gap-2 ${s < 4 ? 'flex-1' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
                step > s ? 'bg-green-500 text-white' : step === s ? 'bg-blue-700 text-white' : 'bg-gray-100 text-gray-400'
              }`}>{step > s ? <CheckCircle size={16}/> : s}</div>
              {s < 4 && <div className={`flex-1 h-0.5 ${step > s ? 'bg-green-400' : 'bg-gray-200'}`}/>}
            </div>
          ))}
        </div>

        {/* Step 1 — Pilih Mode */}
        {step === 1 && (
          <div className="space-y-3 fade-in">
            <div className="flex items-center gap-2 mb-4"><Layers size={18} className="text-blue-600"/><h2 className="font-semibold">Pilih Jenis Organisasi</h2></div>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(ORG_MODES).map((m) => (
                <button key={m.mode} onClick={() => setF('org_mode', m.mode)}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 text-left transition-all ${
                    form.org_mode === m.mode ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="text-xs font-medium text-gray-700 leading-tight">{m.label}</span>
                </button>
              ))}
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700 mt-2">
              Mode <b>{cfg.emoji} {cfg.label}</b>: istilah "{cfg.memberLabel}", kelompok "{cfg.groupLabel}", absen {cfg.sessionLabels.join(' & ')}
            </div>
            <button className="btn btn-primary w-full justify-center" onClick={() => setStep(2)}>Lanjut →</button>
          </div>
        )}

        {/* Step 2 — Info Organisasi */}
        {step === 2 && (
          <div className="space-y-3 fade-in">
            <div className="flex items-center gap-2 mb-4"><Building2 size={18} className="text-blue-600"/><h2 className="font-semibold">Informasi {cfg.label}</h2></div>
            <div>
              <label className="label">Nama {cfg.label} *</label>
              <input className="input" placeholder={`Nama ${cfg.label}`} value={form.name} onChange={(e) => setF('name', e.target.value)}/>
            </div>
            <div>
              <label className="label">Alamat *</label>
              <textarea className="input resize-none" rows={2} value={form.address} onChange={(e) => setF('address', e.target.value)}/>
            </div>
            {(form.org_mode === 'school' || form.org_mode === 'university') && (
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Tahun Ajaran</label>
                  <input className="input" value={form.academic_year} onChange={(e) => setF('academic_year', e.target.value)}/></div>
                <div><label className="label">Semester</label>
                  <select className="select" value={form.semester} onChange={(e) => setF('semester', e.target.value)}>
                    <option>Ganjil</option><option>Genap</option>
                  </select></div>
              </div>
            )}
            <div className="flex gap-3">
              <button className="btn btn-ghost flex-1 justify-center" onClick={() => setStep(1)}>← Kembali</button>
              <button className="btn btn-primary flex-1 justify-center" disabled={!form.name || !form.address} onClick={() => setStep(3)}>Lanjut →</button>
            </div>
          </div>
        )}

        {/* Step 3 — GPS */}
        {step === 3 && (
          <div className="space-y-3 fade-in">
            <div className="flex items-center gap-2 mb-4"><MapPin size={18} className="text-green-600"/><h2 className="font-semibold">Lokasi & Radius GPS</h2></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Latitude</label><input className="input font-mono text-sm" value={form.lat} onChange={(e) => setF('lat', e.target.value)}/></div>
              <div><label className="label">Longitude</label><input className="input font-mono text-sm" value={form.lng} onChange={(e) => setF('lng', e.target.value)}/></div>
            </div>
            <button onClick={detectLocation} disabled={loadingGps} className="btn btn-ghost btn-sm w-full justify-center">
              {loadingGps ? <><Loader2 size={13} className="animate-spin"/> Mendeteksi...</> : <><MapPin size={13}/> Deteksi Lokasi Otomatis</>}
            </button>
            <div>
              <label className="label">Radius Absensi (meter) — bebas tanpa batas</label>
              <div className="flex items-center gap-3 mb-2">
                <input
                  type="number"
                  className="input w-28 font-mono text-center font-semibold"
                  min="10"
                  value={form.radius_meters}
                  onChange={(e) => setF('radius_meters', Math.max(10, parseInt(e.target.value) || 10))}
                />
                <span className="text-xs text-gray-400">meter dari lokasi kantor/sekolah</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { l:'50m', v:50 }, { l:'100m', v:100 }, { l:'200m', v:200 },
                  { l:'500m', v:500 }, { l:'1km', v:1000 }, { l:'2km', v:2000 },
                  { l:'5km', v:5000 }, { l:'Bebas', v:999999 },
                ].map(p => (
                  <button key={p.v} type="button"
                    onClick={() => setF('radius_meters', p.v.toString())}
                    className={`px-3 py-1 rounded-lg text-xs border transition-all ${
                      form.radius_meters === p.v.toString() || (p.v === 999999 && parseInt(form.radius_meters) >= 999999)
                        ? 'border-blue-500 bg-blue-50 text-blue-700 font-medium'
                        : 'border-gray-200 text-gray-500 hover:border-blue-300'
                    }`}
                  >{p.l}</button>
                ))}
              </div>
              <div className="mt-2 text-xs text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg">
                {parseInt(form.radius_meters) >= 999999
                  ? '⚠️ Bebas — absensi bisa dilakukan dari mana saja'
                  : `📍 Radius aktif: ${parseInt(form.radius_meters) >= 1000 ? (parseInt(form.radius_meters)/1000).toFixed(1)+'km' : form.radius_meters+'m'}`
                }
              </div>
            </div>
            <div className="flex gap-3">
              <button className="btn btn-ghost flex-1 justify-center" onClick={() => setStep(2)}>← Kembali</button>
              <button className="btn btn-primary flex-1 justify-center" onClick={() => setStep(4)}>Lanjut →</button>
            </div>
          </div>
        )}

        {/* Step 4 — Jam */}
        {step === 4 && (
          <div className="space-y-3 fade-in">
            <div className="flex items-center gap-2 mb-4"><Clock size={18} className="text-amber-600"/><h2 className="font-semibold">Jam {cfg.sessionLabels[0]} & {cfg.sessionLabels[1]}</h2></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">{cfg.sessionLabels[0]}</label>
                <input type="time" className="input" value={form.work_start} onChange={(e) => setF('work_start', e.target.value)}/></div>
              <div><label className="label">{cfg.sessionLabels[1]}</label>
                <input type="time" className="input" value={form.work_end} onChange={(e) => setF('work_end', e.target.value)}/></div>
            </div>
            <div>
              <label className="label">Toleransi Keterlambatan (menit)</label>
              <input type="number" className="input" min="0" max="60" value={form.late_tolerance_minutes} onChange={(e) => setF('late_tolerance_minutes', e.target.value)}/>
            </div>
            <div className="flex gap-3 mt-2">
              <button className="btn btn-ghost flex-1 justify-center" onClick={() => setStep(3)}>← Kembali</button>
              <button className="btn btn-success flex-1 justify-center" onClick={save} disabled={saving}>
                {saving ? <><Loader2 size={14} className="animate-spin"/> Menyimpan...</> : '✓ Selesai Setup'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
