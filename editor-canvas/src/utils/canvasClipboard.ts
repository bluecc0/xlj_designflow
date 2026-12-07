import type { CanvasFrame, CanvasImage, CanvasText } from '../types'

export const CANVAS_CLIPBOARD_MIME = 'application/x-designflow-canvas'

export interface CanvasClipboardPayload {
  kind: 'designflow-canvas-clipboard'
  version: 1
  copyId: string
  sourcePageId: string
  sourceCanvasKey: string
  frames: CanvasFrame[]
  images: CanvasImage[]
  texts: CanvasText[]
}

export interface ComputePastedItemsOptions {
  targetPageId: string
  targetCanvasKey: string
  pasteCount: number
  targetCenter?: { x: number; y: number } | null
}

export interface ComputePastedItemsResult {
  frames: CanvasFrame[]
  images: CanvasImage[]
  texts: CanvasText[]
  selectedIds: string[]
  selectedType: 'image' | 'frame' | 'text' | 'mixed' | null
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value))
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function createClipboardCopyId(): string {
  return `copy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function stripTransientLayoutMeta(meta: CanvasImage['meta']): CanvasImage['meta'] {
  if (!meta || typeof meta !== 'object') return meta
  const next = { ...meta }
  delete next.designflowLayoutOrder
  delete next.designflowLayoutAnchorX
  delete next.designflowLayoutAnchorY
  return next
}

export function serializeClipboardPayload(payload: CanvasClipboardPayload): string {
  return JSON.stringify(payload)
}

export function parseClipboardPayload(raw: string | null | undefined): CanvasClipboardPayload | null {
  if (!raw || typeof raw !== 'string') return null
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return null
    if (data.kind !== 'designflow-canvas-clipboard' || data.version !== 1) return null
    const frames = Array.isArray(data.frames) ? data.frames : []
    const images = Array.isArray(data.images) ? data.images : []
    const texts = Array.isArray(data.texts) ? data.texts : []
    if (frames.length === 0 && images.length === 0 && texts.length === 0) return null
    return {
      kind: 'designflow-canvas-clipboard',
      version: 1,
      copyId: typeof data.copyId === 'string' && data.copyId ? data.copyId : createClipboardCopyId(),
      sourcePageId: typeof data.sourcePageId === 'string' ? data.sourcePageId : '',
      sourceCanvasKey: typeof data.sourceCanvasKey === 'string' ? data.sourceCanvasKey : 'personal',
      frames,
      images,
      texts,
    }
  } catch {
    return null
  }
}

export function getPayloadBounds(payload: Pick<CanvasClipboardPayload, 'frames' | 'images' | 'texts'>): {
  minX: number
  minY: number
  maxX: number
  maxY: number
  centerX: number
  centerY: number
} | null {
  const boxes: Array<{ x: number; y: number; w: number; h: number }> = [
    ...payload.frames.map((f) => ({ x: f.x, y: f.y, w: f.width, h: f.height })),
    ...payload.images.map((im) => ({ x: im.x, y: im.y, w: im.width, h: im.height })),
    ...payload.texts.map((t) => ({ x: t.x, y: t.y, w: t.width || 120, h: t.height || 36 })),
  ]
  if (boxes.length === 0) return null
  const minX = Math.min(...boxes.map((b) => b.x))
  const minY = Math.min(...boxes.map((b) => b.y))
  const maxX = Math.max(...boxes.map((b) => b.x + b.w))
  const maxY = Math.max(...boxes.map((b) => b.y + b.h))
  return {
    minX,
    minY,
    maxX,
    maxY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  }
}

export function computePastedItems(
  payload: CanvasClipboardPayload,
  options: ComputePastedItemsOptions,
): ComputePastedItemsResult {
  const { targetPageId, targetCanvasKey, pasteCount, targetCenter } = options
  const bounds = getPayloadBounds(payload)
  const sameTarget =
    payload.sourcePageId === targetPageId && payload.sourceCanvasKey === targetCanvasKey
  const count = Math.max(1, pasteCount)

  let dx = 0
  let dy = 0
  if (targetCenter && bounds) {
    const cascade = (count - 1) * 30
    dx = Math.round(targetCenter.x - bounds.centerX) + cascade
    dy = Math.round(targetCenter.y - bounds.centerY) + cascade
  } else if (sameTarget) {
    dx = count * 30
    dy = count * 30
  }

  const frameIdMap = new Map<string, string>()
  const frames: CanvasFrame[] = payload.frames.map((f) => {
    const cloned = deepClone(f)
    const nextId = makeId('frame')
    frameIdMap.set(f.id, nextId)
    return {
      ...cloned,
      id: nextId,
      pageId: targetPageId,
      x: Math.round(cloned.x + dx),
      y: Math.round(cloned.y + dy),
    }
  })

  const images: CanvasImage[] = payload.images.map((im) => {
    const cloned = deepClone(im)
    const mappedFrameId = cloned.frameId ? (frameIdMap.get(cloned.frameId) ?? null) : null
    return {
      ...cloned,
      id: makeId('img'),
      pageId: targetPageId,
      frameId: mappedFrameId,
      x: Math.round(cloned.x + dx),
      y: Math.round(cloned.y + dy),
      meta: stripTransientLayoutMeta(cloned.meta),
    }
  })

  const texts: CanvasText[] = payload.texts.map((t) => {
    const cloned = deepClone(t)
    const mappedFrameId = cloned.frameId ? (frameIdMap.get(cloned.frameId) ?? null) : null
    return {
      ...cloned,
      id: makeId('txt'),
      pageId: targetPageId,
      frameId: mappedFrameId,
      x: Math.round(cloned.x + dx),
      y: Math.round(cloned.y + dy),
    }
  })

  let selectedIds: string[] = []
  let selectedType: ComputePastedItemsResult['selectedType'] = null

  if (frames.length > 0) {
    selectedIds = frames.map((f) => f.id)
    selectedType = 'frame'
  } else if (images.length > 0 && texts.length > 0) {
    selectedIds = [...images.map((im) => im.id), ...texts.map((t) => t.id)]
    selectedType = 'mixed'
  } else if (images.length > 0) {
    selectedIds = images.map((im) => im.id)
    selectedType = 'image'
  } else if (texts.length > 0) {
    selectedIds = texts.map((t) => t.id)
    selectedType = 'text'
  }

  return { frames, images, texts, selectedIds, selectedType }
}
