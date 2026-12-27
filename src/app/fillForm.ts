import { DEMO_CODE } from '../lib/otp'
import { isoDay } from '../lib/onboarding'
import { SI_ID } from '../lib/siPlants'
import { demoSerial } from '../screens/addplant/parts'

const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
// Matched against the field's label (or aria-label, or placeholder). Contacts, names and serials that must be new are random, so filling twice still passes.
const VALUES: [RegExp, () => string][] = [
  [/verification code/i, () => DEMO_CODE],
  [/mobile|phone/i, () => `98${digits(8)}`],
  [/email/i, () => `demo.${digits(5)}@gmail.com`],
  [/first name/i, () => 'Priya'],
  [/last name/i, () => 'Sharma'],
  [/customer name/i, () => 'Priya Sharma'],
  [/plant name/i, () => `Demo Plant ${digits(4)}`],
  [/birth/i, () => '1994-01-01'],
  [/(purchase|start|end) date/i, () => isoDay(new Date())],
  [/^name$/i, () => 'My Device'],
  [/installation address/i, () => '12, 4th Cross, Indiranagar, Bengaluru 560038'],
  [/serial/i, () => demoSerial(location.hash.includes('/battery') ? 'LMB' : location.hash.includes('/solar') ? 'LMP' : location.hash.includes('/datalogger') ? 'SXDL' : '12A')()],
  [/password/i, () => 'sunx1234'],
  [/ssid/i, () => 'Home Wi-Fi'],
  [/investment/i, () => '250000'],
  [/integrator id/i, () => SI_ID],
  [/unit rate/i, () => '7.5'],
  [/fixed charge/i, () => '120'],
  [/taxes/i, () => '9'],
  [/type delete/i, () => 'DELETE'],
  [/went wrong/i, () => 'The inverter has shown a red light since this morning and the battery is not charging.'],
  [/feedback|improve/i, () => 'The app is easy to use. I would like more detail in the monthly report.'],
]

const nameOf = (el: HTMLInputElement | HTMLTextAreaElement) => el.labels?.[0]?.textContent || el.getAttribute('aria-label') || el.placeholder
/** Demo text for a field; anything not listed uses its own "e.g. …" example. */
const valueFor = (el: HTMLInputElement | HTMLTextAreaElement) =>
  VALUES.find(([re]) => re.test(nameOf(el)))?.[1]() ?? /^e\.g\. (.+)/.exec(el.placeholder)?.[1]

// React only sees a change made through the element's native setter, followed by an input event.
function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

async function until<T>(get: () => T): Promise<T> {
  for (let i = 0; i < 60 && !get(); i++) await new Promise((r) => setTimeout(r, 20))
  return get()
}

/** Dev only: fills every empty field of the open sheet or dialog, else of the screen, through its real controls. Never submits (a 6-digit code submits itself). */
export async function fillForm() {
  const sheets = document.querySelectorAll<HTMLElement>('#overlay-root [role="dialog"]')
  const root = sheets[sheets.length - 1] ?? document.querySelector<HTMLElement>('.app-viewport')
  if (!root) return
  const all = <T extends HTMLElement>(q: string) => [...root.querySelectorAll<T>(q)]

  for (const el of all<HTMLInputElement>('input[type="checkbox"]:not(:checked, :disabled)')) el.click()
  for (const group of all('[role="radiogroup"]')) if (!group.querySelector('[aria-checked="true"]')) group.querySelector<HTMLElement>('[role="radio"]')?.click()

  for (const el of all('.select__trigger:has([data-placeholder])')) {
    el.click()
    // Mobile: from this field's own menu, as the previous one may still be animating out. Web: menus open over the page.
    const option = await until(() => el.parentElement!.querySelector<HTMLElement>('[role="option"] button') ?? document.querySelector<HTMLElement>('.popover [role="option"]'))
    option?.click()
    await until(() => !document.querySelector('.popover'))
  }
  // Mobile's date wheels; the web version has plain date fields, filled with the text below.
  for (const el of all<HTMLInputElement>('input[readonly][aria-haspopup="dialog"]')) {
    if (el.value) continue
    el.click()
    const done = await until(() => document.querySelector<HTMLElement>('.sheet--picker .sheet__footer button'))
    if (/birth/i.test(nameOf(el))) { // the wheel starts on today
      const year = [...document.querySelectorAll<HTMLElement>('.sheet--picker [aria-label="Year"] .wheel__item')].find((x) => x.textContent === '1994')
      const wheel = year?.parentElement
      if (wheel) { wheel.scrollTop = [...wheel.children].indexOf(year) * year.offsetHeight; await until(() => year.dataset.selected) }
    }
    done?.click()
    await until(() => !document.querySelector('.sheet--picker'))
  }
  // Text last: a choice above can add a field, and a full code moves on to the next screen.
  for (const el of all<HTMLInputElement | HTMLTextAreaElement>('input:not([type="checkbox"], [type="file"], [type="search"], [type="range"]), textarea')) {
    const value = !el.value && !el.disabled && !el.readOnly && valueFor(el)
    if (!value) continue
    type(el, value)
    await new Promise((r) => setTimeout(r)) // let React re-render: some forms spread their last state into each change
  }
}
