import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Company, Employee, Attendance, Leave, License, DashboardStats, OrgMode } from '../types'
import { ORG_MODES } from '../types'
import supabase from '../lib/supabase'

interface AppState {
  license: License | null
  company: Company | null
  isLicenseValid: boolean
  isOwnerMode: boolean
  employees: Employee[]
  attendances: Attendance[]
  leaves: Leave[]
  dashboardStats: DashboardStats
  loading: boolean

  setLicense: (l: License | null) => void
  setCompany: (c: Company | null) => void
  setLicenseValid: (v: boolean) => void
  setOwnerMode: (v: boolean) => void

  // Computed: current org mode config
  orgMode: () => ReturnType<typeof import('../types').ORG_MODES['office']['mode']> extends infer T ? typeof ORG_MODES[OrgMode] : never

  fetchCompany: () => Promise<void>
  fetchEmployees: () => Promise<void>
  fetchTodayAttendances: () => Promise<void>
  fetchLeaves: () => Promise<void>
  fetchDashboardStats: () => Promise<void>
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      license: null,
      company: null,
      isLicenseValid: false,
      isOwnerMode: false,
      employees: [],
      attendances: [],
      leaves: [],
      dashboardStats: { hadir: 0, terlambat: 0, absen: 0, izin: 0, sudahPulang: 0, belumPulang: 0, total: 0 },
      loading: false,

      setLicense: (license) => set({ license }),
      setCompany: (company) => set({ company }),
      setLicenseValid: (isLicenseValid) => set({ isLicenseValid }),
      setOwnerMode: (isOwnerMode) => set({ isOwnerMode }),

      orgMode: () => {
        const mode = get().company?.org_mode || 'office'
        return ORG_MODES[mode]
      },

      fetchCompany: async () => {
        const { data } = await supabase.from('companies').select('*').limit(1).single()
        if (data) set({ company: data as Company })
      },

      fetchEmployees: async () => {
        const company = get().company
        if (!company) return
        const { data } = await supabase
          .from('employees').select('*')
          .eq('company_id', company.id).order('name')
        if (data) set({ employees: data as Employee[] })
      },

      fetchTodayAttendances: async () => {
        const company = get().company
        if (!company) return
        const today = new Date().toISOString().split('T')[0]
        const { data } = await supabase
          .from('attendances')
          .select('*, employee:employees(*)')
          .eq('company_id', company.id).eq('date', today)
        if (data) set({ attendances: data as Attendance[] })
      },

      fetchLeaves: async () => {
        const company = get().company
        if (!company) return
        const { data } = await supabase
          .from('leaves').select('*, employee:employees(*)')
          .eq('company_id', company.id)
          .order('created_at', { ascending: false }).limit(100)
        if (data) set({ leaves: data as Leave[] })
      },

      fetchDashboardStats: async () => {
        const company = get().company
        if (!company) return
        const today = new Date().toISOString().split('T')[0]
        const { data: attData } = await supabase
          .from('attendances').select('status, check_out')
          .eq('company_id', company.id).eq('date', today)
        const { count: totalEmp } = await supabase
          .from('employees').select('*', { count: 'exact', head: true })
          .eq('company_id', company.id).eq('status', 'active')

        const stats: DashboardStats = {
          hadir: 0, terlambat: 0, absen: 0, izin: 0,
          sudahPulang: 0, belumPulang: 0, total: totalEmp || 0,
        }
        attData?.forEach((a) => {
          if (a.status === 'present') stats.hadir++
          else if (a.status === 'late') { stats.hadir++; stats.terlambat++ }
          else if (a.status === 'absent' || a.status === 'alpha') stats.absen++
          else if (a.status === 'leave') stats.izin++
          if (a.check_out) stats.sudahPulang++
          else if (a.status === 'present' || a.status === 'late') stats.belumPulang++
        })
        set({ dashboardStats: stats })
      },
    }),
    {
      name: 'absensiKu-store',
      partialize: (s) => ({ license: s.license, company: s.company, isLicenseValid: s.isLicenseValid }),
    }
  )
)
