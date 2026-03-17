/**
 * GPS Utilities — Geolocation + Haversine + Reverse Geocoding
 */

export interface GPSResult {
  lat: number
  lng: number
  accuracy: number
  address?: string
}

export interface RadiusCheck {
  valid: boolean
  distance: number
  message: string
}

export function getCurrentPosition(): Promise<GPSResult> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation tidak didukung browser ini'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        const accuracy = pos.coords.accuracy
        try {
          const address = await reverseGeocode(lat, lng)
          resolve({ lat, lng, accuracy, address })
        } catch {
          resolve({ lat, lng, accuracy, address: `${lat.toFixed(6)}, ${lng.toFixed(6)}` })
        }
      },
      (err) => {
        const msgs: Record<number, string> = {
          1: 'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser.',
          2: 'Lokasi tidak tersedia. Pastikan GPS aktif.',
          3: 'Waktu habis saat mengambil lokasi. Coba lagi.',
        }
        reject(new Error(msgs[err.code] || 'Gagal mendapatkan lokasi'))
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  })
}

export function haversineDistance(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371000 // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function isWithinRadius(
  userLat: number, userLng: number,
  officeLat: number, officeLng: number,
  radiusMeters: number
): RadiusCheck {
  // Mode bebas — tanpa batasan lokasi
  if (radiusMeters >= 999999) {
    return {
      valid: true,
      distance: 0,
      message: 'Mode bebas — absensi dari mana saja diizinkan ✓',
    }
  }
  const distance = Math.round(haversineDistance(userLat, userLng, officeLat, officeLng))
  const valid = distance <= radiusMeters
  const distLabel = distance >= 1000 ? `${(distance / 1000).toFixed(1)}km` : `${distance}m`
  const radLabel  = radiusMeters >= 1000 ? `${(radiusMeters / 1000).toFixed(1)}km` : `${radiusMeters}m`
  return {
    valid,
    distance,
    message: valid
      ? `Anda berada ${distLabel} dari lokasi ✓`
      : `Anda berada ${distLabel} dari lokasi (maks ${radLabel})`,
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
  const res = await fetch(url, { headers: { 'Accept-Language': 'id' } })
  if (!res.ok) throw new Error('Gagal reverse geocode')
  const data = await res.json()
  const addr = data.address || {}
  const parts = [
    addr.road || addr.pedestrian,
    addr.suburb || addr.neighbourhood,
    addr.city || addr.town || addr.village,
  ].filter(Boolean)
  return parts.join(', ') || data.display_name
}
