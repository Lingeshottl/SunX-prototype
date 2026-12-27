import { useRef, useState, type ReactNode } from 'react'
import { CameraIcon, GalleryAddIcon, TrashBinMinimalisticIcon } from '@solar-icons/react/linear'
import { MenuItem, MenuList } from '../../components/Display'
import { BottomSheet, useToast } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import { PhotoCrop } from './PhotoCrop'

// "Edit Image" button with its options sheet (take, upload, delete) and the crop step. Used for the Account avatar and the plant photo.
// trigger: render your own opener (e.g. a list row) instead of the "Edit Image" button.
export function EditPhoto({ title, photo, onChange, trigger }: { title: string; photo?: string; onChange: (photo: string | undefined) => void; trigger?: (open: () => void) => ReactNode }) {
  const toast = useToast()
  const noun = title[0] + title.slice(1).toLowerCase() // toasts in sentence case: "Profile picture updated"
  const [photoSheet, setPhotoSheet] = useState(false)
  const [file, setFile] = useState<File | null>(null) // photo waiting to be cropped
  const camera = useRef<HTMLInputElement>(null), upload = useRef<HTMLInputElement>(null)
  return (
    <>
      {trigger ? trigger(() => setPhotoSheet(true)) : <Button size={28} variant="tertiary" onClick={() => setPhotoSheet(true)}>Edit Image</Button>}
      <BottomSheet open={photoSheet} onClose={() => setPhotoSheet(false)} title={title}>
        <MenuList>
          <MenuItem icon={CameraIcon} label="Take Picture" onClick={() => camera.current?.click()} />
          <MenuItem icon={GalleryAddIcon} label="Upload from Device" onClick={() => upload.current?.click()} />
          {photo && <MenuItem icon={TrashBinMinimalisticIcon} label="Delete" tone="danger" trailing={null} onClick={() => {
            onChange(undefined); setPhotoSheet(false); toast({ tone: 'success', message: `${noun} removed` })
          }} />}
        </MenuList>
      </BottomSheet>
      {/* capture opens the camera on phones; desktops fall back to the file picker. */}
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPhotoSheet(false) } e.target.value = '' }} />
      <input ref={upload} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPhotoSheet(false) } e.target.value = '' }} />
      {file && <PhotoCrop file={file} onCancel={() => setFile(null)} onSave={(photo) => {
        onChange(photo); setFile(null); toast({ tone: 'success', message: `${noun} updated` })
      }} />}
    </>
  )
}
