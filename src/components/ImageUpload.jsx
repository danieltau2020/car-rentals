import { useState } from 'react'
import toast from 'react-hot-toast'
import { UploadCloud, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Button } from './ui'

export default function ImageUpload({ value, onChange, folder = 'cars' }) {
  const [busy, setBusy] = useState(false)

  const upload = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file')
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5 MB')
    setBusy(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `${folder}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from('car-images').upload(path, file, { cacheControl: '3600', upsert: false })
      if (error) throw error
      const { data } = supabase.storage.from('car-images').getPublicUrl(path)
      onChange(data.publicUrl)
      toast.success('Photo uploaded')
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 sm:w-44">
        {value
          ? <img src={value} alt="Car" className="h-full w-full object-cover" />
          : <div className="grid h-full place-items-center text-xs text-slate-400">No photo</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="cursor-pointer">
          <span className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            <UploadCloud size={16} /> {busy ? 'Uploading…' : 'Upload photo'}
          </span>
          <input type="file" accept="image/*" className="hidden" disabled={busy}
            onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}><Trash2 size={15} /> Remove</Button>}
      </div>
    </div>
  )
}