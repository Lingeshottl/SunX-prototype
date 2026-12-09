// Figma repeats one sample question; the rest is placeholder copy in the same voice until real articles exist.
export type Faq = { id: string; category: string; q: string; a: string }

export const FAQS: Faq[] = [
  { id: 'install-time', category: 'Installation', q: 'How long does a rooftop solar installation take?',
    a: 'Most 3-5 kW home systems are installed in 1-2 days after the site survey. Net-metering approval from your DISCOM usually takes 2-4 weeks, after which your plant can export surplus units to the grid.' },
  { id: 'install-roof', category: 'Installation', q: 'Do I need to make changes to my roof?',
    a: 'Usually not. Our installer checks the roof during the site survey and uses mounting structures that suit concrete, tin and tiled roofs. Plan for about 100 sq ft of shade-free space per kW.' },
  { id: 'clean-often', category: 'Cleaning', q: 'How often should I clean my panels?',
    a: 'Once a month is enough for most homes. Clean more often in dusty areas or after a dust storm, and early in the morning while the panels are cool.' },
  { id: 'clean-how', category: 'Cleaning', q: 'What should I use to clean my panels?',
    a: 'Plain water and a soft cloth or sponge. Avoid detergents, pressure washers and abrasive brushes, as they can scratch the glass and reduce output.' },
]

export const CATEGORIES = [...new Set(FAQS.map((f) => f.category))]

// Case-insensitive match on question or answer, optionally within one category.
export const searchFaqs = (query: string, category: string | null, list = FAQS) => {
  const q = query.trim().toLowerCase()
  return list.filter((f) => (!category || f.category === category) && (!q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)))
}
