import React, { useRef, useState, useEffect } from 'react'
import type { CanvasImage, CanvasText, ResizeHandle } from '../types'
import { useViewportStore } from '../store/viewportStore'
import { useCanvasStore } from '../store/canvasStore'
import { useHistoryStore } from '../store/historyStore'
import { calculateSnap, calculateResizeSnap, getSnapTargets } from '../utils/snapping'
import { useSnapStore } from '../store/snapStore'
import { getTextBoundingBox } from '../utils/textBounds'

interface Props {
  images: CanvasImage[]
  texts?: CanvasText[]
  onContextMenu?: (e: React.MouseEvent) => void
  onDoubleClick?: () => void
  onDoubleClickImage?: (image: CanvasImage) => void
  onDoubleClickText?: (text: CanvasText) => void
}

const HANDLES: { pos: ResizeHandle; cursor: string; x: string; y: string }[] = [
  { pos: 'nw', cursor: 'nwse-resize', x: '0%', y: '0%' },
  { pos: 'n', cursor: 'ns-resize', x: '50%', y: '0%' },
  { pos: 'ne', cursor: 'nesw-resize', x: '100%', y: '0%' },
  { pos: 'e', cursor: 'ew-resize', x: '100%', y: '50%' },
  { pos: 'se', cursor: 'nwse-resize', x: '100%', y: '100%' },
  { pos: 's', cursor: 'ns-resize', x: '50%', y: '100%' },
  { pos: 'sw', cursor: 'nesw-resize', x: '0%', y: '100%' },
  { pos: 'w', cursor: 'ew-resize', x: '0%', y: '50%' },
]

interface InitialImageSnapshot {
  id: string
  x: number
  y: number
  width: number
  height: number
}

interface InitialTextSnapshot {
  id: string
  x: number
  y: number
  width: number
  height: number
  fontSize: number
}

