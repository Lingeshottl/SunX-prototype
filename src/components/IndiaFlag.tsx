// Windows has no flag emoji glyphs (🇮🇳 shows as "IN"), so the flag is drawn.
export function IndiaFlag() {
  return (
    <svg className="flag" viewBox="0 0 18 12" aria-label="India" role="img">
      <rect width="18" height="4" fill="#FF9933" />
      <rect y="4" width="18" height="4" fill="#FFFFFF" />
      <rect y="8" width="18" height="4" fill="#138808" />
      <circle cx="9" cy="6" r="1.6" fill="none" stroke="#000080" strokeWidth="0.5" />
    </svg>
  )
}
