import type { Notice } from './session'

const H = 3_600_000, D = 24 * H
// Sample notifications (copy from the notification spec). Newest first.
const SAMPLES: Omit<Notice, 'id' | 'at' | 'read'>[] = [
  { type: 'critical', title: 'Battery voltage is low', body: 'Your battery voltage has dropped to 10.8 V. Reduce your power use now to avoid a shutdown.', action: "Switch off appliances you don't need. If the voltage stays low, contact support.", cta: 'Contact Support' },
  { type: 'warning', title: 'Battery load is high', body: "Your appliances are drawing more power than your battery is designed for. Switch off appliances you don't need to protect your battery.", cta: 'View Usage' },
  { type: 'warning', title: 'Power cut expected in your area', body: 'A power cut is expected on 10-12-2026 from 10:00 to 14:00. Make sure your battery is charged and plan your usage around it.', cta: 'View Battery' },
  { type: 'info', title: 'Scheduled maintenance on 12-12-2026', body: 'Luminous Connect will be unavailable from 01:00 to 04:00 on 12-12-2026. Your solar system will keep running as usual. Thank you for your patience.' },
  { type: 'warning', title: 'Frequent power cuts in your area', body: 'Your area has had long power cuts over the past 3 days. Run only the appliances you need to make your battery last longer.', cta: 'View Battery' },
  { type: 'warning', title: 'Wi-Fi connection is unstable', body: 'Your data logger lost its Wi-Fi connection a few times this week, so some readings may be missing.', action: 'Make sure your router is on and within range of the data logger. Restart the router if the problem continues.', cta: 'Check Connection' },
  { type: 'info', title: 'Your green impact this week', body: 'Your solar system saved 50.28 kg of CO₂ this week, which is like planting 0.84 trees. Thank you for choosing clean energy.' },
  { type: 'tip', title: 'Time to check your battery water', body: "Topping up with distilled water keeps your battery healthy and helps it last longer. It's been 90 days since your last refill.", cta: 'Mark as Done' },
  { type: 'tip', title: 'Time to clean your solar panels', body: 'Dust can lower your generation. Rinse your panels with plain water early in the morning or in the evening.', cta: 'Mark as Done' },
  { type: 'info', title: 'Your green impact this month', body: 'Your solar system saved 171.38 kg of CO₂ this month, which is like planting 2.86 trees. Thank you for choosing clean energy.' },
  { type: 'warning', title: 'Generation was below estimate last month', body: 'Your system generated 312 kWh in November, 14% below the estimate of 363 kWh.', action: 'Make sure your panels are clean and not shaded. If generation stays low, contact support.', cta: 'View Report' },
  { type: 'warning', title: 'Solar generation was low last month', body: 'Your system generated 268 kWh in November, 22% less than in October.', action: 'Make sure your panels are clean and not shaded.', cta: 'View Report' },
  { type: 'warning', title: 'Your system was often offline', body: 'Your system went offline 9 times in November, so some readings may be missing.', action: 'Check that your Wi-Fi router and data logger are powered on. If this keeps happening, contact support.', cta: 'Contact Support' },
  { type: 'info', title: 'Great month for your solar system', body: 'Your system generated 402 kWh in November, 11% above the estimate of 363 kWh. Well done.', cta: 'View Report' },
]
const AGO = [0.5 * H, 2 * H, 5 * H, 1 * D, 1.5 * D, 2 * D, 3 * D, 4 * D, 5 * D, 7 * D, 8 * D, 8.5 * D, 9 * D, 10 * D]

export const sampleNotices = (now = Date.now()): Notice[] =>
  SAMPLES.map((n, i) => ({ ...n, id: i + 1, at: now - AGO[i], read: i > 4 }))
