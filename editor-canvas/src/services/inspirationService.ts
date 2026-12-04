import type { CanvasImage } from '../types'

export interface InspirationCategoryOption {
  id: string
  label: string
}

export const INSPIRATION_CATEGORIES: InspirationCategoryOption[] = [
  { id: 'share_card', label: '分享卡片' },
  { id: 'moments', label: '朋友圈' },
  { id: 'poster', label: '海报' },
  { id: 'long_image', label: '长图文' },
  { id: 'detail_page', label: '详情页' },
  { id: 'main_image', label: '主图' },
  { id: 'scene_compose', label: '场景合成' },
  { id: 'ai_model', label: 'AI模特' },
  { id: 'ai_tryon', label: 'AI换装' },
  { id: 'ai_wearable', label: 'AI穿戴' },
  { id: 'ai_pose', label: 'AI裂变姿势' },
]

export interface PublishInspirationOptions {
  category: string
  tags: string[]
}

export interface PublishSingleResult {
  post: any
  alreadyPublished: boolean
}

export interface PublishBatchResult {
  published: number
  alreadyPublished: number
  failed: Array<{ image: CanvasImage; error: string }>
}

async function ensureServerImageUrl(image: CanvasImage): Promise<string> {
  const rawUrl = String(image.url || '').trim()
  if (!rawUrl) {
    throw new Error('图片地址为空')
  }
  if (!rawUrl.startsWith('data:') && !rawUrl.startsWith('blob:')) {
    return rawUrl
  }
  const blobResp = await fetch(rawUrl)
  if (!blobResp.ok) {
    throw new Error('无法读取本地图片内容')
  }
  const blob = await blobResp.blob()
  const ext = blob.type === 'image/jpeg'
    ? 'jpg'
    : blob.type === 'image/webp'
      ? 'webp'
      : blob.type === 'image/gif'
        ? 'gif'
        : 'png'
  const filename = `${(image.name || 'canvas-image').replace(/[\\/:*?"<>|]+/g, '_')}.${ext}`
  const form = new FormData()
  form.append('image', blob, filename)
  const uploadResp = await fetch('/editor/assets', {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  if (!uploadResp.ok) {
    let detail = `上传图片失败 (${uploadResp.status})`
    try {
      const errBody = await uploadResp.json()
      if (errBody?.detail) detail = String(errBody.detail)
    } catch {}
    throw new Error(detail)
  }
  const uploaded = await uploadResp.json()
  if (!uploaded?.url) {
    throw new Error('上传图片成功但未返回地址')
  }
  return String(uploaded.url)
}

export async function publishCanvasImageToInspiration(
  image: CanvasImage,
  options: PublishInspirationOptions,
): Promise<PublishSingleResult> {
  const imageUrl = await ensureServerImageUrl(image)
  const meta = image.meta || {}
  const naturalW = Math.round(Number(image.naturalWidth || 0))
  const naturalH = Math.round(Number(image.naturalHeight || 0))
  const fallbackSize = naturalW > 0 && naturalH > 0 ? `${naturalW}x${naturalH}` : ''

  const payload: Record<string, any> = {
    image_url: imageUrl,
    category: options.category || 'share_card',
    tags: options.tags || [],
    prompt: meta.prompt || '',
    original_prompt: meta.originalPrompt || '',
    resolved_prompt: meta.resolvedPrompt || meta.prompt || '',
    model: meta.model || '',
    size: meta.size || fallbackSize,
    resolution: meta.resolution || '',
    has_ref: Boolean(
      meta.hasReference || (Array.isArray(meta.referenceImages) && meta.referenceImages.length > 0),
    ),
  }
  if (meta.jobId) {
    payload.job_id = meta.jobId
  }

  const resp = await fetch('/inspiration', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!resp.ok) {
    let detail = `发布失败 (${resp.status})`
    try {
      const errBody = await resp.json()
      if (errBody?.detail) detail = String(errBody.detail)
    } catch {}
    throw new Error(detail)
  }
  const data = await resp.json()
  return {
    post: data?.post || null,
    alreadyPublished: Boolean(data?.already_published),
  }
}

export async function publishCanvasImagesToInspiration(
  images: CanvasImage[],
  options: PublishInspirationOptions,
  onProgress?: (current: number, total: number) => void,
): Promise<PublishBatchResult> {
  const total = images.length
  let published = 0
  let alreadyPublished = 0
  const failed: Array<{ image: CanvasImage; error: string }> = []

  for (let i = 0; i < total; i += 1) {
    const img = images[i]
    onProgress?.(i + 1, total)
    try {
      const res = await publishCanvasImageToInspiration(img, options)
      if (res.alreadyPublished) {
        alreadyPublished += 1
      } else {
        published += 1
      }
    } catch (err: any) {
      failed.push({
        image: img,
        error: err?.message || '未知错误',
      })
    }
  }

  return { published, alreadyPublished, failed }
}
