import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { GpsIcon, MagnifierIcon, MapPointIcon } from '@solar-icons/react/linear'
import { MapPointIcon as PinIcon } from '@solar-icons/react/bold'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Input, Textarea } from '../../components/Field'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { plantDetailsErrors, type PlantField } from '../../lib/onboarding'
import { fromWorld, placeAt, searchPlaces, toWorld, type Area } from '../../lib/places'
import '../onboarding/onboarding.css'

type At = { lat: number; lng: number }
/** Route state between Plant Details and these screens. `back`: Plant Details' history index, where Save returns. */
type Trip = Partial<At> & { back?: number; area?: Area | null }

const ZOOM = 17, INDIA = { lat: 21, lng: 79, z: 5 } // street level; the idle map shows India

/** OpenStreetMap tiles around `at`, whose point sits at the pin (50%, 40% of the canvas). */
function Tiles({ at, z, top = '40%', r = 4 }: { at: At; z: number; top?: string; r?: number /* tiles each way: 4 fills a desktop map */ }) {
  const c = toWorld(at.lat, at.lng, z), tx = Math.floor(c.x / 256), ty = Math.floor(c.y / 256), n = 2 ** z, out = []
  for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
    if (y < 0 || y >= n) continue
    out.push(<img key={`${x}/${y}`} className="loc-map__tile" alt="" draggable={false} src={`https://tile.openstreetmap.org/${z}/${(x % n + n) % n}/${y}.png`}
      style={{ left: `calc(50% + ${x * 256 - c.x}px)`, top: `calc(${top} + ${y * 256 - c.y}px)` }} />)
  }
  return <>{out}</>
}
const historyIdx = () => (window.history.state?.idx as number | undefined) ?? 0

/** The phone's position. The browser shows its own permission prompt (needs HTTPS or localhost). Rejects with a message to show. */
export const currentPosition = () => new Promise<At>((ok, fail) => {
  if (!navigator.geolocation) return fail(new Error("This browser can't share your location"))
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
    (e) => fail(new Error(e.code === e.PERMISSION_DENIED ? 'Location access is off. Allow it in your browser settings to continue.' : "Couldn't get your location. Try again.")),
    { enableHighAccuracy: true, timeout: 15_000 })
})

/** Add Plant › Location: search an area, then drag the map under the centre pin. Opened from GPS (centred on this device) or manually.
 *  shortcut: OpenStreetMap tiles straight from tile.openstreetmap.org and the public Nominatim (lib/places): fine for a demo, not for app traffic;
 *  use a tile and search provider before release. */
