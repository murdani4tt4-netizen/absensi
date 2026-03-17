import { useState, useEffect } from 'react'
import { Bell, BellOff, CheckCheck, Clock, AlertTriangle, Info } from 'lucide-react'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'

interface Notif {
  id: string
  type: 'warning' | 'info' | 'success' | 'danger'
  title: string
  body: string
  time: Date
  read: boolean
}

const DEMO_NOTIFS: Notif[] = [
  { id:'1', type:'danger', title:'3 karyawan belum absen', body:'Anita Rahma, Doni Kusuma, dan Fitri Nurul belum check-in hingga pukul 09:30.', time:new Date(Date.now()-8*60000), read:false },
  { id:'2', type:'warning', title:'8 karyawan terlambat hari ini', body:'Rata-rata keterlambatan 14 menit. Departemen Marketing memiliki keterlambatan tertinggi.', time:new Date(Date.now()-35*60000), read:false },
  { id:'3', type:'info', title:'Pengajuan cuti baru — Budi Santoso', body:'Cuti Tahunan 25–29 Mar 2026 (5 hari). Menunggu persetujuan Anda.', time:new Date(Date.now()-60*60000), read:false },
  { id:'4', type:'warning', title:'Device baru terdeteksi', body:'iPhone 14 Pro terdeteksi untuk Sari Dewi. Menunggu konfirmasi admin.', time:new Date(Date.now()-3*3600000), read:true },
  { id:'5', type:'success', title:'Izin Reza Firmansyah disetujui', body:'Izin sakit 5–11 Mar 2026 telah disetujui. Karyawan diberitahu otomatis.', time:new Date(Date.now()-5*3600000), read:true },
  { id:'6', type:'info', title:'Rekap mingguan tersedia', body:'Rekap absensi minggu ke-11 sudah bisa diunduh di menu Laporan.', time:new Date(Date.now()-24*3600000), read:true },
]

export default function Notifications() {
  const [notifs, setNotifs] = useState<Notif[]>(DEMO_NOTIFS)
  const unreadCount = notifs.filter(n => !n.read).length

  const markAll = () => setNotifs(n => n.map(x => ({ ...x, read: true })))
  const markOne = (id: string) => setNotifs(n => n.map(x => x.id === id ? { ...x, read: true } : x))

  const iconMap = {
    warning: <AlertTriangle className="w-4 h-4 text-amber-500" />,
    info: <Info className="w-4 h-4 text-blue-500" />,
    success: <CheckCheck className="w-4 h-4 text-green-500" />,
    danger: <Bell className="w-4 h-4 text-red-500" />,
  }
  const bgMap = { warning:'bg-amber-50', info:'bg-blue-50', success:'bg-green-50', danger:'bg-red-50' }

  function timeAgo(d: Date) {
    const mins = Math.floor((Date.now() - d.getTime()) / 60000)
    if (mins < 60) return `${mins} menit lalu`
    if (mins < 1440) return `${Math.floor(mins/60)} jam lalu`
    return format(d, 'dd MMM HH:mm', { locale: localeId })
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="page-title">Notifikasi</h1>
          {unreadCount > 0 && <p className="text-sm text-gray-500 mt-0.5">{unreadCount} belum dibaca</p>}
        </div>
        {unreadCount > 0 && (
          <button onClick={markAll} className="btn btn-ghost btn-sm">
            <CheckCheck className="w-3.5 h-3.5" /> Tandai Semua Dibaca
          </button>
        )}
      </div>

      {notifs.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <BellOff className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Tidak ada notifikasi</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map(n => (
            <div key={n.id} onClick={() => markOne(n.id)}
              className={`card card-body cursor-pointer transition-all hover:shadow-md ${!n.read ? bgMap[n.type] : ''}`}>
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg flex-shrink-0 ${bgMap[n.type].replace('50','100')}`}>
                  {iconMap[n.type]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`text-sm font-medium ${!n.read ? 'text-gray-900' : 'text-gray-700'}`}>
                      {n.title}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {!n.read && <span className="w-2 h-2 bg-blue-500 rounded-full" />}
                      <span className="text-xs text-gray-400 whitespace-nowrap">{timeAgo(n.time)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{n.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Push notification setup */}
      <div className="card card-body mt-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <Bell className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <div className="font-medium text-sm text-gray-900">Push Notification Browser</div>
            <div className="text-xs text-gray-500 mt-0.5">Aktifkan untuk mendapat notifikasi realtime di browser</div>
          </div>
          <button onClick={async () => {
            if ('Notification' in window) {
              const perm = await Notification.requestPermission()
              if (perm === 'granted') {
                new Notification('AbsensiKu Pro', { body: 'Notifikasi browser berhasil diaktifkan!', icon: '/favicon.svg' })
              }
            }
          }} className="btn btn-primary btn-sm">
            Aktifkan
          </button>
        </div>
      </div>
    </div>
  )
}
