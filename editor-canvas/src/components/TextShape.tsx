import React, { memo, useRef, useState, useEffect } from 'react'
import type { CanvasText } from '../types'
import { useViewportStore } from '../store/viewportStore'
import { useCanvasStore } from '../store/canvasStore'
import { calculateSnap, getSnapTargets } from '../utils/snapping'
import { useSnapStore } from '../store/snapStore'
import { useHistoryStore } from '../store/historyStore'
import { getTextBoundingBox } from '../utils/textBounds'

interface Props {
  text: CanvasText
  isSelected: boolean
  isEditingDefault?: boolean
  forceEdit?: boolean
  onEditingEnd?: () => void
  onSelect: (isShift: boolean) => void
  onContextMenu?: (e: React.MouseEvent) => void
}

function TextShapeInner({
  text,
  isSelected,
  isEditingDefault = false,
  forceEdit = false,
  onEditingEnd,
  onSelect,
  onContextMenu,
}: Props) {
  const zoom = useViewportStore((s) => s.zoom)
  const updateText = useCanvasStore((s) => s.updateText)
  const updateSelectionItems = useCanvasStore((s) => s.updateSelectionItems)
  const deleteText = useCanvasStore((s) => s.deleteText)

  const [isEditing, setIsEditing] = useState(isEditingDefault)
  const [editingValue, setEditingValue] = useState(text.text)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setEditingValue(text.text)
  }, [text.text])

  useEffect(() => {
    if (isEditing) {
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus()
          textareaRef.current.select()
        }
      }, 30)
    }
  }, [isEditing])

  useEffect(() => {
    if (forceEdit) {
      setIsEditing(true)
    }
  }, [forceEdit])

  const handleFinishEditing = () => {
    setIsEditing(false)
    onEditingEnd?.()
    const trimmed = editingValue.trim()
    if (!trimmed) {
      // 如果完全清空则移除该文本
      deleteText(text.id)
    } else if (trimmed !== text.text) {
      useCanvasStore.getState().recordHistory()
      updateText(text.id, { text: editingValue })
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isEditing) {
      e.stopPropagation()
      return
    }
    if (e.button !== 0) return
    e.stopPropagation()

    const isShift = e.shiftKey || e.metaKey
    if (isShift) {
      onSelect(true)
      return
    }

    if (!isSelected) {
      onSelect(false)
    }

    // 准备拖拽（支持单文本、多文本及图文混合整体拖拽；跳过已锁定图元）
    if (text.locked) return
    const startClientX = e.clientX
    const startClientY = e.clientY
    const { selectedIds, selectedType, images, texts } = useCanvasStore.getState()
    const isMulti = isSelected && (selectedType === 'text' || selectedType === 'mixed') && selectedIds.length > 1
    const targetTexts = isMulti
      ? texts.filter((t) => selectedIds.includes(t.id) && !t.locked)
      : [text]
    const targetImages = isMulti && selectedType === 'mixed'
      ? images.filter((im) => selectedIds.includes(im.id) && !im.locked)
      : []
    const targetTextIds = targetTexts.map((t) => t.id)
    const targetImageIds = targetImages.map((im) => im.id)
    const targetIds = [...targetImageIds, ...targetTextIds]
    const initialTextPositions = targetTexts.map((t) => ({ id: t.id, x: t.x, y: t.y }))
    const initialImagePositions = targetImages.map((im) => ({ id: im.id, x: im.x, y: im.y }))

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
    const baseBoxWidth = Math.max(1, baseMaxX - baseMinX)
    const baseBoxHeight = Math.max(1, baseMaxY - baseMinY)

    const snapTargets = getSnapTargets(targetIds, text.pageId)
    let hasMoved = false
    const snapshotBeforeDrag = useCanvasStore.getState().getDocument()
    let hasRecordedHistory = false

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

        let effectiveDx = rawDx
        let effectiveDy = rawDy

        if (!moveEvt.altKey) {
          const snap = calculateSnap(
            {
              id: targetIds.length === 1 ? targetIds[0] : undefined,
              x: baseMinX + rawDx,
              y: baseMinY + rawDy,
              width: baseBoxWidth,
              height: baseBoxHeight,
            },
            snapTargets,
            zoom
          )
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
        setIsEditing(true)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onContextMenu?.(e)
      }}
      style={{
        position: 'absolute',
        left: text.x,
        top: text.y,
        width: 'max-content',
        minWidth: 'max-content',
        maxWidth: 1200,
        cursor: isEditing ? 'text' : 'move',
        userSelect: isEditing ? 'text' : 'none',
        padding: '4px 8px',
        borderRadius: 4,
        outline: isSelected && !isEditing ? '1.5px solid #0f172a' : 'none',
        outlineOffset: 2,
        background: isEditing ? '#ffffff' : 'transparent',
        boxShadow: isEditing ? '0 4px 16px rgba(0,0,0,0.12), 0 0 0 1px #0f172a' : 'none',
        zIndex: isSelected ? 40 : 15,
      }}
    >
      {isEditing ? (
        <textarea
          ref={textareaRef}
          value={editingValue}
          onChange={(e) => setEditingValue(e.target.value)}
          onBlur={handleFinishEditing}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Escape') {
              handleFinishEditing()
            } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              handleFinishEditing()
            }
          }}
          style={{
            display: 'block',
            width: '100%',
            minWidth: 160,
            minHeight: Math.max(32, (text.fontSize || 24) * 1.4),
            border: 'none',
            outline: 'none',
            background: 'transparent',
            resize: 'none',
            fontFamily: 'inherit',
            fontSize: text.fontSize || 24,
            fontWeight: text.fontWeight || 'normal',
            fontStyle: text.fontStyle || 'normal',
            textAlign: text.textAlign || 'left',
            color: text.color || '#0f172a',
            lineHeight: 1.35,
            padding: 0,
            margin: 0,
            whiteSpace: 'pre',
          }}
        />
      ) : (
        <div
          style={{
            fontFamily: 'inherit',
            fontSize: text.fontSize || 24,
            fontWeight: text.fontWeight || 'normal',
            fontStyle: text.fontStyle || 'normal',
            textAlign: text.textAlign || 'left',
            color: text.color || '#0f172a',
            lineHeight: 1.35,
            whiteSpace: 'pre',
            pointerEvents: 'none',
          }}
        >
          {text.text || '双击编辑文本'}
        </div>
      )}
    </div>
  )
}

export const TextShape = memo(TextShapeInner)
