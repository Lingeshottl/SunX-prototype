import { useLocation, useNavigate } from 'react-router'
import { ChatRoundDotsIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { useSession } from '../../../app/session'
import { ago } from '../../../lib/date'
import { chatTitle } from '../../../lib/lumi'
import './assistant.css'

/** LumiAI › Chat History: past chats, newest first. Tapping one reopens it so you can carry on. */
export function History() {
  const nav = useNavigate()
  const { state } = useLocation()
  const { chats } = useSession().lumi
  return (
    <div className="screen">
      <Header center title="Chat History" onBack={() => nav(-1)} />
      <div className="screen__body ai-models">
        {chats.length ? (
          <MenuList>
            {chats.map((c) => <MenuItem key={c.id} icon={ChatRoundDotsIcon} label={chatTitle(c)} subtext={ago(c.at)} onClick={() => nav(`/ai?chat=${c.id}`, { state })} />)}
          </MenuList>
        ) : <p className="t-14-regular text-secondary ai-history__empty">No chats yet. Your conversations with Lumi will show up here.</p>}
      </div>
    </div>
  )
}
