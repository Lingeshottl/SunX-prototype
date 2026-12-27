import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { DocumentTextIcon, GalleryIcon } from '@solar-icons/react/linear'
import { Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { Modal, Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { formatDate } from '../../lib/date'
import { FILE_ACCEPT, extOf, fileError, fileSize, type PlantFile, type ScanStatus } from '../../lib/files'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import '../settings/settings.css'

const DAY = 86_400_000
const SCAN_MS = 2500 // simulated malware scan; shortcut: the server reports the real result once uploads go anywhere
const demoFiles = (now: number): PlantFile[] => [
  { id: 1, name: 'Electricity Bill Nov 2026.pdf', size: 860_000, at: now - 9 * DAY, status: 'clean' },
  { id: 2, name: 'Rooftop Photo.jpg', size: 2_400_000, at: now - 40 * DAY, status: 'clean' },
  { id: 3, name: 'Installer Invoice.pdf', size: 310_000, at: now - 41 * DAY, status: 'rejected' },
]
const STATUS: Record<ScanStatus, { label: string; tone: 'neutral' | 'success' | 'error' }> = {
  scanning: { label: 'Scanning', tone: 'neutral' }, clean: { label: 'Safe', tone: 'success' }, rejected: { label: 'Blocked', tone: 'error' },
}

/** SX-066: the owner's private files for this plant (bills, photos, invoices). Every upload is scanned before it can be opened. */
export function PlantFiles() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const d = useDevices()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState<PlantFile | null>(null)
  const [deleting, setDeleting] = useState<PlantFile | null>(null)
  const [now, setNow] = useState(Date.now)
  const files = d.plant?.files ?? demoFiles(now)
  const status = (f: PlantFile): ScanStatus => (f.status === 'scanning' && now - f.at >= SCAN_MS ? 'clean' : f.status)
  const scanning = files.some((f) => status(f) === 'scanning')
  useEffect(() => { if (!scanning) return; const t = setTimeout(() => setNow(Date.now()), 500); return () => clearTimeout(t) }, [scanning, now])

  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // owner only: family and partners can't see files

  const save = (next: PlantFile[]) => { const u = s.user!; s.update(saveUser(s, { ...u, plants: u.plants!.map((x, i) => (i === d.own ? { ...x, files: next } : x)) })) }
  const upload = (f: File | undefined) => {
    if (!f) return
    const err = fileError(f.name, f.size)
    if (err) { haptic('error'); toast({ tone: 'error', message: err }); return }
    const at = Date.now()
    setNow(at)
    save([{ id: at, name: f.name, size: f.size, at, status: 'scanning', url: URL.createObjectURL(f) }, ...files])
  }
  const remove = (f: PlantFile) => { save(files.filter((x) => x.id !== f.id)); setDeleting(null); toast({ tone: 'success', message: 'File deleted' }) }

  return (
    <div className="screen">
      <Header title="Plant Files" onBack={() => nav(-1)} />
      <div className="screen__body settings">
        {files.length ? <MenuList>
          {files.map((f) => {
            const st = STATUS[status(f)]
            return <MenuItem key={f.id} icon={extOf(f.name) === 'pdf' ? DocumentTextIcon : GalleryIcon} label={f.name}
              subtext={`${extOf(f.name).toUpperCase()} · ${fileSize(f.size)} · ${formatDate(new Date(f.at))}`}
              badge={<Badge tone={st.tone} showIcon={false}>{st.label}</Badge>} onClick={() => setOpen(f)} />
          })}
        </MenuList> : <p className="t-14-regular text-secondary">No files yet.</p>}
      </div>
      <div className="screen__footer">
        <input ref={input} type="file" accept={FILE_ACCEPT} hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
        <Button block size={40} onClick={() => input.current?.click()}>Upload File</Button>
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name ?? 'File'}>
        {open && <div className="onb__form">
          {status(open) === 'rejected' && <p className="t-14-regular text-secondary">This file failed our security check, so it can't be opened. Delete it and upload a clean copy.</p>}
          {status(open) === 'scanning' && <p className="t-14-regular text-secondary">We're checking this file. You can open it in a moment.</p>}
          {status(open) === 'clean' && <a className="btn btn--40 btn--block" data-variant="secondary" href={open.url ?? 'data:text/plain,SunX demo file'} download={open.name} onClick={() => setOpen(null)}>Download</a>}
          <Button block size={40} variant="destructive-tertiary" onClick={() => { setDeleting(open); setOpen(null) }}>Delete</Button>
        </div>}
      </Modal>
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete File?"
        actions={<><Button block size={40} variant="destructive-primary" onClick={() => remove(deleting!)}>Delete</Button>
          <Button block size={40} variant="tertiary" onClick={() => setDeleting(null)}>Cancel</Button></>}>
        <p>{deleting?.name} will be permanently deleted.</p>
      </Dialog>
    </div>
  )
}
