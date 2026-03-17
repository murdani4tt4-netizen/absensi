/**
 * Device Fingerprint Generator
 * Anti-titip absen — setiap device menghasilkan ID unik
 */

function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return 'no-canvas'
    ctx.textBaseline = 'top'
    ctx.font = "14px 'Arial'"
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#f60'
    ctx.fillRect(125, 1, 62, 20)
    ctx.fillStyle = '#069'
    ctx.fillText('AbsensiKu 🔐', 2, 15)
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)'
    ctx.fillText('Device fingerprint', 4, 17)
    return canvas.toDataURL().slice(-50)
  } catch {
    return 'canvas-error'
  }
}

function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).padStart(8, '0')
}

export function generateDeviceId(): string {
  const components = [
    navigator.userAgent,
    navigator.language,
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    new Date().getTimezoneOffset().toString(),
    (navigator.hardwareConcurrency ?? 0).toString(),
    navigator.platform || '',
    getCanvasFingerprint(),
  ]
  const raw = components.join('|')
  return 'DEV-' + hashString(raw)
}

export function getDeviceName(): string {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua)) return 'iPad'
  if (/Android/.test(ua)) {
    const match = ua.match(/Android.*;\s([\w\s]+)\sBuild/)
    return match ? match[1].trim() : 'Android Device'
  }
  if (/Windows/.test(ua)) return 'Windows PC'
  if (/Mac/.test(ua)) return 'MacBook/iMac'
  if (/Linux/.test(ua)) return 'Linux PC'
  return 'Unknown Device'
}

export function isDeviceRegistered(
  deviceId: string,
  registeredDevices: Array<{ id: string; name: string; registered_at: string }>
): boolean {
  return registeredDevices.some((d) => d.id === deviceId)
}
