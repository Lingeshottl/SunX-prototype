import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import logo from '../../../assets/luminous-logo-white.png'
import './onboarding.css'

export function Splash() {
  const nav = useNavigate()
  useEffect(() => {
    const id = setTimeout(() => nav('/sign-in', { replace: true }), 1500)
    return () => clearTimeout(id)
  }, [nav])
  return <div className="splash" role="img" aria-label="Luminous"><img src={logo} alt="" /></div>
}
