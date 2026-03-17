import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAppStore } from './store'
import Layout from './components/Layout'
import LicenseGuard from './components/LicenseGuard'
import LicenseActivation from './pages/LicenseActivation'
import Dashboard from './pages/Dashboard'
import Attendance from './pages/Attendance'
import Members from './pages/Members'
import Reports from './pages/Reports'
import Leaves from './pages/Leaves'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import LicenseManager from './pages/LicenseManager'
import SetupWizard from './components/SetupWizard'
import { getLicenseFromStorage, validateLicense, startLicenseWatcher } from './lib/license'

export default function App() {
  const { setLicense, setLicenseValid, setOrganization, organization, fetchOrganization, isLicenseValid } = useAppStore()

  useEffect(() => {
    const key = getLicenseFromStorage()
    if (!key) return
    validateLicense(key).then(({ valid, license }) => {
      if (valid && license) { setLicense(license); setLicenseValid(true) }
      else setLicenseValid(false)
    })
    const stop = startLicenseWatcher(() => { setLicenseValid(false); setLicense(null) })
    return stop
  }, [])

  useEffect(() => { if (isLicenseValid) fetchOrganization() }, [isLicenseValid])

  if (!isLicenseValid) return <LicenseActivation />
  if (isLicenseValid && !organization) return <SetupWizard onComplete={(o) => setOrganization(o)} />

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<LicenseGuard><Dashboard /></LicenseGuard>} />
        <Route path="/absen" element={<LicenseGuard><Attendance /></LicenseGuard>} />
        <Route path="/anggota" element={<LicenseGuard><Members /></LicenseGuard>} />
        <Route path="/laporan" element={<LicenseGuard><Reports /></LicenseGuard>} />
        <Route path="/izin" element={<LicenseGuard><Leaves /></LicenseGuard>} />
        <Route path="/notifikasi" element={<LicenseGuard><Notifications /></LicenseGuard>} />
        <Route path="/pengaturan" element={<LicenseGuard><Settings /></LicenseGuard>} />
        <Route path="/lisensi" element={<LicenseGuard><LicenseManager /></LicenseGuard>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  )
}
