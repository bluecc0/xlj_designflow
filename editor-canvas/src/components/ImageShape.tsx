import React, { memo, useRef } from 'react'
import type { CanvasImage } from '../types'
import { useViewportStore } from '../store/viewportStore'
import { useCanvasStore } from '../store/canvasStore'
import { useHistoryStore } from '../store/historyStore'
import { calculateSnap, getSnapTargets } from '../utils/snapping'
import { useSnapStore } from '../store/snapStore'
import { getTextBoundingBox } from '../utils/textBounds'
import { RecoverableImage } from './RecoverableImage'

interface Props {
  image: CanvasImage
  isSelected: boolean
  isSingleSelected?: boolean
  revealOnLoad?: boolean
  onRevealComplete?: () => void
  onSelect: (isShift: boolean) => void
  onContextMenu?: (e: React.MouseEvent) => void
  onDoubleClick?: () => void
}

function ImageShapeInner({
  image,
  isSelected,
  isSingleSelected = false,
  revealOnLoad = false,
  onRevealComplete,
  onSelect,
  onContextMenu,
  onDoubleClick,
}: Props) {
  const zoom = useViewportStore((s) => s.zoom)
  const updateSelectionItems = useCanvasStore((s) => s.updateSelectionItems)

  const handleMouseDown = (e: React.MouseEvent) => {
    // 仅响应鼠标主键（左键）
    if (e.button !== 0) return
    e.stopPropagation()

    const isShift = e.shiftKey || e.metaKey

    if (isShift) {
      // 按住 Shift 键：切换多选（加选 / 减选）
      onSelect(true)
      return
    }

    // 没按 Shift 键：若当前未被选中，则立即单选
    if (!isSelected) {
      onSelect(false)
    }

    // 开始拖拽准备（跳过已锁定图元）
    if (image.locked) return
    const startClientX = e.clientX
    const startClientY = e.clientY
    let hasMoved = false
    const snapshotBeforeDrag = useCanvasStore.getState().getDocument()
    let hasRecordedHistory = false

    // 获取当前选区内的所有图片（以及混合选区时的文本）及其初始坐标
    const { selectedIds, selectedType, images, texts } = useCanvasStore.getState()
    const isMulti = isSelected && (selectedType === 'image' || selectedType === 'mixed') && selectedIds.length > 1
    const targetImages = isMulti
      ? images.filter((im) => selectedIds.includes(im.id) && !im.locked)
      : [image]
    const targetTexts = isMulti && selectedType === 'mixed'
      ? texts.filter((t) => selectedIds.includes(t.id) && !t.locked)
      : []
    const targetImageIds = targetImages.map((im) => im.id)
    const targetTextIds = targetTexts.map((t) => t.id)
    const targetIds = [...targetImageIds, ...targetTextIds]
    const initialImagePositions = targetImages.map((im) => ({ id: im.id, x: im.x, y: im.y }))
    const initialTextPositions = targetTexts.map((t) => ({ id: t.id, x: t.x, y: t.y }))

    // 计算待移动整体的基准包围盒
    let baseMinX = Infinity
    let baseMinY = Infinity
    let baseMaxX = -Infinity
    let baseMaxY = -Infinity
    for (const im of targetImages) {
      baseMinX = Math.min(baseMinX, im.x)
      baseMinY = Math.min(baseMinY, im.y)
      baseMaxX = Math.max(baseMaxX, im.x + im.width)
      baseMaxY = Math.max(baseMaxY, im.y + im.height)
    }
    for (const t of targetTexts) {
      const b = getTextBoundingBox(t)
      baseMinX = Math.min(baseMinX, b.x)
      baseMinY = Math.min(baseMinY, b.y)
      baseMaxX = Math.max(baseMaxX, b.x + b.width)
      baseMaxY = Math.max(baseMaxY, b.y + b.height)
    }
    const baseBoxWidth = baseMaxX - baseMinX
    const baseBoxHeight = baseMaxY - baseMinY

    // 预先收集排除选中目标后的对齐参考目标
    const snapTargets = getSnapTargets(targetIds, image.pageId)

    const onMouseMove = (moveEvt: MouseEvent) => {
      const dist = Math.hypot(moveEvt.clientX - startClientX, moveEvt.clientY - startClientY)
      if (!hasMoved && dist > 3) {
        hasMoved = true
      }
      if (hasMoved) {
        if (!hasRecordedHistory) {
          useHistoryStore.getState().record(snapshotBeforeDrag)
          hasRecordedHistory = true
        }
        const rawDx = (moveEvt.clientX - startClientX) / zoom
        const rawDy = (moveEvt.clientY - startClientY) / zoom

        // 磁吸计算（支持按住 Alt / Option 临时关闭吸附）
        let effectiveDx = rawDx
        let effectiveDy = rawDy

        if (!moveEvt.altKey) {
          const currentDragBox = {
            id: targetIds.length === 1 ? targetIds[0] : undefined,
            x: baseMinX + rawDx,
            y: baseMinY + rawDy,
            width: baseBoxWidth,
            height: baseBoxHeight,
          }

          const snap = calculateSnap(currentDragBox, snapTargets, zoom)
          useSnapStore.getState().setSnapLines(snap.lines)
          effectiveDx = snap.snappedX - baseMinX
          effectiveDy = snap.snappedY - baseMinY
        } else {
          useSnapStore.getState().clearSnapLines()
        }

        updateSelectionItems(
          initialImagePositions.map((pos) => ({
            id: pos.id,
            patch: {
              x: Math.round(pos.x + effectiveDx),
              y: Math.round(pos.y + effectiveDy),
            },
          })),
          initialTextPositions.map((pos) => ({
            id: pos.id,
            patch: {
              x: Math.round(pos.x + effectiveDx),
              y: Math.round(pos.y + effectiveDy),
            },
          })),
        )
      }
    }

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      useSnapStore.getState().clearSnapLines()
      if (hasMoved) {
        if (targetImageIds.length > 0) {
          useCanvasStore.getState().recalcFrameAttachment('image', targetImageIds)
        }
        if (targetTextIds.length > 0) {
          useCanvasStore.getState().recalcFrameAttachment('text', targetTextIds)
        }
      }
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onDoubleClick?.()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onContextMenu?.(e)
      }}
      style={{
        position: 'absolute',
        left: image.x,
        top: image.y,
        width: image.width,
        height: image.height,
        transform: `rotate(${image.rotation}deg)`,
        transformOrigin: 'center center',
        cursor: 'move',
        userSelect: 'none',
        // 多选或单选时的高亮轮廓（单选时若已有 SelectionOverlay 则不重复加深阴影）
        boxShadow: isSelected && !isSingleSelected ? '0 0 0 1.5px #181b24, 0 4px 14px rgba(0,0,0,0.10)' : 'none',
        borderRadius: 2,
      }}
    >
      <RecoverableImage
        key={image.url}
        source={image.url}
        name={image.name || 'image'}
        opacity={image.opacity ?? 1}
        revealOnLoad={revealOnLoad}
        onRevealComplete={onRevealComplete}
      />
    </div>
  )
}

export const ImageShape = memo(ImageShapeInner)
