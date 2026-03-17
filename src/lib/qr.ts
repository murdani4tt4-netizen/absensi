import QRCode from 'qrcode'

export interface QRPayload {
  employee_id: string
  hash: string
  ts: number
}

function simpleHash(str: string): string {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = (h * 33) ^ str.charCodeAt(i)
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function generateQRPayload(employeeId: string, secret: string): string {
  const ts = Date.now()
  const hash = simpleHash(`${employeeId}${secret}${Math.floor(ts / 30000)}`)
  const payload: QRPayload = { employee_id: employeeId, hash, ts }
  return JSON.stringify(payload)
}

export function validateQRPayload(
  raw: string,
  secret: string,
  windowSeconds = 60
): { valid: boolean; employeeId?: string; error?: string } {
  try {
    const payload: QRPayload = JSON.parse(raw)
    const age = (Date.now() - payload.ts) / 1000
    if (age > windowSeconds) return { valid: false, error: 'QR Code sudah kadaluarsa (maks 60 detik)' }
    const expected = simpleHash(`${payload.employee_id}${secret}${Math.floor(payload.ts / 30000)}`)
    if (payload.hash !== expected) return { valid: false, error: 'QR Code tidak valid atau sudah dimodifikasi' }
    return { valid: true, employeeId: payload.employee_id }
  } catch {
    return { valid: false, error: 'Format QR Code tidak dikenali' }
  }
}

export async function generateQRDataURL(
  employeeId: string,
  secret: string,
  size = 200
): Promise<string> {
  const payload = generateQRPayload(employeeId, secret)
  return QRCode.toDataURL(payload, {
    width: size,
    margin: 2,
    color: { dark: '#1a1a1a', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  })
}

export async function generateEmployeeQRCard(employee: {
  id: string; name: string; nik: string; position: string; department: string; qr_secret: string
}): Promise<string> {
  const qrDataUrl = await generateQRDataURL(employee.id, employee.qr_secret, 180)
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 420
  const ctx = canvas.getContext('2d')!
  // Background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 320, 420)
  // Header
  ctx.fillStyle = '#1a5fad'
  ctx.fillRect(0, 0, 320, 80)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 18px Inter, Arial'
  ctx.textAlign = 'center'
  ctx.fillText('AbsensiKu Pro', 160, 30)
  ctx.font = '12px Inter, Arial'
  ctx.fillText('Kartu Absensi Karyawan', 160, 50)
  ctx.fillText('PT. Nama Perusahaan', 160, 68)
  // QR Code
  const qrImg = new Image()
  return new Promise((resolve) => {
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 70, 90, 180, 180)
      // Employee Info
      ctx.fillStyle = '#1a1a1a'
      ctx.font = 'bold 15px Inter, Arial'
      ctx.textAlign = 'center'
      ctx.fillText(employee.name, 160, 300)
      ctx.font = '12px Inter, Arial'
      ctx.fillStyle = '#666'
      ctx.fillText(employee.position, 160, 318)
      ctx.fillText(employee.department, 160, 335)
      ctx.fillStyle = '#999'
      ctx.font = '11px Inter, Arial'
      ctx.fillText(`NIK: ${employee.nik}`, 160, 356)
      // Border
      ctx.strokeStyle = '#e5e7eb'
      ctx.lineWidth = 1
      ctx.strokeRect(0.5, 0.5, 319, 419)
      resolve(canvas.toDataURL('image/png'))
    }
    qrImg.src = qrDataUrl
  })
}
