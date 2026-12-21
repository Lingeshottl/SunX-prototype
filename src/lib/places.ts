// Place search for the Add Plant map: Nominatim, OpenStreetMap's open place search.
// shortcut: the public nominatim.openstreetmap.org (1 request a second, no heavy use); host one or use a paid provider before release.
export type Area = { name: string; street: string; city: string; state: string; pin: string; lat: number; lng: number }

type Addr = Partial<Record<'road' | 'suburb' | 'neighbourhood' | 'quarter' | 'village' | 'town' | 'city' | 'county' | 'state_district' | 'state' | 'postcode', string>>
export type NominatimResult = { lat: string; lon: string; name?: string; address?: Addr }

/** A Nominatim result as an area: its locality, street line, city, state and PIN. */
export function toArea(r: NominatimResult): Area {
  const a = r.address ?? {}, local = a.suburb ?? a.neighbourhood ?? a.quarter
  return {
    name: local ?? a.road ?? (r.name || a.village || a.town || a.city || ''),
    street: [...new Set([a.road, local].filter(Boolean))].join(', '),
    city: a.city ?? a.town ?? a.village ?? a.state_district ?? a.county ?? '',
    state: a.state ?? '', pin: (a.postcode ?? '').replace(/\s/g, ''),
    lat: Number(r.lat), lng: Number(r.lon),
  }
}

const NOMINATIM = 'https://nominatim.openstreetmap.org'
const get = (path: string, signal: AbortSignal) =>
  fetch(`${NOMINATIM}/${path}&format=jsonv2&addressdetails=1`, { signal, headers: { 'Accept-Language': 'en' } })
    .then((r) => { if (!r.ok) throw new Error(`Nominatim ${r.status}`); return r.json() })

/** Places in India matching an area, city or PIN code. */
export const searchPlaces = (q: string, signal: AbortSignal): Promise<Area[]> =>
  get(`search?q=${encodeURIComponent(q)}&countrycodes=in&limit=6`, signal).then((rs: NominatimResult[]) => rs.map(toArea))

/** The place at a point, or null when Nominatim knows none there. */
export const placeAt = (lat: number, lng: number, signal: AbortSignal): Promise<Area | null> =>
  get(`reverse?lat=${lat}&lon=${lng}&zoom=18`, signal).then((r: NominatimResult & { error?: string }) => (r.error ? null : toArea(r)))

/** Web Mercator: lat/lng to OpenStreetMap world pixels at zoom `z` (256 px tiles), and back. */
export function toWorld(lat: number, lng: number, z: number) {
  const size = 256 * 2 ** z, s = Math.sin((lat * Math.PI) / 180)
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size }
}
export function fromWorld(x: number, y: number, z: number) {
  const size = 256 * 2 ** z
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI, lng: (x / size) * 360 - 180 }
}
