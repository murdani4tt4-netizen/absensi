import { useState, useEffect } from 'react'
import { Save, MapPin, Clock, Loader2, Building2, Smartphone, Layers } from 'lucide-react'
import { useAppStore } from '../store'
import supabase from '../lib/supabase'
import { getCurrentPosition } from '../lib/gps'
import { ORG_MODES, OrgMode } from '../types'
import type { Company } from '../types'
import toast from 'react-hot-toast'

export default function Settings() {
  const { company, setCompany } = useAppStore()
  const orgMode = useAppStore(s => s.orgMode())
  const [form, setForm] = useState<Partial<Company>>({})
  const [saving, setSaving] = useState(false)
  const [loadingGps, setLoadingGps] = useState(false)
  const setF = (k: string, v: string|number) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => { if (company) setForm({ ...company }) }, [company])

  const save = async () => {
    if (!company) return
    setSaving(true)
    const { data, error } = await supabase.from('companies').update({
      name:form.name, address:form.address,
      lat:form.lat, lng:form.lng,
      radius_meters:form.radius_meters,
      work_start:form.work_start, work_end:form.work_end,
      late_tolerance_minutes:form.late_tolerance_minutes,
      org_mode:form.org_mode,
      academic_year:form.academic_year,
      semester:form.semester,
    }).eq('id', company.id).select().single()
    setSaving(false)
    if (error) { toast.error(error.message); return }
    setCompany(data as Company)
    toast.success('Pengaturan berhasil disimpan ✓')
  }

  const detectGps = async () => {
    setLoadingGps(true)
    try {
      const pos = await getCurrentPosition()
      setF('lat', pos.lat); setF('lng', pos.lng)
      toast.success('Koordinat diperbarui')
    } catch (err: unknown) { toast.error((err as Error).message) }
    setLoadingGps(false)
  }

  const cfg = ORG_MODES[form.org_mode||'office']
  const isSchool = form.org_mode==='school'||form.org_mode==='university'

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Org Mode */}
      <div className="card">
        <div className="card-header"><div className="flex items-center gap-2"><Layers size={16} className="text-indigo-600"/><h2 className="font-semibold text-sm text-gray-700">Mode Organisasi</h2></div></div>
        <div className="card-body">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {Object.values(ORG_MODES).map(m=>(
              <button key={m.mode} onClick={() => setF('org_mode', m.mode)}
                className={`flex items-center gap-2 p-3 rounded-xl border-2 text-left transition-all ${form.org_mode===m.mode?'border-blue-600 bg-blue-50':'border-gray-200 hover:border-blue-300'}`}>
                <span className="text-xl">{m.emoji}</span>
                <span className="text-xs font-medium text-gray-700">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 bg-blue-50 text-blue-700 text-xs p-3 rounded-lg">
            Mode aktif: <b>{cfg.emoji} {cfg.label}</b> — Sebutan: {cfg.memberLabel} · Kelompok: {cfg.groupLabel} · Absen: {cfg.sessionLabels.join(' & ')}
          </div>
          {isSchool && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div><label className="label">Tahun Ajaran</label><input className="input" value={form.academic_year||'2025/2026'} onChange={e=>setF('academic_year',e.target.value)}/></div>
              <div><label className="label">Semester</label>
                <select className="select" value={form.semester||'Ganjil'} onChange={e=>setF('semester',e.target.value)}>
                  <option>Ganjil</option><option>Genap</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Company Info */}
      <div className="card">
        <div className="card-header"><div className="flex items-center gap-2"><Building2 size={16} className="text-blue-600"/><h2 className="font-semibold text-sm text-gray-700">Informasi {cfg.label}</h2></div></div>
        <div className="card-body space-y-3">
          <div><label className="label">Nama</label><input className="input" value={form.name||''} onChange={e=>setF('name',e.target.value)}/></div>
          <div><label className="label">Alamat</label><textarea className="input resize-none" rows={2} value={form.address||''} onChange={e=>setF('address',e.target.value)}/></div>
        </div>
      </div>

      {/* GPS */}
      <div className="card">
        <div className="card-header"><div className="flex items-center gap-2"><MapPin size={16} className="text-green-600"/><h2 className="font-semibold text-sm text-gray-700">Lokasi & GPS</h2></div></div>
        <div className="card-body space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Latitude</label><input className="input font-mono text-sm" value={form.lat||''} onChange={e=>setF('lat',parseFloat(e.target.value))}/></div>
            <div><label className="label">Longitude</label><input className="input font-mono text-sm" value={form.lng||''} onChange={e=>setF('lng',parseFloat(e.target.value))}/></div>
          </div>
          <button onClick={detectGps} disabled={loadingGps} className="btn btn-ghost btn-sm">
            {loadingGps?<><Loader2 size={13} className="animate-spin"/> Mendeteksi...</>:<><MapPin size={13}/> Deteksi Otomatis</>}
          </button>
          <div>
            <label className="label">Radius Absensi (meter)</label>
            <div className="flex items-center gap-3 mb-2">
              <input
                type="number"
                className="input w-32 font-mono text-center text-base font-semibold"
                min="10"
                value={form.radius_meters || 100}
                onChange={e => setF('radius_meters', Math.max(10, parseInt(e.target.value) || 10))}
              />
              <span className="text-sm text-gray-500">meter dari titik koordinat kantor</span>
            </div>
            <div className="flex flex-wrap gap-2 mt-1">
              {[
                { label: '50m', val: 50, desc: 'Gedung' },
                { label: '100m', val: 100, desc: 'Kantor' },
                { label: '200m', val: 200, desc: 'Sekolah' },
                { label: '500m', val: 500, desc: 'Kampus' },
                { label: '1 km', val: 1000, desc: 'Area luas' },
                { label: '2 km', val: 2000, desc: 'Kawasan' },
                { label: '5 km', val: 5000, desc: 'Kota' },
                { label: 'Bebas', val: 0, desc: 'Tanpa batas' },
              ].map(p => (
                <button
                  key={p.val}
                  onClick={() => setF('radius_meters', p.val === 0 ? 999999 : p.val)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    (p.val === 0 && (form.radius_meters || 0) >= 999999) ||
                    (p.val > 0 && form.radius_meters === p.val)
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-500 hover:border-blue-300'
                  }`}
                >
                  {p.label}
                  <span className="block text-[10px] opacity-60">{p.desc}</span>
                </button>
              ))}
            </div>
            <div className={`mt-2 text-xs px-3 py-2 rounded-lg ${
              (form.radius_meters || 0) >= 999999
                ? 'bg-amber-50 text-amber-700'
                : (form.radius_meters || 0) <= 100
                ? 'bg-green-50 text-green-700'
                : 'bg-blue-50 text-blue-700'
            }`}>
              {(form.radius_meters || 0) >= 999999
                ? '⚠️ Mode Bebas — absensi bisa dari mana saja tanpa batasan lokasi'
                : `📍 Anggota wajib berada dalam radius ${(form.radius_meters || 0) >= 1000 ? ((form.radius_meters||0)/1000).toFixed(1)+'km' : (form.radius_meters||0)+'m'} dari koordinat yang ditentukan`
              }
            </div>
          </div>
        </div>
      </div>

      {/* Work hours */}
      <div className="card">
        <div className="card-header"><div className="flex items-center gap-2"><Clock size={16} className="text-amber-600"/><h2 className="font-semibold text-sm text-gray-700">Jam {cfg.sessionLabels[0]} & {cfg.sessionLabels[1]}</h2></div></div>
        <div className="card-body space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{cfg.sessionLabels[0]}</label><input type="time" className="input" value={form.work_start||'08:00'} onChange={e=>setF('work_start',e.target.value)}/></div>
            <div><label className="label">{cfg.sessionLabels[1]}</label><input type="time" className="input" value={form.work_end||'17:00'} onChange={e=>setF('work_end',e.target.value)}/></div>
          </div>
          <div><label className="label">Toleransi Keterlambatan (menit)</label>
            <input type="number" className="input w-28" min="0" max="60" value={form.late_tolerance_minutes||15} onChange={e=>setF('late_tolerance_minutes',+e.target.value)}/>
          </div>
        </div>
      </div>

      {/* Device */}
      <div className="card">
        <div className="card-header"><div className="flex items-center gap-2"><Smartphone size={16} className="text-purple-600"/><h2 className="font-semibold text-sm text-gray-700">Keamanan Device</h2></div></div>
        <div className="card-body space-y-3 text-sm">
          {[
            { l:'Aktifkan Device ID (Anti Titip Absen)', c:true, disabled:true },
            { l:`Maks 2 device per ${cfg.memberLabel}`, c:true },
            { l:'Notifikasi jika device baru mencoba absen', c:true },
            { l:'Blokir jika device tidak terdaftar', c:true },
          ].map(item=>(
            <label key={item.l} className={`flex items-center gap-3 ${item.disabled?'opacity-60':''}`}>
              <input type="checkbox" defaultChecked={item.c} disabled={item.disabled} className="w-4 h-4 accent-blue-600"/>
              <span className="text-gray-700">{item.l}</span>
              {item.disabled&&<span className="badge badge-info text-[10px]">Wajib</span>}
            </label>
          ))}
        </div>
      </div>

      <button onClick={save} disabled={saving} className="btn btn-primary w-full justify-center py-3">
        {saving?<><Loader2 size={16} className="animate-spin"/> Menyimpan...</>:<><Save size={16}/> Simpan Pengaturan</>}
      </button>
    </div>
  )
}
