import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { CloseIcon, PhoneCallingIcon, WrenchIcon } from '@solar-icons/react/linear'
import { AddCircleIcon } from '@solar-icons/react/bold'
import { Button } from '../../components/Button'
import { Header } from '../../components/Display'
import { Textarea } from '../../components/Field'
import { Dialog, Select, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { newRequest, type IssueCategory, type IssueDraft, type SupportType } from '../../lib/service'
import { phoneField } from '../../lib/validate'
import { haptic } from '../../lib/haptics'
import './service.css'

const CATEGORIES: IssueCategory[] = ['Application', 'Inverter', 'Battery', 'Solar Panels', 'Others']
const SUPPORT: SupportType[] = ['Service Visit', 'Callback']
const MAX_TEXT = 500, MIN_TEXT = 10, MAX_PHOTOS = 4

/** Report an Issue (Help Centre, Service History): the one form for problems and service requests. A sent form shows in Service History as a pending Request. */
export function ReportIssue() {
  const nav = useNavigate()
  const s = useSession()
  const toast = useToast()
  const draft: IssueDraft | undefined = useLocation().state?.draft
  const plants = s.user?.plants ?? []
  const open = s.user?.current?.startsWith('own:') ? Number(s.user.current.slice(4)) : 0
  const [plant, setPlant] = useState(String(open < plants.length ? open : 0))
  const [category, setCategory] = useState<IssueCategory | null>(draft?.category ?? null)
  const [text, setText] = useState(draft?.text ?? '')
  const [photos, setPhotos] = useState<string[]>([]) // object URLs for the previews
  const [support, setSupport] = useState<SupportType | null>(draft?.support ?? null)
  const [tried, setTried] = useState(false)
  const [discard, setDiscard] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const u = s.user

  const short = text.trim().length < MIN_TEXT
  const dirty = category !== (draft?.category ?? null) || text.trim() !== (draft?.text ?? '') || photos.length > 0 || support !== (draft?.support ?? null)
  const back = () => (dirty ? setDiscard(true) : nav(-1))

  // shortcut: photos stay on this device as previews and are not uploaded; send them with the request once there is a backend.
  const addPhotos = (files: FileList | null) => {
    const picked = [...(files ?? [])] // copy now: clearing the input below empties the live FileList
    setPhotos((p) => [...p, ...picked.slice(0, MAX_PHOTOS - p.length).map((f) => URL.createObjectURL(f))])
    if (file.current) file.current.value = '' // lets the same photo be picked again after removing it
  }
  const removePhoto = (url: string) => { URL.revokeObjectURL(url); setPhotos((p) => p.filter((x) => x !== url)) }

  const submit = () => {
    setTried(true)
    if (!category || short || !support) { haptic('error'); return }
    // shortcut: a random ticket number kept in this session; Luminous's service system issues it once there is a backend.
    const ref = `SR-${10000 + Math.floor(Math.random() * 90000)}`
    const req = newRequest(plants.length ? Number(plant) : -1, category, support, text.trim(), new Date(), ref)
    s.update(saveUser(s, { ...u, requests: [...(u.requests ?? []), req] }))
    photos.forEach(URL.revokeObjectURL)
    toast({ tone: 'success', message: `Request Sent · ${ref}` })
    nav('/service-history', { replace: true })
  }

  const hint = support === 'Service Visit' ? 'The Service Team will call to schedule a visit.'
    : support === 'Callback' ? `We'll call you on +91 ${phoneField(u.phone)}.` : null

  return (
    <div className="screen">
      <Header title="Report an Issue" />
      <div className="screen__body">
      <form className="panel" onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {plants.length > 1 && <Select label="Plant" value={plant} onChange={setPlant}
          options={plants.map((p, i) => ({ value: String(i), label: p.name ?? `Plant ${i + 1}` }))} />}

        <Select label="Where Is the Issue?" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          error={tried && !category ? 'Choose where the issue is' : undefined} />

        <div className="issue__group">
          <Textarea label="What Went Wrong?" placeholder="Describe what happened, when it started, and any error shown" maxLength={MAX_TEXT}
            value={text} onChange={(e) => setText(e.target.value)} error={tried && short ? `Describe the issue in at least ${MIN_TEXT} characters` : undefined} />
          <p className="issue__count t-12-regular text-secondary" aria-live="polite">{text.length}/{MAX_TEXT}</p>
        </div>

        <fieldset className="issue__group">
          <legend className="t-14-semibold">Photos <span className="text-secondary">(Optional)</span></legend>
          <div className="issue__photos">
            {photos.map((url, i) => (
              <span key={url} className="issue__photo">
                <img src={url} alt={`Photo ${i + 1}`} />
                <button type="button" className="issue__remove" aria-label={`Remove Photo ${i + 1}`} onClick={() => removePhoto(url)}><CloseIcon /></button>
              </span>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="issue__add t-12-medium" onClick={() => file.current?.click()}>
                <AddCircleIcon />Add Photo
              </button>
            )}
          </div>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
          <p className="t-12-regular text-secondary">Up to {MAX_PHOTOS} photos.</p>
        </fieldset>

        <fieldset className="issue__group">
          <legend className="t-14-semibold">Support Needed</legend>
          <div className="issue__options" role="radiogroup" aria-label="Support Needed">
            {SUPPORT.map((x) => (
              <button key={x} type="button" role="radio" aria-checked={support === x} className="issue__option t-14-medium" onClick={() => { haptic('tap'); setSupport(x) }}>
                {x === 'Callback' ? <PhoneCallingIcon /> : <WrenchIcon />}{x === 'Callback' ? 'Callback from the Service Team' : x}
              </button>
            ))}
          </div>
          {hint && <p className="t-12-regular text-secondary">{hint}</p>}
          {tried && !support && <p className="issue__error t-12-regular" role="alert">Choose the support you need</p>}
        </fieldset>

        <div className="form-actions"><Button variant="tertiary" onClick={back}>Cancel</Button><Button type="submit">Submit</Button></div>
      </form>
      </div>

      <Dialog open={discard} onClose={() => setDiscard(false)} title="Discard This Request?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={() => { photos.forEach(URL.revokeObjectURL); nav(-1) }}>Discard</Button>
          <Button block size={40} variant="tertiary" onClick={() => setDiscard(false)}>Keep Editing</Button></>}>
        What you've entered will be lost.
      </Dialog>
    </div>
  )
}
