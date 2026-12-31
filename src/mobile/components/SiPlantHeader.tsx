import { useNavigate } from 'react-router'
import { ArrowLeftIcon } from '@solar-icons/react/linear'
import { HeaderAction } from './Display'
import { usePlants } from './PlantSheet'

/** What a partner (SI) sees on top of a customer's plant, in place of the customer's own header: back to their dashboard, with no plant picker or menu. */
export function SiPlantHeader() {
  const nav = useNavigate()
  const { current } = usePlants()
  return (
    <header className="header header--home" data-center>
      <HeaderAction icon={ArrowLeftIcon} label="Back to Dashboard" onClick={() => nav('/si/dashboard', { replace: true })} />
      <h1 className="header__title t-19-semibold">{current?.name}</h1>
      <div className="header__actions" /> {/* empty, as wide as the arrow: keeps the name centred */}
    </header>
  )
}