export function SelectionOverlay({
  images,
  texts = [],
  onContextMenu,
  onDoubleClick,
  onDoubleClickImage,
  onDoubleClickText,
}: Props) {
  const zoom = useViewportStore((s) => s.zoom)
  const screenToCanvas = useViewportStore((s) => s.screenToCanvas)
  const updateImage = useCanvasStore((s) => s.updateImage)
  const updateSelectionItems = useCanvasStore((s) => s.updateSelectionItems)

  const [isDragging, setIsDragging] = useState(false)
  const [activeHandle, setActiveHandle] = useState<ResizeHandle | null>(null)
  const snapshotBeforeActionRef = useRef<any>(null)
  const hasRecordedActionRef = useRef(false)
  const dragStartRef = useRef<{
    clientX: number
    clientY: number
    boxX: number
    boxY: number
    boxW: number
    boxH: number
    aspect: number
    pageId: string
    isSingleImage: boolean
    initialImages: InitialImageSnapshot[]
    initialTexts: InitialTextSnapshot[]
  }>({
    clientX: 0,
    clientY: 0,
    boxX: 0,
    boxY: 0,
    boxW: 1,
    boxH: 1,
    aspect: 1,
    pageId: '',
    isSingleImage: true,
    initialImages: [],
    initialTexts: [],
  })

  if (images.length === 0 && texts.length === 0) return null

  const isSingleImage = images.length === 1 && texts.length === 0
  const singleImage = isSingleImage ? images[0] : null
  const pageId = images[0]?.pageId || texts[0]?.pageId || ''

  // 计算选区统一包围盒
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const im of images) {
    minX = Math.min(minX, im.x)
    minY = Math.min(minY, im.y)
    maxX = Math.max(maxX, im.x + im.width)
    maxY = Math.max(maxY, im.y + im.height)
  }
  for (const txt of texts) {
    const b = getTextBoundingBox(txt)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }

  if (minX === Infinity) return null

  const boxX = minX
  const boxY = minY
  const boxW = Math.max(1, maxX - minX)
  const boxH = Math.max(1, maxY - minY)

  const unlockedImages = images.filter((im) => !im.locked)
  const unlockedTexts = texts.filter((t) => !t.locked)
  const hasMovableItems = unlockedImages.length > 0 || unlockedTexts.length > 0

  const captureDragStart = (e: React.MouseEvent) => {
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      boxX,
      boxY,
      boxW,
      boxH,
      aspect: boxW / boxH,
      pageId,
      isSingleImage,
      initialImages: unlockedImages.map((im) => ({
        id: im.id,
        x: im.x,
        y: im.y,
        width: im.width,
        height: im.height,
      })),
      initialTexts: unlockedTexts.map((txt) => {
        const b = getTextBoundingBox(txt)
        return {
          id: txt.id,
          x: txt.x,
          y: txt.y,
          width: b.width,
          height: b.height,
          fontSize: txt.fontSize || 24,
        }
      }),
    }
  }

  // 1. 拖拽移动（支持单图、多图及图文混合）
  const handleMoveMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()

    if (e.shiftKey || e.metaKey) {
      if (isSingleImage && singleImage) {
        useCanvasStore.getState().toggleSelected(singleImage.id, 'image')
        return
      }
      // 多选状态下 Shift/Cmd 点击：命中哪个图元就切换该图元
      const pt = screenToCanvas({ x: e.clientX, y: e.clientY })
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        const b = getTextBoundingBox(texts[i])
        if (pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height) {
          useCanvasStore.getState().toggleSelected(texts[i].id, 'text')
          return
        }
      }
      for (let i = images.length - 1; i >= 0; i -= 1) {
        const im = images[i]
        if (pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height) {
          useCanvasStore.getState().toggleSelected(im.id, 'image')
          return
        }
      }
      return
    }

    if (!hasMovableItems) return
    snapshotBeforeActionRef.current = useCanvasStore.getState().getDocument()
    hasRecordedActionRef.current = false
    captureDragStart(e)
    setIsDragging(true)
  }

  // 2. 拖拽缩放（支持单图与多选等比/自由缩放）
  const handleResizeMouseDown = (handle: ResizeHandle, e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    if (!hasMovableItems) return
    snapshotBeforeActionRef.current = useCanvasStore.getState().getDocument()
    hasRecordedActionRef.current = false
    captureDragStart(e)
    setActiveHandle(handle)
  }

  useEffect(() => {
    if (!isDragging && !activeHandle) return

    const onMouseMove = (e: MouseEvent) => {
      const start = dragStartRef.current
      const dist = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY)
      if (dist > 3 && !hasRecordedActionRef.current && snapshotBeforeActionRef.current) {
        useHistoryStore.getState().record(snapshotBeforeActionRef.current)
        hasRecordedActionRef.current = true
      }

      const dx = (e.clientX - start.clientX) / zoom
      const dy = (e.clientY - start.clientY) / zoom

      const excludeIds = [
        ...start.initialImages.map((im) => im.id),
        ...start.initialTexts.map((t) => t.id),
      ]
      const snapTargets = getSnapTargets(excludeIds, start.pageId)

      if (isDragging) {
        const rawX = start.boxX + dx
        const rawY = start.boxY + dy
        let effectiveDx = dx
        let effectiveDy = dy

        if (!e.altKey) {
          const snap = calculateSnap(
            {
              id: excludeIds.length === 1 ? excludeIds[0] : undefined,
              x: rawX,
              y: rawY,
              width: start.boxW,
              height: start.boxH,
            },
            snapTargets,
            zoom,
          )
          useSnapStore.getState().setSnapLines(snap.lines)
          effectiveDx = snap.snappedX - start.boxX
          effectiveDy = snap.snappedY - start.boxY
        } else {
          useSnapStore.getState().clearSnapLines()
        }

        if (start.isSingleImage && start.initialImages.length === 1) {
          const orig = start.initialImages[0]
          updateImage(orig.id, {
            x: Math.round(orig.x + effectiveDx),
            y: Math.round(orig.y + effectiveDy),
          })
        } else {
          updateSelectionItems(
            start.initialImages.map((im) => ({
              id: im.id,
              patch: {
                x: Math.round(im.x + effectiveDx),
                y: Math.round(im.y + effectiveDy),
              },
            })),
            start.initialTexts.map((t) => ({
              id: t.id,
              patch: {
                x: Math.round(t.x + effectiveDx),
                y: Math.round(t.y + effectiveDy),
              },
            })),
          )
        }
      } else if (activeHandle) {
        const { boxX: origX, boxY: origY, boxW: origW, boxH: origH, aspect } = start
        const minSize = 30
        let nextW = origW
        let nextH = origH
        let nextX = origX
        let nextY = origY

        if (activeHandle.includes('e')) nextW = Math.max(minSize, origW + dx)
        if (activeHandle.includes('s')) nextH = Math.max(minSize, origH + dy)
        if (activeHandle.includes('w')) {
          const possibleW = Math.max(minSize, origW - dx)
          nextX = origX + (origW - possibleW)
          nextW = possibleW
        }
        if (activeHandle.includes('n')) {
          const possibleH = Math.max(minSize, origH - dy)
          nextY = origY + (origH - possibleH)
          nextH = possibleH
        }

        const isCorner =
          activeHandle === 'se' ||
          activeHandle === 'ne' ||
          activeHandle === 'sw' ||
          activeHandle === 'nw'
        // 多选拖角手柄默认等比缩放（避免多张图同时拉伸变形）；单图保持原有 Shift 锁定比例行为
        const keepAspect = isCorner && (start.isSingleImage ? e.shiftKey : !e.shiftKey)

        if (!e.altKey) {
          const resizeSnap = calculateResizeSnap(
            activeHandle,
            {
              id: excludeIds.length === 1 ? excludeIds[0] : undefined,
              x: nextX,
              y: nextY,
              width: nextW,
              height: nextH,
            },
            snapTargets,
            zoom,
            keepAspect ? aspect : undefined,
          )
          nextX = resizeSnap.box.x
          nextY = resizeSnap.box.y
          nextW = resizeSnap.box.width
          nextH = resizeSnap.box.height
          useSnapStore.getState().setSnapLines(resizeSnap.lines)
        } else {
          if (keepAspect) {
            const lockedH = Math.max(minSize, Math.round(nextW / aspect))
            if (activeHandle.includes('n')) {
              nextY = origY + (origH - lockedH)
            }
            nextH = lockedH
          }
          useSnapStore.getState().clearSnapLines()
        }

        if (start.isSingleImage && start.initialImages.length === 1) {
          updateImage(start.initialImages[0].id, {
            x: Math.round(nextX),
            y: Math.round(nextY),
            width: Math.round(nextW),
            height: Math.round(nextH),
          })
        } else {
          const scaleX = nextW / Math.max(1, origW)
          const scaleY = nextH / Math.max(1, origH)
          const fontScale = Math.min(scaleX, scaleY)

          updateSelectionItems(
            start.initialImages.map((im) => ({
              id: im.id,
              patch: {
                x: Math.round(nextX + (im.x - origX) * scaleX),
                y: Math.round(nextY + (im.y - origY) * scaleY),
                width: Math.max(16, Math.round(im.width * scaleX)),
                height: Math.max(16, Math.round(im.height * scaleY)),
              },
            })),
            start.initialTexts.map((t) => ({
              id: t.id,
              patch: {
                x: Math.round(nextX + (t.x - origX) * scaleX),
                y: Math.round(nextY + (t.y - origY) * scaleY),
                fontSize: Math.max(10, Math.round(t.fontSize * fontScale)),
              },
            })),
          )
        }
      }
    }

    const onMouseUp = () => {
      const start = dragStartRef.current
      if (isDragging || activeHandle) {
        const imgIds = start.initialImages.map((im) => im.id)
        const txtIds = start.initialTexts.map((t) => t.id)
        if (imgIds.length > 0) {
          useCanvasStore.getState().recalcFrameAttachment('image', imgIds)
        }
        if (txtIds.length > 0) {
          useCanvasStore.getState().recalcFrameAttachment('text', txtIds)
        }
      }
      setIsDragging(false)
      setActiveHandle(null)
      useSnapStore.getState().clearSnapLines()
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [isDragging, activeHandle, zoom, updateImage, updateSelectionItems])

  return (
    <div
      style={{
        position: 'absolute',
        left: boxX,
        top: boxY,
        width: boxW,
        height: boxH,
        transform: singleImage ? `rotate(${singleImage.rotation}deg)` : undefined,
        transformOrigin: 'center center',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      {/* 选中外框（极简暗色，无蓝色，边框保持 1.5px 屏幕像素） */}
      <div
        onMouseDown={handleMoveMouseDown}
        onDoubleClick={(e) => {
          e.stopPropagation()
          if (isSingleImage) {
            onDoubleClick?.()
            return
          }
          // 多选/图文混合时双击命中某个文本或图片，直接切入该图元的编辑态
          const pt = screenToCanvas({ x: e.clientX, y: e.clientY })
          for (let i = texts.length - 1; i >= 0; i -= 1) {
            const b = getTextBoundingBox(texts[i])
            if (pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height) {
              onDoubleClickText?.(texts[i])
              return
            }
          }
          for (let i = images.length - 1; i >= 0; i -= 1) {
            const im = images[i]
            if (pt.x >= im.x && pt.x <= im.x + im.width && pt.y >= im.y && pt.y <= im.y + im.height) {
              onDoubleClickImage?.(im)
              return
            }
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onContextMenu?.(e)
        }}
        style={{
          position: 'absolute',
          inset: 0,
          border: `${1.5 / zoom}px solid #181b24`,
          pointerEvents: 'auto',
          cursor: 'move',
        }}
      />

      {/* 实时尺寸提示（保持 1x 矢量文本清晰度） */}
      <div
        style={{
          position: 'absolute',
          top: '100%',
          left: '50%',
          marginTop: 6 / zoom,
          transform: `translateX(-50%) scale(${1 / zoom})`,
          transformOrigin: 'top center',
          backgroundColor: '#1e293b',
          color: '#ffffff',
          fontSize: 10,
          padding: '2px 6px',
          borderRadius: 3,
          whiteSpace: 'nowrap',
          fontFamily: 'monospace',
          pointerEvents: 'none',
          boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        {Math.round(boxW)} × {Math.round(boxH)}
      </div>

      {/* 8 个控制手柄（保持 8px 屏幕像素与清晰边框；全锁定时隐藏） */}
      {hasMovableItems && HANDLES.map(({ pos, cursor, x, y }) => (
        <div
          key={pos}
          onMouseDown={(e) => handleResizeMouseDown(pos, e)}
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width: 8,
            height: 8,
            backgroundColor: '#ffffff',
            border: '1.5px solid #181b24',
            borderRadius: 1.5,
            pointerEvents: 'auto',
            cursor,
            zIndex: 60,
            boxSizing: 'border-box',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
            transform: `translate(-50%, -50%) scale(${1 / zoom})`,
            transformOrigin: 'center center',
          }}
        />
      ))}
    </div>
  )
}
