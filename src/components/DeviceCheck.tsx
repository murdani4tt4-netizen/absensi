import { useState } from 'react'
import { Shield, ShieldAlert, Smartphone, Plus, Trash2 } from 'lucide-react'
import { generateDeviceId, getDeviceName } from '../lib/deviceFingerprint'
import supabase from '../lib/supabase'
import type { Employee } from '../types'
import toast from 'react-hot-toast'

interface DeviceCheckProps {
  employee: Employee
  onResult: (allowed: boolean) => void
  onEmployeeUpdate?: (emp: Employee) => void
}

export default function DeviceCheck({ employee, onResult, onEmployeeUpdate }: DeviceCheckProps) {
  const deviceId = generateDeviceId()
  const deviceName = getDeviceName()
  const devices: Array<{ id: string; name: string; registered_at: string }> = employee.registered_devices || []
  const isRegistered = devices.some(d => d.id === deviceId)
  const canAddMore = devices.length < 2

  const [loading, setLoading] = useState(false)
  const [showRegisterPrompt, setShowRegisterPrompt] = useState(!isRegistered)

  const handleRegister = async () => {
    if (!canAddMore) {
      toast.error('Karyawan sudah memiliki 2 device terdaftar. Hubungi admin.')
      onResult(false)
      return
    }
    setLoading(true)
    const newDevice = { id: deviceId, name: deviceName, registered_at: new Date().toISOString() }
    const newDevices = [...devices, newDevice]
    const { error } = await supabase.from('employees')
      .update({ registered_devices: newDevices }).eq('id', employee.id)
    setLoading(false)
    if (error) { toast.error('Gagal mendaftarkan device'); return }
    toast.success(`Device "${deviceName}" berhasil didaftarkan!`)
    if (onEmployeeUpdate) onEmployeeUpdate({ ...employee, registered_devices: newDevices })
    setShowRegisterPrompt(false)
    onResult(true)
  }

  const handleRemoveDevice = async (dId: string) => {
    if (!confirm('Hapus device ini?')) return
    const newDevices = devices.filter(d => d.id !== dId)
    const { error } = await supabase.from('employees')
      .update({ registered_devices: newDevices }).eq('id', employee.id)
    if (!error) {
      toast.success('Device berhasil dihapus')
      if (onEmployeeUpdate) onEmployeeUpdate({ ...employee, registered_devices: newDevices })
    }
  }

  if (isRegistered) {
    return (
      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2.5 text-sm">
        <Shield className="w-4 h-4 text-green-600 flex-shrink-0" />
        <div>
          <div className="text-green-700 font-medium">Device Terverifikasi</div>
          <div className="text-green-600 text-xs">{deviceName} · {deviceId}</div>
        </div>
      </div>
    )
  }

  if (showRegisterPrompt) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-start gap-2 mb-3">
          <Smartphone className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-amber-800 text-sm">Device Baru Terdeteksi</div>
            <div className="text-amber-700 text-xs mt-0.5">{deviceName} · {deviceId}</div>
            <div className="text-amber-600 text-xs mt-1">
              Device ini belum terdaftar untuk {employee.name}.
              {canAddMore ? ` Sisa slot: ${2 - devices.length}` : ' Kuota device sudah penuh.'}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setShowRegisterPrompt(false); onResult(false) }}
            className="btn btn-ghost btn-sm flex-1 justify-center">Batal</button>
          {canAddMore && (
            <button onClick={handleRegister} disabled={loading}
              className="btn btn-primary btn-sm flex-1 justify-center">
              <Plus className="w-3.5 h-3.5" /> Daftarkan Device
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-4">
      <div className="flex items-center gap-2 text-red-700">
        <ShieldAlert className="w-5 h-5 flex-shrink-0" />
        <div>
          <div className="font-semibold text-sm">Device Tidak Terdaftar</div>
          <div className="text-xs mt-0.5">Hubungi admin untuk mendaftarkan device ini.</div>
        </div>
      </div>
      <div className="mt-3">
        <div className="text-xs text-gray-500 mb-2">Device terdaftar:</div>
        {devices.map(d => (
          <div key={d.id} className="flex items-center justify-between bg-white rounded px-2 py-1.5 mb-1 text-xs">
            <div>
              <span className="font-medium">{d.name}</span>
              <span className="text-gray-400 ml-2">{d.id}</span>
            </div>
            <button onClick={() => handleRemoveDevice(d.id)} className="text-red-400 hover:text-red-600">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
