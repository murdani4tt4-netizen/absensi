import { useEffect, useState } from 'react'
import { CheckCircle, Clock, XCircle, CalendarX, LogOut, RefreshCw, TrendingUp, Users } from 'lucide-react'
import { useAppStore } from '../store'
import supabase from '../lib/supabase'
import { format, subDays } from 'date-fns'
import { id as locId } from 'date-fns/locale'
import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

export default function Dashboard() {
  const { company, dashboardStats, attendances, employees, fetchTodayAttendances, fetchDashboardStats, fetchEmployees } = useAppStore()
  const orgMode = useAppStore((s) => s.orgMode())
  const [weekData, setWeekData] = useState<{ hadir: number[]; pulang: number[] }>({ hadir: [], pulang: [] })
  const [loading, setLoading] = useState(false)
  const today = format(new Date(), 'EEEE, dd MMMM yyyy', { locale: locId })

  const refresh = async () => {
    setLoading(true)
    await Promise.all([fetchTodayAttendances(), fetchDashboardStats(), fetchEmployees()])
    setLoading(false)
  }

  useEffect(() => {
    refresh()
    const channel = supabase.channel('dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendances' }, () => refresh())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [company])

  useEffect(() => {
    if (!company) return
    const fetchWeek = async () => {
      const days = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), 6 - i), 'yyyy-MM-dd'))
      const results = await Promise.all(days.map(async (d) => {
        const { data } = await supabase.from('attendances').select('status, check_out')
          .eq('company_id', company.id).eq('date', d)
        const hadir = (data || []).filter(a => a.status === 'present' || a.status === 'late').length
        const pulang = (data || []).filter(a => a.check_out).length
        return { hadir, pulang }
      }))
      setWeekData({ hadir: results.map(r => r.hadir), pulang: results.map(r => r.pulang) })
    }
    fetchWeek()
  }, [company])

  const dayLabels = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), 6 - i), 'EEE', { locale: locId }))

  const recentIn = attendances.filter(a => a.check_in).sort((a, b) => new Date(b.check_in!).getTime() - new Date(a.check_in!).getTime()).slice(0, 5)
  const recentOut = attendances.filter(a => a.check_out).sort((a, b) => new Date(b.check_out!).getTime() - new Date(a.check_out!).getTime()).slice(0, 5)
  const notYetAbsen = employees.filter(e => e.status === 'active' && !attendances.find(a => a.employee_id === e.id)).slice(0, 8)
  const stillInside = attendances.filter(a => a.check_in && !a.check_out)

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-xs text-gray-400">{today}</div>
          <div className="text-xs text-blue-600 font-medium mt-0.5">{orgMode.emoji} Mode: {orgMode.label}</div>
        </div>
        <button onClick={refresh} disabled={loading} className="btn btn-ghost btn-sm">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''}/> Refresh
        </button>
      </div>

      {/* Stat Cards — 6 cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {[
          { icon: CheckCircle, label: orgMode.sessionLabels[0], val: dashboardStats.hadir, color: 'green', sub: `dari ${dashboardStats.total}` },
          { icon: Clock, label: 'Terlambat', val: dashboardStats.terlambat, color: 'amber', sub: 'hari ini' },
          { icon: XCircle, label: 'Tidak Hadir', val: dashboardStats.absen, color: 'red', sub: 'alfa/absen' },
          { icon: CalendarX, label: 'Izin/Cuti', val: dashboardStats.izin, color: 'blue', sub: 'disetujui' },
          { icon: LogOut, label: orgMode.sessionLabels[1], val: dashboardStats.sudahPulang, color: 'purple', sub: 'sudah pulang' },
          { icon: Users, label: 'Masih Di Dalam', val: dashboardStats.belumPulang, color: 'teal', sub: 'belum pulang' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className={`w-7 h-7 rounded-lg bg-${s.color}-100 flex items-center justify-center mb-2`}>
              <s.icon size={14} className={`text-${s.color}-600`}/>
            </div>
            <div className={`text-2xl font-bold text-${s.color}-600 leading-none`}>{s.val}</div>
            <div className="text-xs font-medium text-gray-600 mt-1 leading-tight">{s.label}</div>
            <div className="text-[10px] text-gray-400">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Chart + Live Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div className="card card-body">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={15} className="text-blue-600"/>
            <h3 className="font-semibold text-sm text-gray-700">Kehadiran & Kepulangan 7 Hari</h3>
          </div>
          <Bar data={{
            labels: dayLabels,
            datasets: [
              { label: orgMode.sessionLabels[0], data: weekData.hadir, backgroundColor: 'rgba(26,122,69,0.75)', borderRadius: 5 },
              { label: orgMode.sessionLabels[1], data: weekData.pulang, backgroundColor: 'rgba(79,70,229,0.65)', borderRadius: 5 },
            ]
          }} options={{
            responsive: true,
            plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } },
            scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' }, ticks: { font: { size: 10 } } }, x: { grid: { display: false }, ticks: { font: { size: 10 } } } }
          }}/>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"/>Aktivitas Hari Ini
            </div>
          </div>
          <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
            {recentIn.map(a => (
              <div key={`in-${a.id}`} className="flex items-center gap-3 px-4 py-2.5">
                <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0"/>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{(a.employee as any)?.name || '—'}</div>
                  <div className="text-xs text-gray-400">{orgMode.sessionLabels[0]} · {a.check_in ? format(new Date(a.check_in),'HH:mm') : '-'}</div>
                </div>
                <span className={`badge text-[10px] ${a.status==='late' ? 'badge-warning' : 'badge-success'}`}>{a.status==='late' ? `+${a.late_minutes}m` : 'Tepat'}</span>
              </div>
            ))}
            {recentOut.map(a => (
              <div key={`out-${a.id}`} className="flex items-center gap-3 px-4 py-2.5">
                <div className="w-2 h-2 rounded-full bg-purple-400 flex-shrink-0"/>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{(a.employee as any)?.name || '—'}</div>
                  <div className="text-xs text-gray-400">{orgMode.sessionLabels[1]} · {a.check_out ? format(new Date(a.check_out),'HH:mm') : '-'}</div>
                </div>
                {a.early_leave_minutes > 0 && <span className="badge badge-warning text-[10px]">-{a.early_leave_minutes}m</span>}
                {a.overtime_minutes > 0 && <span className="badge badge-info text-[10px]">+{a.overtime_minutes}m</span>}
              </div>
            ))}
            {recentIn.length === 0 && recentOut.length === 0 && (
              <div className="p-6 text-center text-gray-400 text-sm">Belum ada aktivitas</div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Still inside */}
        <div className="card card-body">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Users size={13}/> Masih Di Dalam ({stillInside.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {stillInside.slice(0, 10).map(a => (
              <div key={a.id} className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-xl px-3 py-1.5">
                <div className="w-6 h-6 rounded-full bg-green-200 text-green-700 flex items-center justify-center text-[10px] font-bold">
                  {(a.employee as any)?.name?.charAt(0) || '?'}
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-700">{(a.employee as any)?.name || '—'}</div>
                  <div className="text-[10px] text-gray-400">Masuk {a.check_in ? format(new Date(a.check_in),'HH:mm') : '-'}</div>
                </div>
              </div>
            ))}
            {stillInside.length === 0 && <span className="text-sm text-gray-400">—</span>}
          </div>
        </div>

        {/* Not yet present */}
        <div className="card card-body">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3 flex items-center gap-2">
            <XCircle size={13} className="text-red-400"/> Belum Absen ({notYetAbsen.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {notYetAbsen.map(emp => (
              <div key={emp.id} className="flex items-center gap-2 bg-red-50 border border-red-100 rounded-xl px-3 py-1.5">
                <div className="w-6 h-6 rounded-full bg-red-200 text-red-700 flex items-center justify-center text-[10px] font-bold">{emp.name.charAt(0)}</div>
                <div>
                  <div className="text-xs font-medium text-gray-700">{emp.name}</div>
                  <div className="text-[10px] text-gray-400">{emp.department}</div>
                </div>
              </div>
            ))}
            {notYetAbsen.length === 0 && <span className="text-sm text-green-600 font-medium">✓ Semua sudah absen!</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
