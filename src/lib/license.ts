import supabase from './supabase'
import { generateDeviceId } from './deviceFingerprint'
import type { License } from '../types'

const LICENSE_KEY = 'absensiKu_license'
const CHECK_INTERVAL = 5 * 60 * 1000 // 5 minutes

export function getLicenseFromStorage(): string | null {
  return localStorage.getItem(LICENSE_KEY)
}

export function saveLicenseToStorage(key: string) {
  localStorage.setItem(LICENSE_KEY, key)
}

export function clearLicense() {
  localStorage.removeItem(LICENSE_KEY)
}

export async function validateLicense(licenseKey: string): Promise<{
  valid: boolean; license?: License; error?: string
}> {
  try {
    const { data, error } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', licenseKey)
      .single()

    if (error || !data) return { valid: false, error: 'Lisensi tidak ditemukan' }

    const license = data as License

    if (license.status === 'revoked') return { valid: false, error: 'Lisensi telah dicabut' }
    if (license.status === 'suspended') return { valid: false, error: 'Lisensi sedang ditangguhkan' }
    if (license.status === 'expired') return { valid: false, error: 'Lisensi sudah kadaluarsa' }

    const now = new Date()
    const expiry = new Date(license.expires_at)
    if (now > expiry) {
      await supabase.from('licenses').update({ status: 'expired' }).eq('id', license.id)
      return { valid: false, error: 'Lisensi sudah kadaluarsa' }
    }

    // Bind device fingerprint on first activation
    if (!license.device_fingerprint) {
      const fingerprint = generateDeviceId()
      await supabase.from('licenses').update({
        device_fingerprint: fingerprint,
        activated_at: new Date().toISOString(),
      }).eq('id', license.id)
    }

    return { valid: true, license }
  } catch {
    return { valid: false, error: 'Gagal menghubungi server lisensi' }
  }
}

export function startLicenseWatcher(onRevoked: () => void) {
  const key = getLicenseFromStorage()
  if (!key) return

  const check = async () => {
    const result = await validateLicense(key)
    if (!result.valid) onRevoked()
  }

  const interval = setInterval(check, CHECK_INTERVAL)
  return () => clearInterval(interval)
}

export function generateLicenseKey(tier: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  const prefix = tier === 'starter' ? 'STR' : tier === 'pro' ? 'PRO' : 'ENT'
  const year = new Date().getFullYear()
  return `ABSN-${prefix}-${year}-${rand(5)}-${rand(5)}`
}

export const TIER_CONFIG = {
  starter: { label: 'Starter', maxEmployees: 25, price: 499000, color: 'green' },
  pro: { label: 'Professional', maxEmployees: 100, price: 999000, color: 'blue' },
  enterprise: { label: 'Enterprise', maxEmployees: 99999, price: 2499000, color: 'amber' },
}
