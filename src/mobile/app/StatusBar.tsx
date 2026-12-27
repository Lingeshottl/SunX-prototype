import { WiFiIcon, SignalIcon, BatteryFullMinimalisticIcon } from '@solar-icons/react/bold'

// Fake Android status bar, only drawn inside the desktop preview frame (Figma: 412x52).
export function StatusBar() {
  return (
    <div className="status-bar t-14-medium" aria-hidden>
      <span>9:30</span>
      <span className="status-bar__camera" />
      <span className="status-bar__icons">
        <WiFiIcon size={16} />
        <SignalIcon size={16} />
        <BatteryFullMinimalisticIcon size={16} />
      </span>
    </div>
  )
}
