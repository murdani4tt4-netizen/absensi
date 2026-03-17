import { useEffect, useState } from 'react'
import { Download, FileSpreadsheet, FileText, BarChart3, Loader2, Clock, LogOut } from 'lucide-react'
import { useAppStore } from '../store'
import supabase from '../lib/supabase'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { id as locId } from 'date-fns/locale'
import { Bar, Doughnut } from 'react-chartjs-2'
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js'
import { exportAttendanceToExcel, exportAttendanceToPDF } from '../lib/export'
import type { Attendance, Employee } from '../types'

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend)

export default function Reports() {
  const { company, employees, fetchEmployees } = useAppStore()
  const orgMode = useAppStore(s => s.orgMode())
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [groupFilter, setGroupFilter] = useState('all')
  const [loading, setLoading] = useState(false)
  const [attendances, setAttendances] = useState<Attendance[]>([])

  useEffect(() => { fetchEmployees() }, [company])

  const fetchData = async () => {
    if (!company) return
    setLoading(true)
    const from = format(startOfMonth(new Date(month+'-01')), 'yyyy-MM-dd')
    const to = format(endOfMonth(new Date(month+'-01')), 'yyyy-MM-dd')
    const { data } = await supabase.from('attendances')
      .select('*, employee:employees(*)')
      .eq('company_id', company.id).gte('date', from).lte('date', to)
      .order('date', { ascending: false })
    setAttendances((data||[]) as Attendance[])
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [month, company])

  const groups = [...new Set(employees.map(e=>e.department).filter(Boolean))]
  const filtered = groupFilter==='all' ? attendances : attendances.filter(a=>(a.employee as Employee)?.department===groupFilter)

  const totalHadir = filtered.filter(a=>a.status==='present'||a.status==='late').length
  const totalTerlambat = filtered.filter(a=>a.status==='late').length
  const totalAbsen = filtered.filter(a=>a.status==='absent'||a.status==='alpha').length
  const totalIzin = filtered.filter(a=>a.status==='leave').length
  const totalCheckOut = filtered.filter(a=>a.check_out).length
  const totalPulangAwal = filtered.filter(a=>a.early_leave_minutes>0).length
  const totalLembur = filtered.filter(a=>a.overtime_minutes>0).length
  const avgLate = totalTerlambat>0 ? Math.round(filtered.filter(a=>a.status==='late').reduce((s,a)=>s+a.late_minutes,0)/totalTerlambat) : 0

  const empSummary = employees.filter(e=>groupFilter==='all'||e.department===groupFilter).map(emp => {
    const recs = filtered.filter(a=>a.employee_id===emp.id)
    const hadir = recs.filter(a=>a.status==='present'||a.status==='late').length
    const terlambat = recs.filter(a=>a.status==='late').length
    const absen = recs.filter(a=>a.status==='absent'||a.status==='alpha').length
    const izin = recs.filter(a=>a.status==='leave').length
    const sudahPulang = recs.filter(a=>a.check_out).length
    const pulangAwal = recs.filter(a=>a.early_leave_minutes>0).length
    const lembur = recs.reduce((s,a)=>s+(a.overtime_minutes||0), 0)
    return { emp, hadir, terlambat, absen, izin, sudahPulang, pulangAwal, lembur }
  }).filter(s=>s.hadir+s.absen+s.izin>0)

  const monthLabel = format(new Date(month+'-01'), 'MMMM yyyy', { locale: locId })

  return (
    <div>
      {/* Filters */}
      <div className="card card-body mb-4">
        <div className="flex flex-wrap items-end gap-3">
          <div><label className="label">Periode</label><input type="month" className="input" value={month} onChange={e=>setMonth(e.target.value)}/></div>
          <div><label className="label">{orgMode.groupLabel}</label>
            <select className="select" value={groupFilter} onChange={e=>setGroupFilter(e.target.value)}>
              <option value="all">Semua</option>
              {groups.map(g=><option key={g}>{g}</option>)}
            </select>
          </div>
          <button onClick={fetchData} disabled={loading} className="btn btn-primary">
            {loading ? <Loader2 size={14} className="animate-spin"/> : <BarChart3 size={14}/>} Tampilkan
          </button>
          <div className="ml-auto flex gap-2">
            <button onClick={() => exportAttendanceToExcel(filtered, employees, monthLabel)} className="btn btn-ghost btn-sm"><FileSpreadsheet size={13}/> Excel</button>
            <button onClick={() => exportAttendanceToPDF(filtered, employees, monthLabel, company?.name||'')} className="btn btn-ghost btn-sm"><FileText size={13}/> PDF</button>
          </div>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2 mb-4">
        {[
          { l:'Hadir', v:totalHadir, c:'text-green-600' },
          { l:'Terlambat', v:totalTerlambat, c:'text-amber-600' },
          { l:'Tidak Hadir', v:totalAbsen, c:'text-red-600' },
          { l:'Izin/Cuti', v:totalIzin, c:'text-blue-600' },
          { l:'Sudah Pulang', v:totalCheckOut, c:'text-purple-600' },
          { l:'Pulang Awal', v:totalPulangAwal, c:'text-orange-600' },
          { l:'Lembur', v:totalLembur, c:'text-indigo-600' },
          { l:'Rata-rata Terlambat', v:`${avgLate}m`, c:'text-gray-700' },
        ].map(s=>(
          <div key={s.l} className="stat-card">
            <div className="text-[10px] text-gray-400 uppercase tracking-wide leading-tight mb-1">{s.l}</div>
            <div className={`text-xl font-bold ${s.c}`}>{s.v}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <div className="card card-body lg:col-span-2">
          <h3 className="font-semibold text-sm text-gray-700 mb-4">Masuk vs Pulang per {orgMode.groupLabel}</h3>
          <Bar data={{
            labels: groups.length ? groups : ['(Semua)'],
            datasets: [
              { label: orgMode.sessionLabels[0], data: (groups.length?groups:['(Semua)']).map(g => filtered.filter(a=>(a.employee as Employee)?.department===g&&(a.status==='present'||a.status==='late')).length), backgroundColor:'rgba(26,122,69,0.75)', borderRadius:4 },
              { label: orgMode.sessionLabels[1], data: (groups.length?groups:['(Semua)']).map(g => filtered.filter(a=>(a.employee as Employee)?.department===g&&a.check_out).length), backgroundColor:'rgba(109,40,217,0.65)', borderRadius:4 },
              { label:'Terlambat', data: (groups.length?groups:['(Semua)']).map(g => filtered.filter(a=>(a.employee as Employee)?.department===g&&a.status==='late').length), backgroundColor:'rgba(179,92,0,0.65)', borderRadius:4 },
            ]
          }} options={{ responsive:true, plugins:{ legend:{ position:'bottom' } }, scales:{ y:{ beginAtZero:true } } }}/>
        </div>
        <div className="card card-body">
          <h3 className="font-semibold text-sm text-gray-700 mb-4">Distribusi Status</h3>
          <Doughnut data={{
            labels:[orgMode.sessionLabels[0],'Terlambat','Tidak Hadir','Izin','Sudah Pulang'],
            datasets:[{ data:[totalHadir-totalTerlambat, totalTerlambat, totalAbsen, totalIzin, totalCheckOut], backgroundColor:['#1a7a45','#b35c00','#a32d2d','#1a5fad','#7c3aed'], borderWidth:0 }]
          }} options={{ responsive:true, plugins:{ legend:{ position:'bottom', labels:{ font:{ size:10 } } } } }}/>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <h3 className="font-semibold text-sm text-gray-700">Rekap Per {orgMode.memberLabel} — {monthLabel}</h3>
          <button onClick={() => exportAttendanceToExcel(filtered, employees, monthLabel)} className="btn btn-ghost btn-sm"><Download size={13}/></button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {[orgMode.memberLabel, orgMode.groupLabel, 'Masuk','Terlambat','Tidak Hadir','Izin','Pulang','Pulang Awal','Lembur','%'].map(h=>(
                  <th key={h} className="text-left px-3 py-3 text-xs text-gray-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {empSummary.length===0 ? (
                <tr><td colSpan={10} className="text-center py-10 text-gray-400 text-sm">{loading?'Memuat...':'Belum ada data'}</td></tr>
              ) : empSummary.map(({ emp, hadir, terlambat, absen, izin, sudahPulang, pulangAwal, lembur }) => {
                const total = hadir+absen+izin
                const pct = total>0 ? Math.round((hadir/total)*100) : 0
                return (
                  <tr key={emp.id} className="hover:bg-gray-50/50">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold">{emp.name.charAt(0)}</div>
                        <span className="font-medium text-gray-800 text-xs">{emp.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3"><span className="badge badge-gray text-[10px]">{emp.department||'—'}</span></td>
                    <td className="px-3 py-3"><span className="badge badge-success">{hadir}</span></td>
                    <td className="px-3 py-3 text-amber-600 text-xs">{terlambat}</td>
                    <td className="px-3 py-3 text-red-600 text-xs">{absen}</td>
                    <td className="px-3 py-3 text-blue-600 text-xs">{izin}</td>
                    <td className="px-3 py-3 text-purple-600 text-xs">{sudahPulang}</td>
                    <td className="px-3 py-3 text-orange-600 text-xs">{pulangAwal}</td>
                    <td className="px-3 py-3 text-indigo-600 text-xs">{Math.round(lembur/60)}j</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="w-10 bg-gray-100 rounded-full h-1.5">
                          <div className={`h-1.5 rounded-full ${pct>=80?'bg-green-500':pct>=60?'bg-amber-500':'bg-red-500'}`} style={{width:`${pct}%`}}/>
                        </div>
                        <span className={`text-xs font-medium ${pct>=80?'text-green-600':pct>=60?'text-amber-600':'text-red-600'}`}>{pct}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
