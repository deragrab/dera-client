import { API_URL, ApiError, DEMO } from '../lib/api'
import { useStaffAuth } from '../lib/stores'

export type UploadPurpose = 'products' | 'campaigns'

const CHUNK = 6 * 1024 * 1024 // Cloudinary accepts chunks of 5 MB or more (except the last)

interface Signature {
  timestamp: number
  signature: string
  folder: string
  apiKey: string
  cloudName: string
  /** Extra signed options, e.g. the hero video versions to make after upload. Sent as-is. */
  params?: Record<string, string>
}

/** POST one request with upload progress (fetch has no upload progress). */
function post(url: string, body: FormData, headers: Record<string, string>, onProgress: (loaded: number) => void): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v))
    xhr.upload.onprogress = (e) => onProgress(e.loaded)
    xhr.onload = () => {
      let json: Record<string, unknown> = {}
      try {
        json = JSON.parse(xhr.responseText)
      } catch {
        /* empty */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(json)
      else reject(new ApiError(xhr.status, (json.error as { message?: string })?.message ?? 'Upload failed. Check your connection and try again.'))
    }
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed. Check your connection and try again.'))
    xhr.send(body)
  })
}

/**
 * Uploads straight from the browser to Cloudinary with a signature from the Dera API,
 * so large videos never pass through our server. Files over 6 MB go up in chunks.
 * In demo mode (no backend) it returns a local blob: URL so the preview still plays the file.
 */
export async function uploadToCloudinary(file: File, purpose: UploadPurpose, onProgress?: (pct: number) => void): Promise<string> {
  if (DEMO) {
    for (let p = 0; p <= 100; p += 20) {
      onProgress?.(p)
      await new Promise((r) => setTimeout(r, 120))
    }
    return URL.createObjectURL(file)
  }

  const token = useStaffAuth.getState().token
  const kind = file.type.startsWith('video/') ? 'video' : 'image'
  const res = await fetch(`${API_URL}/api/uploads/signature?purpose=${purpose}&kind=${kind}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new ApiError(res.status, 'Could not start the upload. Sign in again and retry.')
  const sig = (await res.json()) as Signature
  if (!sig.cloudName || !sig.apiKey) throw new ApiError(503, 'Cloudinary is not set up yet. Add the CLOUDINARY_* keys to the backend .env.')

  const url = `https://api.cloudinary.com/v1_1/${sig.cloudName}/${kind}/upload`
  const fields = (blob: Blob) => {
    const f = new FormData()
    f.append('file', blob, file.name)
    f.append('api_key', sig.apiKey)
    f.append('timestamp', String(sig.timestamp))
    f.append('signature', sig.signature)
    f.append('folder', sig.folder)
    Object.entries(sig.params ?? {}).forEach(([k, v]) => f.append(k, v))
    return f
  }

  if (file.size <= CHUNK) {
    const out = await post(url, fields(file), {}, (n) => onProgress?.(Math.round((n / file.size) * 100)))
    return out.secure_url as string
  }

  const uploadId = `dera-${Date.now()}-${Math.random().toString(36).slice(2)}`
  let out: Record<string, unknown> = {}
  for (let start = 0; start < file.size; start += CHUNK) {
    const end = Math.min(start + CHUNK, file.size)
    out = await post(url, fields(file.slice(start, end)), { 'X-Unique-Upload-Id': uploadId, 'Content-Range': `bytes ${start}-${end - 1}/${file.size}` }, (n) =>
      onProgress?.(Math.round(((start + n) / file.size) * 100)),
    )
  }
  return out.secure_url as string
}

/**
 * The link saved for a hero video: the plain Cloudinary original. The homepage never plays it
 * directly; it asks for the 1920×1080, tablet or phone version Cloudinary made at upload
 * (see lib/media.ts), and only falls back to the original if that version isn't ready.
 */
export const optimisedVideoUrl = (url: string) => url.replace('/upload/q_auto,f_auto/', '/upload/')

/** A still frame from a Cloudinary video, used as the poster. `second` picks the frame. */
export const posterFromVideo = (url: string, second = 1) =>
  url.includes('res.cloudinary.com') ? url.replace(/\/upload\/(q_auto,f_auto\/)?/, `/upload/so_${second}/`).replace(/\.(mp4|mov|webm|m4v)(\?.*)?$/i, '.jpg') : ''
