import { ReactNode, useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, CheckSquare, Users, BarChart3, CalendarOff, Bell, Settings, Key, Menu, X, LogOut } from 'lucide-react'
import { useAppStore } from '../store'
import { format } from 'date-fns'
import { id as locId } from 'date-fns/locale'
import { clearLicense } from '../lib/license'

export default function Layout({ children }: { children: ReactNode }) {
  const { company, license } = useAppStore()
  const orgMode = useAppStore(s => s.orgMode())
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [now, setNow] = useState(new Date())
  const location = useLocation()

  useEffect(() => { const t = setInterval(()=>setNow(new Date()),30000); return ()=>clearInterval(t) }, [])
  useEffect(() => { if (window.innerWidth < 768) setSidebarOpen(false) }, [location])

  const NAV = [
    { to:'/dashboard', icon:LayoutDashboard, label:'Dashboard', section:'Utama' },
    { to:'/absen', icon:CheckSquare, label:'Absen Sekarang', section:'' },
    { to:'/karyawan', icon:Users, label:orgMode.memberLabel, section:'Manajemen' },
    { to:'/laporan', icon:BarChart3, label:'Laporan', section:'' },
    { to:'/izin', icon:CalendarOff, label:'Izin & Cuti', section:'' },
    { to:'/notifikasi', icon:Bell, label:'Notifikasi', section:'Sistem' },
    { to:'/pengaturan', icon:Settings, label:'Pengaturan', section:'' },
    { to:'/lisensi', icon:Key, label:'Lisensi', section:'' },
  ]

  const currentPage = NAV.find(n=>n.to===location.pathname)?.label || 'AbsensiKu Pro'

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <aside className={`flex flex-col bg-[#0d3d7a] text-white flex-shrink-0 transition-all duration-200 ${sidebarOpen?'w-56':'w-0 overflow-hidden'} md:w-56`}>
        <div className="px-4 py-5 border-b border-white/10">
          <div className="text-2xl mb-1">{orgMode.emoji}</div>
          <div className="font-bold text-base leading-tight">AbsensiKu Pro</div>
          <div className="text-xs text-white/40 mt-0.5">{orgMode.label}</div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3">
          {NAV.map(item=>(
            <div key={item.to}>
              {item.section && <div className="text-[10px] uppercase tracking-widest text-white/35 px-4 pt-4 pb-1">{item.section}</div>}
              <NavLink to={item.to} className={({isActive})=>`flex items-center gap-3 px-4 py-2.5 text-sm rounded-lg mx-2 transition-all ${isActive?'bg-white/15 text-white font-medium border-l-2 border-blue-400':'text-white/65 hover:bg-white/10 hover:text-white'}`}>
                <item.icon size={15}/>{item.label}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="px-4 py-3 border-t border-white/10">
          <div className="text-xs text-white/40 truncate">{company?.name||'Belum disetup'}</div>
          <div className="text-xs text-white/30 mt-0.5 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"/>
            {license?`${license.tier.toUpperCase()} Plan`:'Trial'}
          </div>
          {company?.org_mode==='school'&&company.academic_year&&(
            <div className="text-[10px] text-white/25 mt-0.5">TA {company.academic_year} · {company.semester}</div>
          )}
          <button onClick={()=>{clearLicense();window.location.reload()}} className="mt-2 text-xs text-white/30 hover:text-white/60 flex items-center gap-1">
            <LogOut size={11}/> Keluar / Reset
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-20 md:hidden" onClick={()=>setSidebarOpen(false)}/>}

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <header className="h-13 bg-white border-b border-gray-100 flex items-center justify-between px-4 flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <button onClick={()=>setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 md:hidden">
              {sidebarOpen?<X size={18}/>:<Menu size={18}/>}
            </button>
            <h1 className="font-semibold text-gray-800 text-base">{currentPage}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 hidden sm:block">{format(now,'EEEE, dd MMM yyyy · HH:mm',{locale:locId})}</span>
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold">AD</div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-5">{children}</main>
      </div>
    </div>
  )
}
