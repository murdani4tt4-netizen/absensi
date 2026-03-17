import { useState, useEffect } from 'react'
import { Camera, QrCode, MapPin, CheckCircle, Loader2, User, LogIn, LogOut } from 'lucide-react'
import { useAppStore } from '../store'
import CameraCapture from '../components/Camera'
import QRScanner from '../components/QRScanner'
import GPSLocator from '../components/GPSLocator'
import DeviceCheck from '../components/DeviceCheck'
import supabase from '../lib/supabase'
import { format } from 'date-fns'
import { id as locId } from 'date-fns/locale'
import { generateDeviceId } from '../lib/deviceFingerprint'
import type { Employee } from '../types'
import type { GPSResult, RadiusCheck } from '../lib/gps'
import toast from 'react-hot-toast'

type Method = 'camera' | 'qr' | 'gps'
type CheckType = 'in' | 'out'
type Step = 'select-type' | 'select-employee' | 'select-method' | 'device-check' | 'capture' | 'success'

export default function Attendance() {
  const { company, employees, fetchEmployees, fetchTodayAttendances, attendances } = useAppStore()
  const orgMode = useAppStore((s) => s.orgMode())
  const [step, setStep] = useState<Step>('select-type')
  const [checkType, setCheckType] = useState<CheckType>('in')
  const [method, setMethod] = useState<Method>('camera')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [deviceAllowed, setDeviceAllowed] = useState(false)
  const [photoUrl, setPhotoUrl] = useState('')
  const [gpsData, setGpsData] = useState<{ gps: GPSResult; check: RadiusCheck } | null>(null)
  const [saving, setSaving] = useState(false)
  const [successData, setSuccessData] = useState<{ name: string; time: string; status: string; type: string } | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => { fetchEmployees() }, [company])

  const activeEmployees = employees.filter((e) =>
    e.status === 'active' && (
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.nik.includes(search) ||
      e.department.toLowerCase().includes(search.toLowerCase()) ||
      e.position.toLowerCase().includes(search.toLowerCase())
    )
  )

  // Check if employee already has today's record
  const getExistingAttendance = (empId: string) =>
    attendances.find((a) => a.employee_id === empId)

  const canCheckIn = (empId: string) => !getExistingAttendance(empId)?.check_in
  const canCheckOut = (empId: string) => {
    const att = getExistingAttendance(empId)
    return att?.check_in && !att?.check_out
  }

  const selectEmployee = (emp: Employee) => {
    if (checkType === 'in' && !canCheckIn(emp.id)) {
      toast.error(`${emp.name} sudah absen masuk hari ini`)
      return
    }
    if (checkType === 'out' && !canCheckOut(emp.id)) {
      if (!getExistingAttendance(emp.id)?.check_in) {
        toast.error(`${emp.name} belum absen masuk`)
      } else {
        toast.error(`${emp.name} sudah absen pulang hari ini`)
      }
      return
    }
    setSelectedEmployee(emp)
    setStep('select-method')
  }

  const submitAttendance = async () => {
    if (!selectedEmployee || !company) return
    if (!deviceAllowed) { toast.error('Device tidak diizinkan'); return }
    if (method === 'camera' && !photoUrl) { toast.error('Ambil foto terlebih dahulu'); return }
    if (method === 'gps' && !gpsData?.check.valid) { toast.error('Anda di luar radius'); return }

    setSaving(true)
    const now = new Date()
    const today = format(now, 'yyyy-MM-dd')
    const deviceId = generateDeviceId()
    const existing = getExistingAttendance(selectedEmployee.id)

    const sessionLabel = checkType === 'in' ? orgMode.sessionLabels[0] : orgMode.sessionLabels[1]

    let error
    if (checkType === 'in' || !existing) {
      // Hitung keterlambatan
      const [wh, wm] = (company.work_start || '08:00').split(':').map(Number)
      const tol = company.late_tolerance_minutes || 15
      const lateMinutes = Math.max(0, (now.getHours() * 60 + now.getMinutes()) - (wh * 60 + wm) - tol)
      const status = lateMinutes > 0 ? 'late' : 'present'

      ;({ error } = await supabase.from('attendances').upsert({
        employee_id: selectedEmployee.id,
        company_id: company.id,
        date: today,
        check_in: now.toISOString(),
        check_in_photo: photoUrl,
        check_in_lat: gpsData?.gps.lat ?? null,
        check_in_lng: gpsData?.gps.lng ?? null,
        check_in_device: deviceId,
        check_in_method: method,
        status,
        late_minutes: lateMinutes,
        early_leave_minutes: 0,
        session_label: sessionLabel,
        shift: selectedEmployee.shift || null,
      }, { onConflict: 'employee_id,date' }))

      setSuccessData({
        name: selectedEmployee.name,
        time: format(now, 'HH:mm', { locale: locId }),
        status: lateMinutes > 0 ? `Terlambat ${lateMinutes} menit` : 'Tepat Waktu',
        type: sessionLabel,
      })
    } else {
      // ABSEN PULANG
      const [ewh, ewm] = (company.work_end || '17:00').split(':').map(Number)
      const nowMins = now.getHours() * 60 + now.getMinutes()
      const endMins = ewh * 60 + ewm
      const overtimeMinutes = Math.max(0, nowMins - endMins)
      const earlyLeaveMinutes = Math.max(0, endMins - nowMins)

      ;({ error } = await supabase.from('attendances').update({
        check_out: now.toISOString(),
        check_out_photo: photoUrl,
        check_out_lat: gpsData?.gps.lat ?? null,
        check_out_lng: gpsData?.gps.lng ?? null,
        check_out_device: deviceId,
        check_out_method: method,
        overtime_minutes: overtimeMinutes,
        early_leave_minutes: earlyLeaveMinutes,
      }).eq('id', existing.id))

      setSuccessData({
        name: selectedEmployee.name,
        time: format(now, 'HH:mm', { locale: locId }),
        status: earlyLeaveMinutes > 0
          ? `Pulang ${earlyLeaveMinutes} menit lebih awal`
          : overtimeMinutes > 0 ? `Lembur ${overtimeMinutes} menit` : 'Tepat Waktu',
        type: sessionLabel,
      })
    }

    setSaving(false)
    if (error) { toast.error('Gagal: ' + error.message); return }
    setStep('success')
    fetchTodayAttendances()
  }

  const reset = () => {
    setStep('select-type')
    setSelectedEmployee(null)
    setPhotoUrl('')
    setGpsData(null)
    setDeviceAllowed(false)
    setSuccessData(null)
    setSearch('')
  }

  return (
    <div className="max-w-2xl mx-auto">

      {/* Step 1: Pilih Masuk / Pulang */}
      {step === 'select-type' && (
        <div>
          <p className="text-sm text-gray-400 mb-4 text-center">Pilih jenis absensi:</p>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <button
              onClick={() => { setCheckType('in'); setStep('select-employee') }}
              className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-green-200 bg-green-50 hover:border-green-500 hover:bg-green-100 transition-all">
              <div className="w-14 h-14 rounded-full bg-green-500 text-white flex items-center justify-center">
                <LogIn size={28}/>
              </div>
              <div className="text-center">
                <div className="font-bold text-green-700 text-base">{orgMode.sessionLabels[0]}</div>
                <div className="text-xs text-green-500 mt-0.5">Absen Masuk / Datang</div>
              </div>
            </button>
            {orgMode.hasCheckOut && (
              <button
                onClick={() => { setCheckType('out'); setStep('select-employee') }}
                className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-red-200 bg-red-50 hover:border-red-500 hover:bg-red-100 transition-all">
                <div className="w-14 h-14 rounded-full bg-red-500 text-white flex items-center justify-center">
                  <LogOut size={28}/>
                </div>
                <div className="text-center">
                  <div className="font-bold text-red-700 text-base">{orgMode.sessionLabels[1]}</div>
                  <div className="text-xs text-red-500 mt-0.5">Absen Pulang / Selesai</div>
                </div>
              </button>
            )}
          </div>

          {/* Today's summary */}
          <div className="card card-body">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Status Hari Ini</div>
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center"><div className="text-xl font-bold text-green-600">{attendances.filter(a => a.check_in && !a.check_out).length}</div><div className="text-xs text-gray-400">Sudah Masuk</div></div>
              <div className="text-center"><div className="text-xl font-bold text-blue-600">{attendances.filter(a => a.check_out).length}</div><div className="text-xs text-gray-400">Sudah Pulang</div></div>
              <div className="text-center"><div className="text-xl font-bold text-gray-400">{employees.filter(e => e.status==='active').length - attendances.length}</div><div className="text-xs text-gray-400">Belum Absen</div></div>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Pilih Anggota */}
      {step === 'select-employee' && (
        <div>
          <div className={`flex items-center gap-3 mb-4 p-3 rounded-xl ${checkType==='in' ? 'bg-green-50' : 'bg-red-50'}`}>
            {checkType==='in' ? <LogIn size={18} className="text-green-600"/> : <LogOut size={18} className="text-red-600"/>}
            <span className={`font-semibold text-sm ${checkType==='in' ? 'text-green-700' : 'text-red-700'}`}>
              {checkType==='in' ? orgMode.sessionLabels[0] : orgMode.sessionLabels[1]}
            </span>
            <button onClick={() => setStep('select-type')} className="ml-auto text-xs text-gray-400 hover:text-gray-600">Ganti</button>
          </div>
          <input className="input mb-3" placeholder={`Cari ${orgMode.memberLabel}, ${orgMode.groupLabel}...`} value={search} onChange={(e) => setSearch(e.target.value)}/>
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
            {activeEmployees.map((emp) => {
              const att = getExistingAttendance(emp.id)
              const alreadyIn = !!att?.check_in
              const alreadyOut = !!att?.check_out
              const disabled = checkType==='in' ? alreadyIn : (!alreadyIn || alreadyOut)
              return (
                <button key={emp.id} onClick={() => selectEmployee(emp)} disabled={disabled}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                    disabled ? 'border-gray-100 bg-gray-50 opacity-60 cursor-not-allowed'
                    : 'border-gray-100 bg-white hover:border-blue-300 hover:bg-blue-50'}`}>
                  <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
                    {emp.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-800 text-sm truncate">{emp.name}</div>
                    <div className="text-xs text-gray-400 truncate">{emp.position} · {emp.department} · {emp.nik}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {alreadyOut ? <span className="badge badge-gray text-[10px]">Sudah Pulang</span>
                    : alreadyIn ? <span className="badge badge-success text-[10px]">✓ Masuk {att?.check_in ? format(new Date(att.check_in),'HH:mm') : ''}</span>
                    : <span className="text-gray-300 text-xs">›</span>}
                  </div>
                </button>
              )
            })}
            {activeEmployees.length === 0 && (
              <div className="text-center py-10 text-gray-400 text-sm">Tidak ada {orgMode.memberLabel} ditemukan</div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Pilih Metode */}
      {step === 'select-method' && selectedEmployee && (
        <div>
          <div className="flex items-center gap-3 mb-5 p-4 bg-blue-50 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-blue-200 text-blue-700 flex items-center justify-center font-semibold">{selectedEmployee.name.charAt(0)}</div>
            <div>
              <div className="font-semibold text-sm text-gray-800">{selectedEmployee.name}</div>
              <div className="text-xs text-gray-500">{selectedEmployee.position} · {selectedEmployee.department}</div>
            </div>
            <span className={`ml-auto badge ${checkType==='in' ? 'badge-success' : 'badge-danger'}`}>{checkType==='in' ? orgMode.sessionLabels[0] : orgMode.sessionLabels[1]}</span>
          </div>
          <p className="text-sm text-gray-500 mb-4 text-center">Pilih metode absensi:</p>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { m:'camera' as Method, icon:Camera, label:'Kamera / Foto', col:'blue' },
              { m:'qr' as Method, icon:QrCode, label:'Scan QR Code', col:'purple' },
              { m:'gps' as Method, icon:MapPin, label:'GPS Lokasi', col:'green' },
            ].map(({ m, icon: Icon, label, col }) => (
              <button key={m} onClick={() => { setMethod(m); setStep('device-check') }}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-gray-200 hover:border-${col}-400 hover:bg-${col}-50 transition-all`}>
                <Icon size={26} className={`text-${col}-600`}/>
                <span className="text-xs font-medium text-gray-600 text-center">{label}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep('select-employee')} className="btn btn-ghost w-full justify-center text-sm">← Kembali</button>
        </div>
      )}

      {/* Step 4: Device Check */}
      {step === 'device-check' && selectedEmployee && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <User size={15} className="text-blue-600"/>
            <span className="font-medium text-sm">{selectedEmployee.name}</span>
          </div>
          <DeviceCheck employee={selectedEmployee} onResult={(allowed) => {
            setDeviceAllowed(allowed)
            if (allowed) setStep('capture')
          }}/>
          <button onClick={() => setStep('select-method')} className="btn btn-ghost w-full justify-center text-sm">← Kembali</button>
        </div>
      )}

      {/* Step 5: Capture */}
      {step === 'capture' && selectedEmployee && company && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl">
            <User size={14} className="text-blue-600"/>
            <span className="text-sm font-medium text-blue-700">{selectedEmployee.name}</span>
            <span className="ml-auto badge badge-info capitalize">{method}</span>
            <span className={`badge ${checkType==='in' ? 'badge-success' : 'badge-danger'}`}>{checkType==='in' ? orgMode.sessionLabels[0] : orgMode.sessionLabels[1]}</span>
          </div>

          {method === 'camera' && <CameraCapture label="Ambil Foto Selfie" onCapture={(url) => setPhotoUrl(url)}/>}
          {method === 'qr' && <QRScanner companyId={company.id} onSuccess={(emp) => { setSelectedEmployee(emp); setPhotoUrl('qr-verified') }}/>}
          {method === 'gps' && <GPSLocator company={company} onLocated={(gps, check) => setGpsData({ gps, check })}/>}

          <button onClick={submitAttendance}
            disabled={saving || (method==='camera' && !photoUrl) || (method==='gps' && !gpsData?.check.valid)}
            className={`btn w-full justify-center py-3 ${checkType==='in' ? 'btn-success' : 'btn-danger'}`}>
            {saving
              ? <><Loader2 size={16} className="animate-spin"/> Menyimpan...</>
              : <><CheckCircle size={16}/> Konfirmasi {checkType==='in' ? orgMode.sessionLabels[0] : orgMode.sessionLabels[1]}</>}
          </button>
          <button onClick={() => setStep('select-method')} className="btn btn-ghost w-full justify-center text-sm">← Kembali</button>
        </div>
      )}

      {/* Step 6: Success */}
      {step === 'success' && successData && (
        <div className="text-center py-8 fade-in">
          <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4 ${checkType==='in' ? 'bg-green-100' : 'bg-blue-100'}`}>
            <CheckCircle size={48} className={checkType==='in' ? 'text-green-500' : 'text-blue-500'}/>
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-1">Berhasil!</h2>
          <p className="text-gray-500 text-sm mb-3">{successData.name}</p>
          <div className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold mb-2 ${checkType==='in' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
            {successData.type} · {successData.time} WIB
          </div>
          <div className="text-xs text-gray-400 mt-1 mb-6">{successData.status}</div>
          <div className="flex items-center justify-center gap-2 text-xs text-gray-400 mb-6">
            <span className="badge badge-gray">GPS ✓</span>
            <span className="badge badge-gray">Device ✓</span>
            <span className="badge badge-gray">Foto ✓</span>
          </div>
          <button onClick={reset} className="btn btn-primary">← Absen {orgMode.memberLabel} Lain</button>
        </div>
      )}
    </div>
  )
}
