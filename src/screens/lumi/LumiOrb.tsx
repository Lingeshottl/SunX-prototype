import { useState } from 'react'
import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { Header } from '../../components/Display'
import { LumiMascot } from '../../components/LumiMascot'
import { LumiEyes } from '../../components/LumiEyes'
import { haptic } from '../../lib/haptics'
import './lumi-orb.css'

// Dev design page (/#/lumi): the LumiAI mascot orb, large, with its float, halo and hover/tap microinteractions.
export function LumiOrb() {
  const nav = useNavigate()
  const [pokes, setPokes] = useState(0)

  return (
    <div className="lumi" data-theme="dark">
      <Header title="LumiAI Orb" onBack={() => nav('/')} />
      <div className="lumi__stage">
        <motion.button type="button" className="lumi__float" aria-label="LumiAI" whileTap={{ scale: 0.94 }}
          onClick={() => { haptic('tap'); setPokes((n) => n + 1) }}>
          <span className="lumi__glow" />
          <LumiMascot pokes={pokes} />
        </motion.button>
        <p className="lumi__hint t-14-medium text-secondary">Move around it, hover or tap it</p>
        <div className="lumi__saved">
          <LumiEyes />
          <p className="t-12-regular text-secondary">Saved variant: star eyes</p>
        </div>
      </div>
    </div>
  )
}
