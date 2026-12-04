import type { CanvasText } from '../types'

/**
 * 估算画布文本图元的世界坐标包围盒（与 TextShape 渲染的 padding/lineHeight 保持一致）。
 */
export function getTextBoundingBox(text: CanvasText): {
  x: number
  y: number
  width: number
  height: number
} {
  const fontSize = text.fontSize || 24
  const lineHeight = text.lineHeight || 1.35
  const raw = text.text || '双击编辑文本'
  const lines = raw.split('\n')

  let maxLineWidth = 0
  for (const line of lines) {
    let w = 0
    for (const ch of line) {
      // CJK / 全角字符近似 1em，ASCII 近似 0.6em
      w += ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.6
    }
    if (w > maxLineWidth) maxLineWidth = w
  }

  const estWidth = Math.min(1200, Math.max(40, Math.ceil(maxLineWidth) + 16))
  const estHeight = Math.max(24, Math.ceil(lines.length * fontSize * lineHeight) + 8)

  return {
    x: text.x,
    y: text.y,
    width: estWidth,
    height: estHeight,
  }
}
