// ═══════════════════════════════════════
// Mode Lingkungan Organisasi (Universal)
// ═══════════════════════════════════════
export type OrgMode = 'office' | 'school' | 'university' | 'hospital' | 'military' | 'custom'

export interface OrgModeConfig {
  mode: OrgMode
  label: string
  emoji: string
  memberLabel: string
  groupLabel: string
  subGroupLabel: string
  roleOptions: string[]
  leaveTypes: string[]
  scheduleType: 'daily' | 'session' | 'shift'
  hasCheckOut: boolean
  sessionLabels: string[]
}

export const ORG_MODES: Record<OrgMode, OrgModeConfig> = {
  office: {
    mode: 'office', label: 'Kantor / Perusahaan', emoji: '🏢',
    memberLabel: 'Karyawan', groupLabel: 'Departemen', subGroupLabel: 'Jabatan',
    roleOptions: ['Staff','Supervisor','Manager','Direktur','Kontrak','Magang'],
    leaveTypes: ['sick','annual','permission','wfh','other'],
    scheduleType: 'daily', hasCheckOut: true,
    sessionLabels: ['Masuk Kerja', 'Pulang Kerja'],
  },
  school: {
    mode: 'school', label: 'Sekolah (SD/SMP/SMA)', emoji: '🏫',
    memberLabel: 'Anggota', groupLabel: 'Kelas', subGroupLabel: 'NIS / NISN',
    roleOptions: ['Siswa','Guru','Guru BK','Kepala Sekolah','Tata Usaha','Penjaga Sekolah'],
    leaveTypes: ['sick','permission','other'],
    scheduleType: 'session', hasCheckOut: true,
    sessionLabels: ['Masuk Sekolah', 'Pulang Sekolah'],
  },
  university: {
    mode: 'university', label: 'Universitas / Kampus', emoji: '🎓',
    memberLabel: 'Anggota', groupLabel: 'Prodi / Fakultas', subGroupLabel: 'NIM / NIP',
    roleOptions: ['Mahasiswa','Dosen','Dosen Tetap','Dosen LB','Tenaga Kependidikan','Asisten'],
    leaveTypes: ['sick','permission','other'],
    scheduleType: 'session', hasCheckOut: false,
    sessionLabels: ['Hadir Kuliah', 'Selesai'],
  },
  hospital: {
    mode: 'hospital', label: 'Rumah Sakit / Klinik', emoji: '🏥',
    memberLabel: 'Tenaga Medis', groupLabel: 'Unit / Poli', subGroupLabel: 'Nomor SIP',
    roleOptions: ['Dokter Umum','Dokter Spesialis','Perawat','Bidan','Apoteker','Tenaga Admin','Security'],
    leaveTypes: ['sick','annual','permission','other'],
    scheduleType: 'shift', hasCheckOut: true,
    sessionLabels: ['Mulai Shift', 'Selesai Shift'],
  },
  military: {
    mode: 'military', label: 'Instansi / TNI / Polri', emoji: '🎖️',
    memberLabel: 'Personel', groupLabel: 'Satuan / Bidang', subGroupLabel: 'NRP / NIP',
    roleOptions: ['Tamtama','Bintara','Perwira','PNS','Honorer'],
    leaveTypes: ['sick','annual','permission','other'],
    scheduleType: 'daily', hasCheckOut: true,
    sessionLabels: ['Apel Pagi', 'Apel Sore'],
  },
  custom: {
    mode: 'custom', label: 'Komunitas / Organisasi Lain', emoji: '🏛️',
    memberLabel: 'Anggota', groupLabel: 'Divisi / Kelompok', subGroupLabel: 'ID Anggota',
    roleOptions: ['Anggota','Pengurus','Ketua','Sekretaris','Bendahara','Relawan'],
    leaveTypes: ['sick','permission','other'],
    scheduleType: 'daily', hasCheckOut: true,
    sessionLabels: ['Hadir', 'Pulang'],
  },
}

export interface ShiftConfig {
  name: string
  start: string
  end: string
  color: string
}

export interface Company {
  id: string
  name: string
  address: string
  logo_url: string
  lat: number
  lng: number
  radius_meters: number
  work_start: string
  work_end: string
  late_tolerance_minutes: number
  org_mode: OrgMode
  academic_year?: string
  semester?: string
  shift_config?: ShiftConfig[]
  created_at: string
}

export interface Employee {
  id: string
  company_id: string
  nik: string
  name: string
  position: string
  department: string
  phone: string
  email: string
  photo_url: string
  status: 'active' | 'inactive' | 'on_leave'
  qr_secret: string
  registered_devices: DeviceInfo[]
  work_schedule: WorkSchedule
  leave_balance: number
  parent_name?: string
  parent_phone?: string
  address?: string
  birth_date?: string
  shift?: string
  created_at: string
}

export interface DeviceInfo {
  id: string
  name: string
  registered_at: string
}

export interface WorkSchedule {
  days: number[]
  custom_start?: string
  custom_end?: string
}

export interface Attendance {
  id: string
  employee_id: string
  company_id: string
  date: string
  check_in: string | null
  check_in_photo: string
  check_in_lat: number | null
  check_in_lng: number | null
  check_in_device: string
  check_in_method: 'camera' | 'qr' | 'gps' | 'manual'
  check_out: string | null
  check_out_photo: string
  check_out_lat: number | null
  check_out_lng: number | null
  check_out_device: string
  check_out_method: 'camera' | 'qr' | 'gps' | 'manual'
  status: 'present' | 'late' | 'absent' | 'leave' | 'holiday' | 'alpha'
  late_minutes: number
  early_leave_minutes: number
  overtime_minutes: number
  shift?: string
  session_label?: string
  notes: string
  created_at: string
  employee?: Employee
}

export interface Leave {
  id: string
  employee_id: string
  company_id: string
  type: 'sick' | 'annual' | 'permission' | 'wfh' | 'other'
  start_date: string
  end_date: string
  total_days: number
  reason: string
  attachment_url: string
  status: 'pending' | 'approved' | 'rejected'
  approved_by: string | null
  approved_at: string | null
  notes: string
  created_at: string
  employee?: Employee
}

export interface License {
  id: string
  license_key: string
  company_name: string
  buyer_email: string
  buyer_phone: string
  tier: 'starter' | 'pro' | 'enterprise'
  status: 'active' | 'expired' | 'revoked' | 'suspended'
  max_employees: number
  domain_bound: string
  device_fingerprint: string
  activated_at: string | null
  expires_at: string
  created_at: string
  watermark_id: string
}

export interface DashboardStats {
  hadir: number
  terlambat: number
  absen: number
  izin: number
  sudahPulang: number
  belumPulang: number
  total: number
}

export type AttendanceMethod = 'camera' | 'qr' | 'gps'
