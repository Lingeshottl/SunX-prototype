import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { Select } from '../../components/Overlay'
import { SegmentedControl } from '../../components/Controls'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { DISCOMS, STATES, type Tariff } from '../../lib/tariff'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'

type Source = Tariff['source']
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))
const num = (v: string) => (v.trim() === '' ? NaN : Number(v))

/** Tariff: pick the plan from the tariff table, or type the rates from the electricity bill. */
export function TariffPage() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const t = d.plant?.tariff && typeof d.plant.tariff === 'object' ? d.plant.tariff : undefined
  const table = t?.source === 'table' ? t : undefined, bill = t?.source === 'bill' ? t : undefined
  const [source, setSource] = useState<Source>(t?.source ?? 'table')
  const [pick, setPick] = useState({ state: table?.state ?? '', discom: table?.discom ?? '', category: table?.category ?? '', slab: table?.slab ?? '', tou: table?.tou ?? '' })
  const [rates, setRates] = useState({ unitRate: bill ? String(bill.unitRate) : '', fixedCharge: bill ? String(bill.fixedCharge) : '', taxes: bill ? String(bill.taxes) : '' })
  const [tried, setTried] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only

  const discoms = DISCOMS.filter((x) => x.state === pick.state)
  const discom = discoms.find((x) => x.name === pick.discom)
  const slabs = discom?.categories[pick.category] ?? []
  // Changing a choice clears the ones below it, since their options depend on it.
  const choose = (k: keyof typeof pick) => (v: string) => setPick((p) => {
    const order = ['state', 'discom', 'category', 'slab', 'tou'] as const, i = order.indexOf(k)
    return { ...p, [k]: v, ...Object.fromEntries(order.slice(i + 1).filter((x) => x !== 'tou' || i < 2).map((x) => [x, ''])) }
  })

  const req = (v: string, what: string) => (tried && !v ? `Select ${what}` : undefined)
  const rateErr = (v: string, what: string, min = 0) => !tried ? undefined : Number.isNaN(num(v)) ? `Enter ${what}` : num(v) < min ? `${what[0].toUpperCase()}${what.slice(1)} can't be negative` : undefined
  const save = () => {
    setTried(true)
    const next: Tariff | null = source === 'table'
      ? (Object.values(pick).every(Boolean) ? { source, ...pick } : null)
      : ([rates.unitRate, rates.fixedCharge, rates.taxes].every((v) => num(v) >= 0) && num(rates.unitRate) > 0
        ? { source, unitRate: num(rates.unitRate), fixedCharge: num(rates.fixedCharge), taxes: num(rates.taxes) } : null)
    if (!next) { haptic('error'); return }
    const user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((p, i) => (i === d.own ? { ...p, tariff: next } : p)) }))
    nav(-1)
  }

  return (
    <div className="screen">
      <Header title="Tariff" onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <SegmentedControl label="Tariff Source" value={source} onChange={(v) => { setSource(v); setTried(false) }}
          options={[{ value: 'table', label: 'Tariff Table' }, { value: 'bill', label: 'From Your Bill' }]} />
        {source === 'table' ? <div className="form-row">
          <Select label="State" value={pick.state || null} onChange={choose('state')} options={opts(STATES)} error={req(pick.state, 'your state')} />
          <Select label="DISCOM" value={pick.discom || null} onChange={choose('discom')} options={opts(discoms.map((x) => x.name))}
            placeholder={pick.state ? 'Select' : 'Select a State First'} error={req(pick.discom, 'your DISCOM')} />
          <Select label="Category" value={pick.category || null} onChange={choose('category')} options={opts(Object.keys(discom?.categories ?? {}))}
            placeholder={discom ? 'Select' : 'Select a DISCOM First'} error={req(pick.category, 'a category')} />
          <Select label="Slab" value={pick.slab || null} onChange={choose('slab')} options={slabs.map(([x, r]) => ({ value: x, label: `${x} · ₹${r.toFixed(2)}/unit` }))}
            placeholder={pick.category ? 'Select' : 'Select a Category First'} error={req(pick.slab, 'a slab')} />
          <Select label="Time-of-Use" value={pick.tou || null} onChange={choose('tou')} options={opts(discom?.tou ?? [])}
            placeholder={discom ? 'Select' : 'Select a DISCOM First'} error={req(pick.tou, 'a time-of-use plan')} />
        </div> : <>
          <p className="t-14-regular text-secondary">Copy these from your latest electricity bill.</p>
          <div className="form-row">
          <Input label="Unit Rate" prefix="₹" trailing={<span className="t-14-regular text-secondary">/unit</span>} inputMode="decimal" value={rates.unitRate}
            onChange={(e) => setRates((r) => ({ ...r, unitRate: e.target.value }))} error={rateErr(rates.unitRate, 'the unit rate') ?? (tried && num(rates.unitRate) === 0 ? 'Enter the unit rate' : undefined)} />
          <Input label="Fixed Charge" prefix="₹" trailing={<span className="t-14-regular text-secondary">/month</span>} inputMode="decimal" value={rates.fixedCharge}
            onChange={(e) => setRates((r) => ({ ...r, fixedCharge: e.target.value }))} error={rateErr(rates.fixedCharge, 'the fixed charge')} />
          <Input label="Taxes" trailing={<span className="t-14-regular text-secondary">%</span>} inputMode="decimal" value={rates.taxes}
            onChange={(e) => setRates((r) => ({ ...r, taxes: e.target.value }))} error={rateErr(rates.taxes, 'taxes')} />
          </div>
        </>}
      </div>
      <div className="screen__footer"><Button block onClick={save}>Save</Button></div>
    </div>
  )
}
