import { useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { MagnifierIcon } from '@solar-icons/react/linear'
import { Modal } from '../../components/Overlay'
import { Input } from '../../components/Field'
import { findSettings, isCurrent, OWNER_SETTINGS, Partner, PARTNER_SETTINGS } from '../../app/nav'
import './settings.css'

/** Settings, over the page it was opened from: its sections on the left, the open one on the right. */
export function SettingsDialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const nav = useNavigate()
  const { pathname, search } = useLocation()
  const partner = useContext(Partner)
  const [query, setQuery] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), []) // overlays need the shell's overlay root, which isn't there yet when the app starts on a settings page
  useEffect(() => { if (!open) setQuery('') }, [open])
  const groups = findSettings(partner ? PARTNER_SETTINGS : OWNER_SETTINGS, query)
  return (
    <Modal open={ready && open} onClose={onClose} title="Settings" className="modal--settings">
      <div className="settings-nav">
        <Input type="search" aria-label="Search Settings" placeholder="Search" autoComplete="off" leadingIcon={MagnifierIcon} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && query.trim() && groups[0]) nav(groups[0][0]!.to) }} />
        <nav className="settings-nav__list" aria-label="Settings">
          {groups.map((g) => (
            <div key={g[0]!.to} className="settings-nav__group">
              {g.map((x) => <Link key={x.to} to={x.to} className="settings-nav__item t-14-medium" aria-current={isCurrent(x.to, pathname, search) ? 'page' : undefined}><x.icon />{x.label}</Link>)}
            </div>
          ))}
          {!groups.length && <p className="settings-nav__none t-14-regular text-secondary" role="status">No results for “{query.trim()}”</p>}
        </nav>
      </div>
      <div className="settings-page">{children}</div>
    </Modal>
  )
}
