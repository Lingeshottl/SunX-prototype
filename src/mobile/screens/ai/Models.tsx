import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { RefreshIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Button, Spinner } from '../../../components/Button'
import { Toggle } from '../../components/Controls'
import { Dialog, useToast } from '../../components/Overlay'
import { LumiMascot } from '../../../components/LumiMascot'
import { useSession } from '../../../app/session'
import { FREE_GB, MODELS, type ModelId } from '../../../lib/lumi'
import { Progress, useDownload } from './Assistant'
import './assistant.css'

const UPDATE = { version: '1.1.0', sizeGb: 0.12 } // shortcut: demo update, always offered; read from Luminous's model server once there is one
const IDS = Object.keys(MODELS) as ModelId[]

/** LumiAI › Manage Models: on-device models (simulated). Download and delete them here; the chat's model picker chooses which one answers. */
export function Models() {
  const nav = useNavigate()
  const { state } = useLocation()
  const s = useSession()
  const toast = useToast()
  const { model, installed } = s.lumi
  const [ask, setAsk] = useState<ModelId | null>(null) // model waiting for delete confirmation
  const [update, setUpdate] = useState<'idle' | 'checking' | 'available' | 'latest'>('idle')
  const [job, setJob] = useState<ModelId | 'update' | null>(null) // what is downloading
  const dl = useDownload(() => {
    if (job === 'update') { setUpdate('latest'); toast({ tone: 'success', message: 'Lumi Is Up to Date' }) }
    else if (job) { s.update({ lumi: { ...s.lumi, installed: [...s.lumi.installed, job] } }); toast({ tone: 'success', message: `${MODELS[job].name} Downloaded` }) }
    setJob(null)
    dl.reset()
  })
  const busy = job !== null
  const check = () => { setUpdate('checking'); setTimeout(() => setUpdate('available'), 1200) }
  const run = (j: ModelId | 'update') => { setJob(j); dl.start() }
  const rest = installed.filter((id) => id !== ask) // what's left after the pending delete
  const remove = () => {
    setAsk(null)
    s.update({ lumi: { ...s.lumi, installed: rest, model: model === ask ? rest[0] ?? null : model } })
    toast({ tone: 'success', message: 'Model Deleted' })
  }
  const usedGb = installed.reduce((t, id) => t + MODELS[id].sizeGb, 0)

  return (
    <div className="screen">
      <Header center title="LumiAI Settings" onBack={() => nav(-1)} />
      <div className="screen__body ai-models">
        {model ? <>
          {busy && dl.pct !== null && (
            <Progress pct={dl.pct} sizeGb={job === 'update' ? UPDATE.sizeGb : MODELS[job!].sizeGb} label={job === 'update' ? `Updating to ${UPDATE.version}` : `Downloading ${MODELS[job!].name}`} />
          )}
          <MenuList title="Models">
            {IDS.map((id) => (
              <MenuItem key={id} label={MODELS[id].name} subtext={`${MODELS[id].maker} · ${MODELS[id].params} · ${MODELS[id].sizeGb} GB. ${MODELS[id].desc}`}
                trailing={installed.includes(id) ? <Button size={32} variant="destructive-secondary" disabled={busy} onClick={() => setAsk(id)}>Delete</Button>
                  : job === id ? <Spinner size="sm" />
                  : <Button size={32} disabled={busy} onClick={() => run(id)}>Download</Button>} />
            ))}
          </MenuList>
          <MenuList title="Updates">
            <MenuItem icon={RefreshIcon} label="Check for Updates"
              subtext={{ idle: 'See if a newer version is ready', checking: 'Checking…', available: `Version ${UPDATE.version} is ready · ${UPDATE.sizeGb * 1000} MB`, latest: 'You have the latest version' }[update]}
              trailing={update === 'checking' ? <Spinner size="sm" /> : update === 'available' ? <Button size={32} disabled={busy} onClick={() => run('update')}>Update</Button> : undefined}
              onClick={busy || update === 'checking' || update === 'available' ? undefined : check} />
            <MenuItem label="Download on Wi-Fi Only" trailing={<Toggle hideLabel label="Download on Wi-Fi Only" checked={s.lumi.wifiOnly} onChange={(v) => s.update({ lumi: { ...s.lumi, wifiOnly: v } })} />} />
          </MenuList>
          <MenuList title="Storage">
            <MenuItem label="Used by Lumi" value={`${usedGb.toFixed(2)} GB`} />
            <MenuItem label="Free on This Phone" value={`${FREE_GB} GB`} />
          </MenuList>
        </> : (
          <div className="ai-models__empty">
            <div className="ai__hero ai__hero--sm"><LumiMascot /></div>
            <p className="t-17-semibold">No Model Installed</p>
            <p className="t-14-regular text-secondary">Lumi needs a model on your phone to answer questions.</p>
            <Button onClick={() => nav('/ai?step=install', { state })}>Download a Model</Button>
          </div>
        )}
      </div>
      <Dialog open={ask !== null} onClose={() => setAsk(null)} title={`Delete ${ask ? MODELS[ask].name : 'Model'}?`}
        actions={<><Button block size={40} variant="destructive-primary" onClick={remove}>Delete</Button>
          <Button block size={40} variant="ghost" onClick={() => setAsk(null)}>Cancel</Button></>}>
        This frees {ask && MODELS[ask].sizeGb} GB. {!rest.length ? "You'll need to download a model again to use Lumi." : ask === model ? `Lumi will switch to ${MODELS[rest[0]].name}.` : ''}
      </Dialog>
    </div>
  )
}
