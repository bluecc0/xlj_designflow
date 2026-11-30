export interface WheelZoomInput {
  deltaY: number
  deltaMode?: number
  ctrlKey?: boolean
  metaKey?: boolean
  wheelDeltaY?: number
}

// 鼠标 Ctrl/Cmd + 滚轮：单格（约 100px）缩放约 12.7%（~1.13x），手感柔和可控
export const MOUSE_WHEEL_ZOOM_SENSITIVITY = 0.0012
export const MOUSE_WHEEL_MAX_EXPONENT = 0.22 // 单次事件上限约 1.25x / 0.80x

// 触控板双指捏合（浏览器以 ctrlKey + 小步长 deltaY 上报）：平滑跟手
export const PINCH_ZOOM_SENSITIVITY = 0.008
export const PINCH_MAX_EXPONENT = 0.25

const LINE_DELTA_PX = 32
const PAGE_DELTA_PX = 100

/**
 * 判断 Ctrl/Cmd + wheel 事件是否来自触控板双指捏合（而非实体鼠标滚轮）。
 * - 浏览器仅用 ctrlKey（不会用 metaKey）合成触控板捏合；
 * - 实体鼠标滚轮在 Firefox 下常为 deltaMode=1（行），在 Chrome/Edge 下通常 |deltaY| >= 40
 *   或 wheelDeltaY 为 ±120 的整倍数且不等于 -3 * deltaY。
 */
export function isTrackpadPinchWheel(e: WheelZoomInput): boolean {
  if (!e.ctrlKey || e.metaKey) return false
  if ((e.deltaMode ?? 0) !== 0) return false
  const dy = e.deltaY
  if (!Number.isFinite(dy) || dy === 0) return false

  const wheelDeltaY = e.wheelDeltaY
  if (typeof wheelDeltaY === 'number' && wheelDeltaY !== 0) {
    if (wheelDeltaY % 120 === 0 && Math.abs(wheelDeltaY + 3 * dy) > 1) {
      return false
    }
  }

  return Math.abs(dy) < 40
}

/**
 * 计算单次滚轮/捏合事件的指数缩放因子。
 */
export function getWheelZoomFactor(e: WheelZoomInput): number {
  const rawDeltaY = e.deltaY
  if (!Number.isFinite(rawDeltaY) || rawDeltaY === 0) return 1

  const deltaMode = e.deltaMode ?? 0
  const normalizedDelta =
    deltaMode === 1
      ? rawDeltaY * LINE_DELTA_PX
      : deltaMode === 2
        ? rawDeltaY * PAGE_DELTA_PX
        : rawDeltaY

  const isPinch = isTrackpadPinchWheel(e)
  const sensitivity = isPinch ? PINCH_ZOOM_SENSITIVITY : MOUSE_WHEEL_ZOOM_SENSITIVITY
  const maxExponent = isPinch ? PINCH_MAX_EXPONENT : MOUSE_WHEEL_MAX_EXPONENT

  const exponent = Math.max(-maxExponent, Math.min(maxExponent, -normalizedDelta * sensitivity))
  return Math.exp(exponent)
}
