import type { CanvasFrame, CanvasImage, CanvasText } from '../types'
import { notifyError } from './feedback'
import {
  collectFrameElements,
  computeContainRect,
  sanitizeFrameFilename,
} from './frameExportLayout'
import { fetchImageBlob } from './zipDownload'

export interface FrameExportResult {
  blob: Blob
  filename: string
  width: number
  height: number
  imageCount: number
  textCount: number
  failedImages: string[]
}

async function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('图片解码失败'))
    })
    img.src = objectUrl
    if (typeof img.decode === 'function') {
      try {
        await img.decode()
      } catch {
        await loaded
      }
    } else {
      await loaded
    }
    return img
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function drawTextItem(
  ctx: CanvasRenderingContext2D,
  frame: CanvasFrame,
  text: CanvasText,
  defaultFontFamily: string
) {
  const raw = String(text.text || '')
  if (!raw.trim()) return

  const fontSize = text.fontSize || 24
  const lineHeight = fontSize * (text.lineHeight || 1.35)
  const fontStyle = text.fontStyle || 'normal'
  const fontWeight = text.fontWeight || 'normal'
  const textAlign = text.textAlign || 'left'
  const padX = 8
  const padY = 4

  ctx.save()
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${defaultFontFamily}`
  ctx.fillStyle = text.color || '#0f172a'
  ctx.textBaseline = 'top'
  ctx.textAlign = textAlign

  const lines = raw.split('\n')
  const measuredWidths = lines.map((line) => ctx.measureText(line).width)
  const contentWidth = Math.min(1200, Math.max(0, ...measuredWidths))

  const baseX = text.x - frame.x + padX
  const drawX =
    textAlign === 'center'
      ? baseX + contentWidth / 2
      : textAlign === 'right'
        ? baseX + contentWidth
        : baseX

  const leadingOffset = (lineHeight - fontSize) / 2
  const baseY = text.y - frame.y + padY

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], drawX, baseY + i * lineHeight + leadingOffset)
  }
  ctx.restore()
}

/**
 * 将整个画板（底色 + 内部图片 + 内部文字）合成为 PNG Blob，严格按画板尺寸裁剪
 */
export async function renderFrameToBlob(
  frame: CanvasFrame,
  images: CanvasImage[],
  texts: CanvasText[]
): Promise<FrameExportResult> {
  const width = Math.max(1, Math.round(frame.width))
  const height = Math.max(1, Math.round(frame.height))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('浏览器不支持 Canvas 2D 导出')
  }

  // 1. 填充画板底色
  ctx.fillStyle = frame.background || '#ffffff'
  ctx.fillRect(0, 0, width, height)

  const { images: frameImages, texts: frameTexts } = collectFrameElements(frame, images, texts)
  const failedImages: string[] = []

  // 2. 按图层顺序绘制图片（支持旋转、透明度和 object-fit: contain）
  for (const im of frameImages) {
    try {
      const blob = await fetchImageBlob(im.url)
      const imgEl = await loadImageFromBlob(blob)
      const contain = computeContainRect(
        im.width,
        im.height,
        imgEl.naturalWidth || im.width,
        imgEl.naturalHeight || im.height
      )
      const cx = im.x - frame.x + im.width / 2
      const cy = im.y - frame.y + im.height / 2

      ctx.save()
      ctx.globalAlpha = im.opacity ?? 1
      ctx.translate(cx, cy)
      if (im.rotation) {
        ctx.rotate((im.rotation * Math.PI) / 180)
      }
      ctx.drawImage(
        imgEl,
        -im.width / 2 + contain.offsetX,
        -im.height / 2 + contain.offsetY,
        contain.drawWidth,
        contain.drawHeight
      )
      ctx.restore()
    } catch (err) {
      console.error('[frameExport] 导出画板时加载图片失败:', im.url, err)
      failedImages.push(im.name || im.id)
    }
  }

  // 3. 按图层顺序绘制文字（叠在图片上方，与画布渲染层级一致）
  const defaultFontFamily =
    (typeof window !== 'undefined' && window.getComputedStyle(document.body).fontFamily) ||
    '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'

  for (const text of frameTexts) {
    drawTextItem(ctx, frame, text, defaultFontFamily)
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out)
      else reject(new Error('导出画板图片失败'))
    }, 'image/png')
  })

  return {
    blob,
    filename: sanitizeFrameFilename(frame.name, 'png'),
    width,
    height,
    imageCount: frameImages.length,
    textCount: frameTexts.length,
    failedImages,
  }
}

/**
 * 导出并触发浏览器下载整个画板 PNG
 */
export async function downloadFrameAsPng(
  frame: CanvasFrame,
  images: CanvasImage[],
  texts: CanvasText[]
): Promise<FrameExportResult | null> {
  try {
    const result = await renderFrameToBlob(frame, images, texts)
    const downloadUrl = URL.createObjectURL(result.blob)
    const a = document.createElement('a')
    a.href = downloadUrl
    a.download = result.filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000)

    if (result.failedImages.length > 0 && typeof window !== 'undefined' && (window as any).dfToast) {
      ;(window as any).dfToast(
        `已下载画板，但有 ${result.failedImages.length} 张图片加载失败未包含在内`,
        { tone: 'warn', duration: 4500 }
      )
    }
    return result
  } catch (err) {
    console.error('[frameExport] 下载画板失败:', err)
    notifyError(err, '下载画板失败，请稍后重试')
    return null
  }
}
