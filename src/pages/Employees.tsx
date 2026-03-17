import { useEffect, useState } from 'react'
import { Plus, Search, Download, Edit, Trash2, QrCode, Loader2, X, RefreshCw, Smartphone } from 'lucide-react'
import { useAppStore } from '../store'
import supabase from '../lib/supabase'
import { generateEmployeeQRCard } from '../lib/qr'
import { exportEmployeesToExcel } from '../lib/export'
import type { Employee } from '../types'
import toast from 'react-hot-toast'

const EMPTY: Partial<Employee> = { name:'', nik:'', position:'', department:'', phone:'', email:'', status:'active', leave_balance:12 }

export default function Employees() {
  const { company, employees, fetchEmployees } = useAppStore()
  const orgMode = useAppStore((s) => s.orgMode())
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modal, setModal] = useState<'add'|'edit'|'qr'|'device'|null>(null)
  const [editing, setEditing] = useState<Partial<Employee>>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [qrEmployee, setQrEmployee] = useState<Employee|null>(null)
  const [qrImage, setQrImage] = useState('')
  const [deviceEmployee, setDeviceEmployee] = useState<Employee|null>(null)
  const [page, setPage] = useState(1)
  const PAGE = 10

  useEffect(() => { fetchEmployees() }, [company])

  const groups = [...new Set(employees.map(e => e.department).filter(Boolean))]

  const filtered = employees.filter(e => {
    const s = e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.nik.includes(search) || e.department.toLowerCase().includes(search.toLowerCase()) ||
      e.position.toLowerCase().includes(search.toLowerCase())
    const g = groupFilter==='all' || e.department===groupFilter
    const st = statusFilter==='all' || e.status===statusFilter
    return s && g && st
  })
  const paginated = filtered.slice((page-1)*PAGE, page*PAGE)
  const totalPages = Math.ceil(filtered.length/PAGE)

  const saveEmployee = async () => {
    if (!editing.name || !editing.nik) { toast.error('Nama dan ID wajib diisi'); return }
    if (!company) return
    setSaving(true)
    if (editing.id) {
      const { error } = await supabase.from('employees').update({
        name:editing.name, nik:editing.nik, position:editing.position,
        department:editing.department, phone:editing.phone, email:editing.email,
        status:editing.status, leave_balance:editing.leave_balance,
        parent_name:editing.parent_name, parent_phone:editing.parent_phone,
        address:editing.address, birth_date:editing.birth_date, shift:editing.shift,
      }).eq('id', editing.id)
      if (error) toast.error(error.message); else toast.success('Data diperbarui')
    } else {
      const { error } = await supabase.from('employees').insert({
        company_id:company.id, name:editing.name, nik:editing.nik,
        position:editing.position, department:editing.department,
        phone:editing.phone, email:editing.email, status:editing.status,
        leave_balance:editing.leave_balance||12, registered_devices:[],
        work_schedule:{days:[1,2,3,4,5]}, shift:editing.shift||null,
      })
      if (error) toast.error(error.message); else toast.success(`${orgMode.memberLabel} berhasil ditambahkan`)
    }
    setSaving(false)
    setModal(null)
    fetchEmployees()
  }

  const deleteEmployee = async (emp: Employee) => {
    if (!confirm(`Hapus "${emp.name}"? Data absensi ikut terhapus.`)) return
    const { error } = await supabase.from('employees').delete().eq('id', emp.id)
    if (error) toast.error(error.message); else { toast.success('Dihapus'); fetchEmployees() }
  }

  const showQR = async (emp: Employee) => {
    setQrEmployee(emp); setModal('qr'); setQrImage('')
    const img = await generateEmployeeQRCard(emp)
    setQrImage(img)
  }

  const removeDevice = async (emp: Employee, deviceId: string) => {
    const updated = (emp.registered_devices||[]).filter(d => d.id !== deviceId)
    const { error } = await supabase.from('employees').update({ registered_devices: updated }).eq('id', emp.id)
    if (error) { toast.error(error.message); return }
    toast.success('Device dihapus')
    fetchEmployees()
    setDeviceEmployee({ ...emp, registered_devices: updated })
  }

  const statusBadge = (s: string) =>
    s==='active' ? <span className="badge badge-success">Aktif</span>
    : s==='on_leave' ? <span className="badge badge-warning">Cuti</span>
    : <span className="badge badge-danger">Nonaktif</span>

  const isSchool = company?.org_mode==='school'
  const isHospital = company?.org_mode==='hospital'

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
          <input className="input pl-9" placeholder={`Cari ${orgMode.memberLabel}, ${orgMode.groupLabel}...`} value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}/>
        </div>
        <select className="select w-auto" value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
          <option value="all">Semua {orgMode.groupLabel}</option>
          {groups.map(g => <option key={g}>{g}</option>)}
        </select>
        <select className="select w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
          <option value="on_leave">Cuti</option>
        </select>
        <button onClick={() => exportEmployeesToExcel(employees)} className="btn btn-ghost btn-sm"><Download size={13}/></button>
        <button onClick={fetchEmployees} className="btn btn-ghost btn-sm"><RefreshCw size={13}/></button>
        <button onClick={() => { setEditing(EMPTY); setModal('add') }} className="btn btn-primary btn-sm">
          <Plus size={13}/> Tambah {orgMode.memberLabel}
        </button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">{orgMode.memberLabel}</th>
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">{orgMode.subGroupLabel}</th>
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide hidden md:table-cell">{orgMode.groupLabel}</th>
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide hidden md:table-cell">Peran / Jabatan</th>
                {isHospital && <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">Shift</th>}
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">Device</th>
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs text-gray-400 uppercase tracking-wide">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginated.length===0 ? (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400 text-sm">Tidak ada {orgMode.memberLabel} ditemukan</td></tr>
              ) : paginated.map(emp => (
                <tr key={emp.id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">{emp.name.charAt(0)}</div>
                      <div><div className="font-medium text-gray-800">{emp.name}</div><div className="text-xs text-gray-400">{emp.email||emp.phone||'—'}</div></div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs font-mono">{emp.nik}</td>
                  <td className="px-4 py-3 hidden md:table-cell"><span className="badge badge-gray">{emp.department||'—'}</span></td>
                  <td className="px-4 py-3 text-gray-600 hidden md:table-cell">{emp.position||'—'}</td>
                  {isHospital && <td className="px-4 py-3"><span className="badge badge-info">{emp.shift||'Pagi'}</span></td>}
                  <td className="px-4 py-3">
                    <button onClick={() => { setDeviceEmployee(emp); setModal('device') }}
                      className={`badge hover:opacity-80 cursor-pointer ${(emp.registered_devices?.length||0)>0 ? 'badge-success' : 'badge-danger'}`}>
                      {emp.registered_devices?.length||0} device
                    </button>
                  </td>
                  <td className="px-4 py-3">{statusBadge(emp.status)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => showQR(emp)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="QR Card"><QrCode size={14}/></button>
                      <button onClick={() => { setEditing(emp); setModal('edit') }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit"><Edit size={14}/></button>
                      <button onClick={() => deleteEmployee(emp)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg" title="Hapus"><Trash2 size={14}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-gray-50 flex items-center justify-between">
          <span className="text-xs text-gray-400">{filtered.length} {orgMode.memberLabel}</span>
          <div className="flex gap-1">
            <button onClick={() => setPage(Math.max(1,page-1))} disabled={page===1} className="btn btn-ghost btn-sm">←</button>
            {Array.from({length:Math.min(5,totalPages)},(_,i)=>i+1).map(p=>(
              <button key={p} onClick={()=>setPage(p)} className={`btn btn-sm ${page===p?'btn-primary':'btn-ghost'}`}>{p}</button>
            ))}
            <button onClick={() => setPage(Math.min(totalPages,page+1))} disabled={page===totalPages} className="btn btn-ghost btn-sm">→</button>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(modal==='add'||modal==='edit') && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl fade-in max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">{modal==='add' ? `Tambah ${orgMode.memberLabel}` : `Edit ${orgMode.memberLabel}`}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"><X size={18}/></button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Nama Lengkap *</label><input className="input" value={editing.name||''} onChange={e=>setEditing({...editing,name:e.target.value})}/></div>
                <div><label className="label">{orgMode.subGroupLabel} *</label><input className="input" placeholder="NIS/NIM/NIK..." value={editing.nik||''} onChange={e=>setEditing({...editing,nik:e.target.value})}/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Peran / Jabatan</label>
                  <select className="select" value={editing.position||''} onChange={e=>setEditing({...editing,position:e.target.value})}>
                    <option value="">Pilih...</option>
                    {orgMode.roleOptions.map(r=><option key={r}>{r}</option>)}
                  </select>
                </div>
                <div><label className="label">{orgMode.groupLabel}</label><input className="input" placeholder={`Nama ${orgMode.groupLabel}`} value={editing.department||''} onChange={e=>setEditing({...editing,department:e.target.value})}/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Email</label><input className="input" type="email" value={editing.email||''} onChange={e=>setEditing({...editing,email:e.target.value})}/></div>
                <div><label className="label">No. HP</label><input className="input" value={editing.phone||''} onChange={e=>setEditing({...editing,phone:e.target.value})}/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Status</label>
                  <select className="select" value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as Employee['status']})}>
                    <option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="on_leave">Cuti</option>
                  </select>
                </div>
                {company?.org_mode==='hospital' && (
                  <div><label className="label">Shift</label>
                    <select className="select" value={editing.shift||'Pagi'} onChange={e=>setEditing({...editing,shift:e.target.value})}>
                      <option>Pagi</option><option>Siang</option><option>Malam</option>
                    </select>
                  </div>
                )}
                {(company?.org_mode==='office'||company?.org_mode==='military') && (
                  <div><label className="label">Saldo Cuti (hari)</label><input className="input" type="number" value={editing.leave_balance||12} onChange={e=>setEditing({...editing,leave_balance:+e.target.value})}/></div>
                )}
              </div>
              {/* School extra */}
              {company?.org_mode==='school' && (
                <>
                  <div className="border-t pt-3 text-xs font-medium text-gray-400 uppercase tracking-wide">Data Orang Tua / Wali</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="label">Nama Orang Tua</label><input className="input" value={editing.parent_name||''} onChange={e=>setEditing({...editing,parent_name:e.target.value})}/></div>
                    <div><label className="label">HP Orang Tua</label><input className="input" value={editing.parent_phone||''} onChange={e=>setEditing({...editing,parent_phone:e.target.value})}/></div>
                  </div>
                </>
              )}
              <div><label className="label">Alamat</label><textarea className="input resize-none" rows={2} value={editing.address||''} onChange={e=>setEditing({...editing,address:e.target.value})}/></div>
              <div><label className="label">Tanggal Lahir</label><input type="date" className="input" value={editing.birth_date||''} onChange={e=>setEditing({...editing,birth_date:e.target.value})}/></div>
            </div>
            <div className="flex gap-3 p-5 border-t border-gray-100">
              <button onClick={() => setModal(null)} className="btn btn-ghost flex-1 justify-center">Batal</button>
              <button onClick={saveEmployee} disabled={saving} className="btn btn-primary flex-1 justify-center" style={{flex:2}}>
                {saving ? <Loader2 size={15} className="animate-spin"/> : `Simpan ${orgMode.memberLabel}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {modal==='qr' && qrEmployee && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-xs shadow-2xl fade-in text-center">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-sm text-gray-800">QR Card — {qrEmployee.name}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"><X size={18}/></button>
            </div>
            <div className="p-5">
              {!qrImage ? <div className="h-40 flex items-center justify-center text-gray-400"><Loader2 size={24} className="animate-spin"/></div>
              : <img src={qrImage} alt="QR" className="w-full rounded-xl border border-gray-100"/>}
            </div>
            <div className="p-5 pt-0 flex gap-3">
              <button onClick={() => setModal(null)} className="btn btn-ghost flex-1 justify-center">Tutup</button>
              <button onClick={() => { if(!qrImage||!qrEmployee) return; const a=document.createElement('a');a.href=qrImage;a.download=`QR_${qrEmployee.name}.png`;a.click() }} disabled={!qrImage} className="btn btn-primary flex-1 justify-center">
                <Download size={13}/> Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Device Modal */}
      {modal==='device' && deviceEmployee && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl fade-in">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div className="flex items-center gap-2"><Smartphone size={16} className="text-blue-600"/><h2 className="font-semibold text-sm text-gray-800">Device — {deviceEmployee.name}</h2></div>
              <button onClick={() => setModal(null)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"><X size={18}/></button>
            </div>
            <div className="p-5">
              {(deviceEmployee.registered_devices||[]).length===0
                ? <div className="text-center text-gray-400 text-sm py-4">Belum ada device terdaftar</div>
                : (deviceEmployee.registered_devices||[]).map(d => (
                  <div key={d.id} className="flex items-center gap-3 py-3 border-b border-gray-50">
                    <Smartphone size={15} className="text-gray-400"/>
                    <div className="flex-1">
                      <div className="text-sm font-medium text-gray-700">{d.name}</div>
                      <div className="text-xs text-gray-400 font-mono">{d.id}</div>
                      <div className="text-xs text-gray-400">{new Date(d.registered_at).toLocaleDateString('id')}</div>
                    </div>
                    <button onClick={() => removeDevice(deviceEmployee, d.id)} className="btn btn-danger btn-sm">Hapus</button>
                  </div>
                ))
              }
              <div className="mt-3 text-xs text-gray-400 bg-gray-50 p-3 rounded-lg">
                Maks 2 device per {orgMode.memberLabel}. Hapus device lama jika HP hilang/ganti.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