export function PlantMap() {
  const nav = useNavigate()
  const s = useSession()
  const trip = (useLocation().state ?? {}) as Trip
  const a = s.setup?.address
  const [at, setAt] = useState<At | null>(trip.lat !== undefined && trip.lng !== undefined ? { lat: trip.lat, lng: trip.lng }
    : a?.lat !== undefined && a.lng !== undefined ? { lat: a.lat, lng: a.lng } : null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Area[] | 'error' | null>(null) // null: searching
  const key = at ? `${at.lat.toFixed(6)},${at.lng.toFixed(6)}` : ''
  const [place, setPlace] = useState<{ key: string; area: Area | null } | null>(null)
  useEffect(() => {
    const t = q.trim()
    setFound(null)
    if (t.length < 3) return
    const c = new AbortController(), id = setTimeout(() => searchPlaces(t, c.signal).then(setFound, () => { if (!c.signal.aborted) setFound('error') }), 500)
    return () => { clearTimeout(id); c.abort() }
  }, [q])
  useEffect(() => { // name the pinned spot once the map stops moving
    if (!at || place?.key === key) return
    const c = new AbortController(), id = setTimeout(() => placeAt(at.lat, at.lng, c.signal)
      .then((area) => setPlace({ key, area }), () => { if (!c.signal.aborted) setPlace({ key, area: null }) }), 600)
    return () => { clearTimeout(id); c.abort() }
  }, [key])
  const toast = useToast()
  const [locating, setLocating] = useState(false)
  const locate = () => {
    if (locating) return
    haptic('tap'); setLocating(true)
    currentPosition().then((p) => { setLocating(false); setAt(p) }, (e: Error) => { setLocating(false); toast({ tone: 'error', message: e.message }) })
  }
  const drag = useRef<{ x: number; y: number; wx: number; wy: number } | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />

  const t = q.trim(), area = place?.key === key ? place.area : undefined // undefined: still looking it up
  const down = (e: PointerEvent) => { if (!at) return; e.currentTarget.setPointerCapture(e.pointerId); const w = toWorld(at.lat, at.lng, ZOOM); drag.current = { x: e.clientX, y: e.clientY, wx: w.x, wy: w.y } }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (d) setAt(fromWorld(d.wx - (e.clientX - d.x), d.wy - (e.clientY - d.y), ZOOM))
  }

  return (
    <div className="screen screen--wide loc-map">
      <Header title="Plant Location" onBack={() => nav(-1)} />
      <div className="loc-map__main">
      <div className={`loc-map__canvas${at ? '' : ' loc-map__canvas--idle'}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
        onKeyDown={(e) => {
          const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0]
          if (!at || !(dx || dy)) return
          e.preventDefault()
          const w = toWorld(at.lat, at.lng, ZOOM); setAt(fromWorld(w.x + dx * 24, w.y + dy * 24, ZOOM))
        }}
        tabIndex={at ? 0 : undefined} role="img" aria-label={at ? 'Map. Drag it, or use the arrow keys, to move the pin.' : 'Map'}>
        <Tiles at={at ?? INDIA} z={at ? ZOOM : INDIA.z} />
        {at && <span className="loc-map__hint t-12-medium">Move the map to place the pin on your plant</span>}
        {at && <PinIcon className="loc-map__pin" />}
      </div>
      <div className="loc-map__sheet">
        <h2 className="t-19-semibold">{at ? 'Confirm Plant Location' : 'Search Plant Location'}</h2>
        <Input label="Area" placeholder="Search area, city or PIN code" leadingIcon={MagnifierIcon} value={q} onChange={(e) => setQ(e.target.value)} />
        {!t && <MenuList>
            <MenuItem icon={GpsIcon} label={locating ? 'Finding Your Location…' : 'Use Current Location'} tone="brand" trailing={null} onClick={locate} />
          </MenuList>}
        {t
          ? <MenuList>
              {t.length < 3 ? <MenuItem label="Keep typing" subtext="Enter at least 3 letters" />
                : found === null ? <MenuItem label="Searching…" />
                : found === 'error' ? <MenuItem label="Couldn't Search" subtext="Check your connection and try again" />
                : found.length
                ? found.map((x) => <MenuItem key={`${x.lat},${x.lng}`} icon={MapPointIcon} label={x.name} subtext={[x.city, x.state, x.pin].filter(Boolean).join(', ')}
                    onClick={() => { haptic('tap'); setAt({ lat: x.lat, lng: x.lng }); setQ('') }} />)
                : <MenuItem label="No areas found" subtext="Try another area, city or PIN code" />}
            </MenuList>
          : at && <>
              <MenuList>
                <MenuItem icon={MapPointIcon} label={area === undefined ? 'Finding Address…' : area?.name || 'Pinned Location'}
                  subtext={area ? [area.city, area.state, area.pin].filter(Boolean).join(', ') : `${at.lat.toFixed(5)}, ${at.lng.toFixed(5)}`} />
              </MenuList>
              <Button block loading={area === undefined} onClick={() => { haptic('tap'); nav('/add/plant/address', { state: { ...at, back: trip.back, area } }) }}>Confirm Location</Button>
            </>}
      </div>
      </div>
    </div>
  )
}

type Field = 'house' | 'line' | 'city' | 'state' | 'pin'
const FIELDS: { k: Field; label: string; placeholder: string; inputMode?: 'numeric'; auto: string }[] = [
  { k: 'house', label: 'House / Flat / Door Number', placeholder: 'e.g. 12', auto: 'address-line1' },
  { k: 'line', label: 'Street and Area', placeholder: 'e.g. 4th Cross, Indiranagar', auto: 'address-line2' },
  { k: 'city', label: 'City', placeholder: 'e.g. Bengaluru', auto: 'address-level2' },
  { k: 'state', label: 'State', placeholder: 'e.g. Karnataka', auto: 'address-level1' },
  { k: 'pin', label: 'PIN Code', placeholder: 'e.g. 560038', inputMode: 'numeric', auto: 'postal-code' },
]

/** Add Plant › Full Address: filled from the pinned area, then saved onto the draft and back to Plant Details. */
export function PlantAddress() {
  const nav = useNavigate()
  const s = useSession()
  const trip = (useLocation().state ?? {}) as Trip
  const old = s.setup?.address
  const pinned = trip.lat !== undefined && trip.lng !== undefined ? { lat: trip.lat, lng: trip.lng }
    : old?.lat !== undefined && old.lng !== undefined ? { lat: old.lat, lng: old.lng } : null
  const area = trip.area
  const [v, setV] = useState<Record<Field, string>>(trip.lat !== undefined
    ? { house: old?.house ?? '', line: '', city: area?.city ?? '', state: area?.state ?? '', pin: area?.pin ?? '' }
    : { house: old?.house ?? '', line: old?.line ?? '', city: old?.city ?? '', state: old?.state ?? '', pin: old?.pin ?? '' })
  const [errors, setErrors] = useState<Partial<Record<PlantField, string>>>({})
  const form = useRef<HTMLFormElement>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  if (!pinned && !old) return <Navigate to="/add/plant/map" replace state={trip} />

  const save = (e: FormEvent) => {
    e.preventDefault()
    const address = { house: v.house.trim(), line: v.line.trim(), city: v.city.trim(), state: v.state.trim(), pin: v.pin.replace(/\s/g, ''), ...pinned }
    const { name: _, type: __, ...errs } = plantDetailsErrors({ address }, [])
    if (Object.keys(errs).length) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    s.update({ setup: { ...s.setup!, address } })
    haptic('tap')
    nav(trip.back !== undefined ? trip.back - historyIdx() : -1) // back to Plant Details, past the map
  }

  return (
    <div className="screen">
      <Header title="Full Address" onBack={() => nav(-1)} />
      <form ref={form} className="screen__body" id="address-form" onSubmit={save} noValidate>
        <div className="onb__content">
            <MenuList title="Pinned Location">
              <MenuItem icon={MapPointIcon} leading={pinned ? <span className="loc-mini" aria-hidden><Tiles at={pinned} z={16} top="70%" r={1} /><PinIcon className="loc-map__pin loc-mini__pin" /></span> : undefined} label={area?.name || (trip.lat === undefined && old?.line) || 'Pinned Location'}
                subtext={area ? [area.city, area.state].filter(Boolean).join(', ') : trip.lat === undefined && old ? `${old.city}, ${old.state}` : pinned ? `${pinned.lat.toFixed(5)}, ${pinned.lng.toFixed(5)}` : 'Not available'}
                trailing={<Button type="button" size={32} variant="tertiary" onClick={() => { haptic('tap'); nav('/add/plant/map', { state: { ...pinned, back: trip.back } }) }}>Change</Button>} />
            </MenuList>
          <div className="form-row">
            {FIELDS.map((f) => {
              const props = { label: f.label, placeholder: f.placeholder, autoComplete: f.auto, maxLength: f.k === 'pin' ? 7 : f.k === 'line' ? 160 : 80, value: v[f.k], error: errors[f.k],
                onChange: (e: { target: { value: string } }) => { setV((p) => ({ ...p, [f.k]: e.target.value })); setErrors((x) => ({ ...x, [f.k]: undefined })) } }
              return f.k === 'line' ? <div key={f.k} className="form-row__full"><Textarea {...props} rows={2} /></div> : <Input key={f.k} {...props} inputMode={f.inputMode} />
            })}
          </div>
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="address-form" block>Save Address</Button>
      </div>
    </div>
  )
}
