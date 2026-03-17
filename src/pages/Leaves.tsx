import { useState, useEffect, useCallback } from 'react'
import { Plus, Check, X, Clock, Calendar } from 'lucide-react'
import { format, differenceInDays, parseISO } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import supabase from '../lib/supabase'
import { useAppStore } from '../store'
import type { Leave, Employee } from '../types'
import toast from 'react-hot-toast'

const LEAVE_TYPES = [
  { value: 'sick', label: '🤒 Sakit' },
  { value: 'annual', label: '🏖 Cuti Tahunan' },
  { value: 'permission', label: '📋 Izin Keluar' },
  { value: 'wfh', label: '🏠 WFH' },
  { value: 'other', label: '📌 Lainnya' },
]

const TYPE_ICONS: Record<string, string> = { sick:'🤒', annual:'🏖', permission:'📋', wfh:'🏠', other:'📌' }
const TYPE_LABELS: Record<string, string> = { sick:'Sakit', annual:'Cuti Tahunan', permission:'Izin Keluar', wfh:'WFH', other:'Lainnya' }

export default function Leaves() {
  const { company } = useAppStore()
  const [leaves, setLeaves] = useState<(Leave & { employee?: Employee })[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ employee_id: '', type: 'sick', start_date: '', end_date: '', reason: '' })
  const [saving, setSaving] = useState(false)

  const fetchData = useCallback(async () => {
    if (!company) return
    setLoading(true)
    const [{ data: lv }, { data: emps }] = await Promise.all([
      supabase.from('leaves').select('*, employee:employees(*)').eq('company_id', company.id).order('created_at', { ascending: false }),
      supabase.from('employees').select('id, name, department, leave_balance').eq('company_id', company.id).eq('status', 'active').order('name')
    ])
    setLeaves((lv || []) as (Leave & { employee?: Employee })[])
    setEmployees((emps || []) as Employee[])
    setLoading(false)
  }, [company])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = leaves.filter(l => tab === 'all' || l.status === tab)
  const pendingCount = leaves.filter(l => l.status === 'pending').length

  const handleApprove = async (leave: Leave) => {
    const { error } = await supabase.from('leaves').update({ status: 'approved', approved_at: new Date().toISOString() }).eq('id', leave.id)
    if (!error) {
      if (leave.type === 'annual') {
        await supabase.from('employees').update({ leave_balance: (employees.find(e => e.id === leave.employee_id)?.leave_balance || 0) - leave.total_days })
          .eq('id', leave.employee_id)
      }
      toast.success('Izin disetujui')
      fetchData()
    }
  }

  const handleReject = async (leave: Leave) => {
    const notes = prompt('Alasan penolakan (opsional):') ?? ''
    const { error } = await supabase.from('leaves').update({ status: 'rejected', notes }).eq('id', leave.id)
    if (!error) { toast.success('Izin ditolak'); fetchData() }
  }

  const handleSubmit = async () => {
    if (!form.employee_id || !form.start_date || !form.end_date || !form.reason) {
      toast.error('Lengkapi semua field'); return
    }
    if (!company) return
    setSaving(true)
    const totalDays = differenceInDays(parseISO(form.end_date), parseISO(form.start_date)) + 1
    const { error } = await supabase.from('leaves').insert({
      ...form, company_id: company.id, total_days: totalDays, status: 'pending'
    })
    setSaving(false)
    if (!error) { toast.success('Pengajuan berhasil dikirim'); setShowModal(false); fetchData() }
    else toast.error('Gagal mengirim pengajuan')
  }

  const statusBadge: Record<string, string> = { pending: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger' }
  const statusLabel: Record<string, string> = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="page-title">Izin & Cuti</h1>
        <button onClick={() => setShowModal(true)} className="btn btn-primary btn-sm">
          <Plus className="w-3.5 h-3.5" /> Ajukan Izin/Cuti
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-gray-200">
        {([['all','Semua'],['pending',`Pending${pendingCount>0?` (${pendingCount})`:''}` ],['approved','Disetujui'],['rejected','Ditolak']] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center text-gray-400 py-8">Memuat data...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-gray-400 py-12">
          <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p>Tidak ada pengajuan izin</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(leave => (
            <div key={leave.id} className="card card-body">
              <div className="flex items-start gap-4">
                <div className="text-2xl flex-shrink-0 mt-0.5">{TYPE_ICONS[leave.type] || '📌'}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-gray-900">{leave.employee?.name || 'Unknown'}</div>
                      <div className="text-sm text-gray-500 mt-0.5">
                        {TYPE_LABELS[leave.type]} · {format(parseISO(leave.start_date), 'dd MMM', { locale: localeId })}
                        {leave.start_date !== leave.end_date && ` – ${format(parseISO(leave.end_date), 'dd MMM yyyy', { locale: localeId })}`}
                        {leave.start_date === leave.end_date && ` ${format(parseISO(leave.start_date), 'yyyy', { locale: localeId })}`}
                        {' '}<span className="font-medium">· {leave.total_days} hari</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1.5">{leave.reason}</p>
                      <div className="text-xs text-gray-400 mt-1">
                        Diajukan {format(parseISO(leave.created_at), 'dd MMM yyyy HH:mm', { locale: localeId })}
                        {leave.approved_at && ` · Diproses ${format(parseISO(leave.approved_at), 'dd MMM HH:mm', { locale: localeId })}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`badge ${statusBadge[leave.status]}`}>{statusLabel[leave.status]}</span>
                      {leave.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(leave)} className="btn btn-success btn-sm">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleReject(leave)} className="btn btn-danger btn-sm">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {leave.notes && (
                    <div className="mt-2 text-xs text-gray-500 bg-gray-50 rounded px-2 py-1.5">
                      Catatan: {leave.notes}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md fade-in">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold">Ajukan Izin / Cuti</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
            </div>
            <div className="p-6 space-y-3">
              <div><label className="label">Karyawan</label>
                <select className="select" value={form.employee_id} onChange={e => setForm(f => ({...f, employee_id: e.target.value}))}>
                  <option value="">-- Pilih Karyawan --</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.name} (saldo cuti: {e.leave_balance} hr)</option>)}
                </select>
              </div>
              <div><label className="label">Jenis Izin</label>
                <select className="select" value={form.type} onChange={e => setForm(f => ({...f, type: e.target.value}))}>
                  {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Mulai</label><input type="date" className="input" value={form.start_date} onChange={e => setForm(f => ({...f, start_date: e.target.value}))} /></div>
                <div><label className="label">Selesai</label><input type="date" className="input" value={form.end_date} min={form.start_date} onChange={e => setForm(f => ({...f, end_date: e.target.value}))} /></div>
              </div>
              {form.start_date && form.end_date && (
                <div className="flex items-center gap-1.5 text-sm text-blue-700 bg-blue-50 rounded px-3 py-2">
                  <Clock className="w-4 h-4" />
                  {differenceInDays(parseISO(form.end_date), parseISO(form.start_date)) + 1} hari
                </div>
              )}
              <div><label className="label">Alasan</label>
                <textarea className="input resize-none" rows={3} value={form.reason} onChange={e => setForm(f => ({...f, reason: e.target.value}))} placeholder="Jelaskan alasan izin/cuti..." />
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button onClick={() => setShowModal(false)} className="btn btn-ghost flex-1 justify-center">Batal</button>
              <button onClick={handleSubmit} disabled={saving} className="btn btn-primary flex-1 justify-center">
                {saving ? 'Mengirim...' : 'Kirim Pengajuan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
