import { Navigate } from 'react-router'
import { partnerView, useSession } from '../../../app/session'
import { SiPlantHeader } from '../../components/SiPlantHeader'
import { Home } from '../home/Home'

/** The customer's plant as their partner (SI) sees it: the customer's Home readings under the partner's own header. */
export function CustomerPlant() {
  const { user } = useSession()
  if (!partnerView(user)) return <Navigate to={user ? '/home' : '/sign-in'} replace />
  return <Home header={<SiPlantHeader />} />
}

/** /home: the customer's Home. A partner with a customer's plant open goes to their own page of it. */
export function HomeOrCustomerPlant() {
  return partnerView(useSession().user) ? <Navigate to="/si/plant" replace /> : <Home />
}
