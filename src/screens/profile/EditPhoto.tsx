import { useRef, useState } from 'react'
import { CameraIcon, GalleryAddIcon, TrashBinMinimalisticIcon } from '@solar-icons/react/linear'
import { MenuItem, MenuList } from '../../components/Display'
import { BottomSheet, useToast } from '../../components/Overlay'
import { Button } from '../../components/Button'
import { saveUser, useSession } from '../../app/session'
import { PhotoCrop } from './PhotoCrop'

// "Edit Image" button with its options sheet (take, upload, delete) and the crop step. Used under the Account avatar.
export function EditPhoto() {
  const s = useSession()
  const toast = useToast()
  const [photoSheet, setPhotoSheet] = useState(false)
  const [file, setFile] = useState<File | null>(null) // photo waiting to be cropped
  const camera = useRef<HTMLInputElement>(null), upload = useRef<HTMLInputElement>(null)
  if (!s.user) return null
  return (
    <>
      <Button size={28} variant="tertiary" onClick={() => setPhotoSheet(true)}>Edit Image</Button>
      <BottomSheet open={photoSheet} onClose={() => setPhotoSheet(false)} title="Profile Picture">
        <MenuList>
          <MenuItem icon={CameraIcon} label="Take Picture" onClick={() => camera.current?.click()} />
          <MenuItem icon={GalleryAddIcon} label="Upload from Device" onClick={() => upload.current?.click()} />
          {s.user.photo && <MenuItem icon={TrashBinMinimalisticIcon} label="Delete" tone="danger" trailing={null} onClick={() => {
            s.update(saveUser(s, { ...s.user!, photo: undefined })); setPhotoSheet(false); toast({ tone: 'success', message: 'Profile picture removed' })
          }} />}
        </MenuList>
      </BottomSheet>
      {/* capture opens the camera on phones; desktops fall back to the file picker. */}
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPhotoSheet(false) } e.target.value = '' }} />
      <input ref={upload} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPhotoSheet(false) } e.target.value = '' }} />
      {file && <PhotoCrop file={file} onCancel={() => setFile(null)} onSave={(photo) => {
        s.update(saveUser(s, { ...s.user!, photo })); setFile(null); toast({ tone: 'success', message: 'Profile picture updated' })
      }} />}
    </>
  )
}
