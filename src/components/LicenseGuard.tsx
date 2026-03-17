import { useEffect, ReactNode } from 'react'
import { startLicenseWatcher } from '../lib/license'
import { useAppStore } from '../store'
import toast from 'react-hot-toast'

export default function LicenseGuard({ children }: { children: ReactNode }) {
  const { licenseKey, clearLicense } = useAppStore()

  useEffect(() => {
    if (!licenseKey) return
    const stop = startLicenseWatcher(() => {
      clearLicense()
      toast.error('Lisensi tidak valid atau telah dicabut. Silakan hubungi administrator.')
    })
    return stop
  }, [licenseKey, clearLicense])

  return <>{children}</>
}
