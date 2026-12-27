// Figma repeats one sample question; the rest is placeholder copy in the same voice until real articles exist.
export type Faq = { id: string; category: string; q: string; a: string }

export const FAQS: Faq[] = [
  { id: 'install-time', category: 'Installation', q: 'How Long Does a Rooftop Solar Installation Take?',
    a: 'Most 3-5 kW home systems are installed in 1-2 days after the site survey. Net-metering approval from your DISCOM usually takes 2-4 weeks, after which your plant can export surplus units to the grid.' },
  { id: 'install-roof', category: 'Installation', q: 'Do I Need to Make Changes to My Roof?',
    a: 'Usually not. Our installer checks the roof during the site survey and uses mounting structures that suit concrete, tin and tiled roofs. Plan for about 100 sq ft of shade-free space per kW.' },
  { id: 'clean-often', category: 'Cleaning', q: 'How Often Should I Clean My Panels?',
    a: 'Once a month is enough for most homes. Clean more often in dusty areas or after a dust storm, and early in the morning while the panels are cool.' },
  { id: 'clean-how', category: 'Cleaning', q: 'What Should I Use to Clean My Panels?',
    a: 'Plain water and a soft cloth or sponge. Avoid detergents, pressure washers and abrasive brushes, as they can scratch the glass and reduce output.' },
  { id: 'gen-low', category: 'Generation', q: 'Why Is My Generation Low on Some Days?',
    a: 'Clouds, rain, haze and shorter winter days all reduce output, so some change from day to day is normal. If it stays low in clear weather, check your panels for dust or new shade, then raise a service ticket.' },
  { id: 'gen-night', category: 'Generation', q: 'Do Solar Panels Work at Night?',
    a: 'No. Panels need daylight to make power. At night your home runs on your battery if you have one, or on the grid.' },
  { id: 'bill-net', category: 'Billing', q: 'What Is Net Metering?',
    a: 'With net metering, the surplus units your plant sends to the grid are set off against the units you take from it. The rules and rates depend on your state and DISCOM.' },
  { id: 'app-offline', category: 'App', q: 'Why Does My Plant Show as Offline?',
    a: 'The app shows this when your data logger stops sending readings. Check that your Wi-Fi router and data logger are switched on, and update the Wi-Fi details in Plant Settings if your network has changed.' },
]

export const CATEGORIES = [...new Set(FAQS.map((f) => f.category))]

// Case-insensitive match on question or answer, optionally within one category.
export const searchFaqs = (query: string, category: string | null, list = FAQS) => {
  const q = query.trim().toLowerCase()
  return list.filter((f) => (!category || f.category === category) && (!q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)))
}
