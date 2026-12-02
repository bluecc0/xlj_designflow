import type { CanvasFrame, CanvasImage, CanvasText, Rect } from '../types'

export interface ContainRect {
  offsetX: number
  offsetY: number
  drawWidth: number
  drawHeight: number
}

export function getRotatedBoundingBox(rect: Rect, rotationDeg = 0): Rect {
  const angle = ((rotationDeg || 0) * Math.PI) / 180
  if (Math.abs(angle) < 1e-6) {
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  }
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const boundW = rect.width * cos + rect.height * sin
  const boundH = rect.width * sin + rect.height * cos
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  return {
    x: cx - boundW / 2,
    y: cy - boundH / 2,
    width: boundW,
    height: boundH,
  }
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

export function estimateTextBounds(text: CanvasText): Rect {
  const fontSize = text.fontSize || 24
  const lineHeight = fontSize * (text.lineHeight || 1.35)
  const lines = String(text.text || '').split('\n')
  const maxChars = Math.max(1, ...lines.map((line) => line.length))
  const estWidth = Math.min(1200, Math.max(text.width || 0, maxChars * fontSize + 16))
  const estHeight = Math.max(text.height || 0, lines.length * lineHeight + 8)
  return {
    x: text.x,
    y: text.y,
    width: estWidth,
    height: estHeight,
  }
}

/**
 * 收集属于或视觉上与画板相交的图片与文字，严格保持原有图层顺序
 */
export function collectFrameElements(
  frame: CanvasFrame,
  images: CanvasImage[],
  texts: CanvasText[]
): { images: CanvasImage[]; texts: CanvasText[] } {
  const frameRect: Rect = {
    x: frame.x,
    y: frame.y,
    width: frame.width,
    height: frame.height,
  }

  const matchedImages = images.filter((im) => {
    if (im.pageId !== frame.pageId) return false
    if (im.frameId === frame.id) return true
    return rectsIntersect(getRotatedBoundingBox(im, im.rotation), frameRect)
  })

  const matchedTexts = (texts || []).filter((t) => {
    if (t.pageId !== frame.pageId) return false
    if (t.frameId === frame.id) return true
    return rectsIntersect(estimateTextBounds(t), frameRect)
  })

  return { images: matchedImages, texts: matchedTexts }
}

/**
 * 计算与 CSS object-fit: contain 一致的绘制区域
 */
export function computeContainRect(
  boxWidth: number,
  boxHeight: number,
  naturalWidth: number,
  naturalHeight: number
): ContainRect {
  const safeBoxW = Math.max(0, boxWidth)
  const safeBoxH = Math.max(0, boxHeight)
  if (safeBoxW <= 0 || safeBoxH <= 0 || naturalWidth <= 0 || naturalHeight <= 0) {
    return { offsetX: 0, offsetY: 0, drawWidth: safeBoxW, drawHeight: safeBoxH }
  }
  const scale = Math.min(safeBoxW / naturalWidth, safeBoxH / naturalHeight)
  const drawWidth = naturalWidth * scale
  const drawHeight = naturalHeight * scale
  return {
    offsetX: (safeBoxW - drawWidth) / 2,
    offsetY: (safeBoxH - drawHeight) / 2,
    drawWidth,
    drawHeight,
  }
}

export function sanitizeFrameFilename(name: string, ext = 'png'): string {
  const cleaned = (name || '画板').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || '画板'
  const suffix = `.${ext.replace(/^\./, '').toLowerCase()}`
  const base = cleaned.toLowerCase().endsWith(suffix)
    ? cleaned.slice(0, -suffix.length) || '画板'
    : cleaned
  return `${base}${suffix}`
}
