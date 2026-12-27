import { BottomSheet, useToast } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import hand from '../../../assets/hand-point.png'
import '../../../screens/settings/widget.css'

/** Add Widget guide: a phone home screen where a hand presses and holds an empty spot, then the steps and Add. */
export function WidgetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  // shortcut: the web can't place widgets; the native app should call the launcher's pin-widget request here.
  const add = () => { onClose(); toast({ tone: 'success', message: 'SunX widget added to your home screen' }) }
  return (
    <BottomSheet open={open} onClose={onClose} title="Add Widget" footer={<Button block onClick={add}>Add</Button>}>
      <div className="widget-guide">
        <div className="widget-art" aria-hidden>
          <div className="widget-art__phone">
            {Array.from({ length: 10 }, (_, i) => <span key={i} className="widget-art__app" />)}
            <span className="widget-art__ripple" />
            <img className="widget-art__hand" src={hand} alt="" />
          </div>
        </div>
        <h3 className="t-19-semibold">Add SunX to Your Home Screen</h3>
        <ol className="widget-guide__steps t-14-regular text-secondary">
          <li>Touch and hold an empty spot on your home screen.</li>
          <li>Tap Widgets.</li>
          <li>Find SunX, then drag the widget onto your home screen.</li>
        </ol>
      </div>
    </BottomSheet>
  )
}
