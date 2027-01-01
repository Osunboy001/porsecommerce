import { useRef, useState } from 'react'
import { ImagePlus, Loader2, Upload, X } from 'lucide-react'

export default function ImageDropzone({ label = 'Product images', value = [], onChange, uploadUrl, token, hint, max = 10 }) {
  const inputRef = useRef(null)
  const images = Array.isArray(value) ? value : []
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function upload(files) {
    const selected = Array.from(files ?? []).filter((file) => file.type.startsWith('image/'))
    if (!selected.length) {
      setError('Please choose image files')
      return
    }
    const room = max - images.length
    if (room <= 0) {
      setError(`You can add up to ${max} images`)
      return
    }
    setError('')
    setUploading(true)
    const queued = selected.slice(0, room)
    const added = []
    try {
      // The upload API accepts up to 10 files per request; send larger selections in batches.
      for (let offset = 0; offset < queued.length; offset += 10) {
        const body = new FormData()
        queued.slice(offset, offset + 10).forEach((file) => body.append('images', file))
        const response = await fetch(uploadUrl, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body,
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data?.error ?? `Upload failed (${response.status})`)
        added.push(...(data.urls ?? []))
      }
      if (added.length) onChange([...images, ...added])
      if (selected.length > room) {
        setError(`Only the first ${room} image${room === 1 ? '' : 's'} were added (max ${max})`)
      }
    } catch (err) {
      // Keep any batches that succeeded before the failure.
      if (added.length) onChange([...images, ...added])
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    upload(event.dataTransfer.files)
  }

  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold text-ink">{label}</span>
      <div
        onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-4 transition ${
          dragging ? 'border-purple-500 bg-purple-50' : 'border-black/10 bg-white hover:border-purple-300'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          {images.map((src, index) => (
            <div key={`${src}-${index}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-purple-50">
              <img src={src} alt={`Product image ${index + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(images.filter((_, position) => position !== index))}
                aria-label={`Remove image ${index + 1}`}
                className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-muted transition hover:text-rose-600"
              >
                <X size={12} />
              </button>
              {index === 0 && (
                <span className="absolute bottom-1 left-1 rounded bg-ink/80 px-1.5 py-0.5 text-[9px] font-bold text-white">MAIN</span>
              )}
            </div>
          ))}

          {images.length < max && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-label="Add images"
              className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border-2 border-dashed border-purple-200 bg-purple-50/50 text-purple-500 transition hover:border-purple-400 hover:text-purple-700"
            >
              <ImagePlus size={22} />
            </button>
          )}

          <div className="min-w-40 flex-1">
            <p className="text-sm font-semibold text-ink">{uploading ? 'Uploading…' : `${images.length} / ${max} images`}</p>
            <p className="mt-0.5 text-[11px] text-muted">Drag images here or choose files · JPEG, PNG, GIF, WebP · max 5MB each</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading || images.length >= max}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:underline disabled:opacity-50"
            >
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              {uploading ? 'Uploading…' : 'Choose images'}
            </button>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={(event) => { upload(event.target.files); event.target.value = '' }}
        />
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-[11px] font-medium text-rose-700">{error}</p>}
    </div>
  )
}
