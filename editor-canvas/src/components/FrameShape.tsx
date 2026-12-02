import React, { useRef, useState, useEffect } from 'react'
import { Download, Loader2, Trash2, GripHorizontal } from 'lucide-react'
import type { CanvasFrame, ResizeHandle } from '../types'
import { useCanvasStore } from '../store/canvasStore'
import { useViewportStore } from '../store/viewportStore'
import { calculateSnap, calculateResizeSnap, getSnapTargets } from '../utils/snapping'
import { useSnapStore } from '../store/snapStore'
import { useHistoryStore } from '../store/historyStore'
import { downloadFrameAsPng } from '../utils/frameExport'

interface Props {
  frame: CanvasFrame
  isSelected: boolean
  onSelect: () => void
  onContextMenu?: (e: React.MouseEvent) => void
}

const FRAME_RESIZE_HANDLES: { pos: ResizeHandle; cursor: string; x: string; y: string }[] = [
  { pos: 'nw', cursor: 'nwse-resize', x: '0%', y: '0%' },
  { pos: 'n', cursor: 'ns-resize', x: '50%', y: '0%' },
  { pos: 'ne', cursor: 'nesw-resize', x: '100%', y: '0%' },
  { pos: 'e', cursor: 'ew-resize', x: '100%', y: '50%' },
  { pos: 'se', cursor: 'nwse-resize', x: '100%', y: '100%' },
  { pos: 's', cursor: 'ns-resize', x: '50%', y: '100%' },
  { pos: 'sw', cursor: 'nesw-resize', x: '0%', y: '100%' },
  { pos: 'w', cursor: 'ew-resize', x: '0%', y: '50%' },
]

export function FrameShape({ frame, isSelected, onSelect, onContextMenu }: Props) {
  const updateFrame = useCanvasStore((s) => s.updateFrame)
  const deleteFrame = useCanvasStore((s) => s.deleteFrame)
  const activeTool = useCanvasStore((s) => s.activeTool)
  const setActiveTool = useCanvasStore((s) => s.setActiveTool)
  const addText = useCanvasStore((s) => s.addText)
  const recalcFrameAttachment = useCanvasStore((s) => s.recalcFrameAttachment)
  const images = useCanvasStore((s) => s.images)
  const texts = useCanvasStore((s) => s.texts)

  const childImagesCount = images.filter((im) => im.frameId === frame.id).length
  const childTextsCount = (texts || []).filter((t) => t.frameId === frame.id).length
  const totalChildren = childImagesCount + childTextsCount

  const zoom = useViewportStore((s) => s.zoom)
  const screenToCanvas = useViewportStore((s) => s.screenToCanvas)

  const [isEditingName, setIsEditingName] = useState(false)
  const [nameVal, setNameVal] = useState(frame.name)
  const [isExporting, setIsExporting] = useState(false)
  const isDraggingRef = useRef(false)
  const dragStartPosRef = useRef({ x: 0, y: 0 })
  const frameStartPosRef = useRef({ x: 0, y: 0 })

  // 画板尺寸拉伸状态
  const [activeResizeHandle, setActiveResizeHandle] = useState<ResizeHandle | null>(null)
  const snapshotBeforeResizeRef = useRef<any>(null)
  const hasRecordedResizeRef = useRef(false)
  const resizeStartRef = useRef<{
    clientX: number
    clientY: number
    fx: number
    fy: number
    fw: number
    fh: number
    aspect: number
  }>({ clientX: 0, clientY: 0, fx: 0, fy: 0, fw: 0, fh: 0, aspect: 1 })

  // 1. 拖拽画板标题移动画板
  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect()
    isDraggingRef.current = true
    dragStartPosRef.current = { x: e.clientX, y: e.clientY }
    frameStartPosRef.current = { x: frame.x, y: frame.y }
    const snapshotBeforeMove = useCanvasStore.getState().getDocument()
    let hasRecordedMoveHistory = false
    const snapTargets = getSnapTargets([frame.id], frame.pageId)

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return
      const dist = Math.hypot(moveEvent.clientX - dragStartPosRef.current.x, moveEvent.clientY - dragStartPosRef.current.y)
      if (dist > 3 && !hasRecordedMoveHistory) {
        useHistoryStore.getState().record(snapshotBeforeMove)
        hasRecordedMoveHistory = true
      }

      const dx = (moveEvent.clientX - dragStartPosRef.current.x) / zoom
      const dy = (moveEvent.clientY - dragStartPosRef.current.y) / zoom

      let finalX = frameStartPosRef.current.x + dx
      let finalY = frameStartPosRef.current.y + dy

      if (!moveEvent.altKey) {
        const snap = calculateSnap(
          { id: frame.id, x: finalX, y: finalY, width: frame.width, height: frame.height },
          snapTargets,
          zoom
        )
        useSnapStore.getState().setSnapLines(snap.lines)
        finalX = snap.snappedX
        finalY = snap.snappedY
      } else {
        useSnapStore.getState().clearSnapLines()
      }

      updateFrame(
        frame.id,
        {
          x: Math.round(finalX),
          y: Math.round(finalY),
        },
        true // 同步移动内部包含的图片与文本
      )
    }

    const onMouseUp = () => {
      isDraggingRef.current = false
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      useSnapStore.getState().clearSnapLines()
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  // 2. 拖拽手柄拉伸画板尺寸（放大/缩小）
  const handleResizeHandleMouseDown = (handle: ResizeHandle, e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect()
    snapshotBeforeResizeRef.current = useCanvasStore.getState().getDocument()
    hasRecordedResizeRef.current = false
    setActiveResizeHandle(handle)
    resizeStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      fx: frame.x,
      fy: frame.y,
      fw: frame.width,
      fh: frame.height,
      aspect: frame.width / frame.height,
    }
  }

  useEffect(() => {
    if (!activeResizeHandle) return

    const snapTargets = getSnapTargets([frame.id], frame.pageId)

    const onMouseMove = (e: MouseEvent) => {
      const dist = Math.hypot(e.clientX - resizeStartRef.current.clientX, e.clientY - resizeStartRef.current.clientY)
      if (dist > 3 && !hasRecordedResizeRef.current && snapshotBeforeResizeRef.current) {
        useHistoryStore.getState().record(snapshotBeforeResizeRef.current)
        hasRecordedResizeRef.current = true
      }

      const dx = (e.clientX - resizeStartRef.current.clientX) / zoom
      const dy = (e.clientY - resizeStartRef.current.clientY) / zoom

      const { fx, fy, fw, fh, aspect } = resizeStartRef.current
      let nextW = fw
      let nextH = fh
      let nextX = fx
      let nextY = fy

      const MIN_FRAME_SIZE = 80

      if (activeResizeHandle.includes('e')) nextW = Math.max(MIN_FRAME_SIZE, fw + dx)
      if (activeResizeHandle.includes('s')) nextH = Math.max(MIN_FRAME_SIZE, fh + dy)
      if (activeResizeHandle.includes('w')) {
        const possibleW = Math.max(MIN_FRAME_SIZE, fw - dx)
        nextX = fx + (fw - possibleW)
        nextW = possibleW
      }
      if (activeResizeHandle.includes('n')) {
        const possibleH = Math.max(MIN_FRAME_SIZE, fh - dy)
        nextY = fy + (fh - possibleH)
        nextH = possibleH
      }

      const isCorner = ['se', 'ne', 'sw', 'nw'].includes(activeResizeHandle)
      const keepAspect = e.shiftKey && isCorner

      if (!e.altKey) {
        const resizeSnap = calculateResizeSnap(
          activeResizeHandle,
          { id: frame.id, x: nextX, y: nextY, width: nextW, height: nextH },
          snapTargets,
          zoom,
          keepAspect ? aspect : undefined
        )
        nextX = resizeSnap.box.x
        nextY = resizeSnap.box.y
        nextW = resizeSnap.box.width
        nextH = resizeSnap.box.height
        useSnapStore.getState().setSnapLines(resizeSnap.lines)
      } else {
        if (keepAspect) {
          nextH = Math.round(nextW / aspect)
        }
        useSnapStore.getState().clearSnapLines()
      }

      updateFrame(
        frame.id,
        {
          x: Math.round(nextX),
          y: Math.round(nextY),
          width: Math.round(nextW),
          height: Math.round(nextH),
        },
        false // 拉伸画板边界不偏移内部原有图元坐标
      )
    }

    const onMouseUp = () => {
      setActiveResizeHandle(null)
      useSnapStore.getState().clearSnapLines()
      const pageImages = images.filter((im) => im.pageId === frame.pageId)
      const pageTexts = (texts || []).filter((t) => t.pageId === frame.pageId)
      if (pageImages.length > 0) recalcFrameAttachment('image', pageImages.map((im) => im.id))
      if (pageTexts.length > 0) recalcFrameAttachment('text', pageTexts.map((t) => t.id))
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [activeResizeHandle, zoom, frame.id, frame.pageId, updateFrame, recalcFrameAttachment, images, texts])

  const handleFinishRename = () => {
    setIsEditingName(false)
    if (nameVal.trim()) {
      updateFrame(frame.id, { name: nameVal.trim() })
    } else {
      setNameVal(frame.name)
    }
  }

  return (
    <div
      onMouseDown={(e) => {
        if (activeTool === 'text') {
          e.stopPropagation()
          const pt = screenToCanvas({ x: e.clientX, y: e.clientY })
          addText({
            frameId: frame.id,
            x: Math.round(pt.x),
            y: Math.round(pt.y),
          })
          setActiveTool('select')
        }
      }}
      onClick={(e) => {
        if (activeTool === 'text') return
        // 点击画板底色选中画板
        e.stopPropagation()
        onSelect()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onContextMenu?.(e)
      }}
      style={{
        position: 'absolute',
        left: frame.x,
        top: frame.y,
        width: frame.width,
        height: frame.height,
        backgroundColor: frame.background || '#ffffff',
        boxShadow: isSelected
          ? `0 0 0 ${1.5 / zoom}px #181b24, 0 16px 40px -8px rgba(0, 0, 0, 0.12)`
          : `0 4px 24px -2px rgba(0, 0, 0, 0.06), 0 0 0 ${1 / zoom}px rgba(0, 0, 0, 0.08)`,
        borderRadius: 4,
        userSelect: 'none',
        pointerEvents: 'auto',
      }}
    >
      {/* 顶部画板标题栏：抗锯齿保持矢量清晰度 */}
      <div
        onMouseDown={handleHeaderMouseDown}
        style={{
          position: 'absolute',
          bottom: '100%',
          left: 0,
          marginBottom: 6 / zoom,
          height: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '2px 8px',
          borderRadius: 4,
          backgroundColor: isSelected ? '#181b24' : '#ffffff',
          color: isSelected ? '#ffffff' : '#334155',
          border: isSelected ? '1px solid #181b24' : '1px solid #cbd5e1',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'grab',
          whiteSpace: 'nowrap',
          zIndex: 10,
          transform: `scale(${1 / zoom})`,
          transformOrigin: 'bottom left',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <GripHorizontal size={12} opacity={0.6} />

        {isEditingName ? (
          <input
            autoFocus
            value={nameVal}
            onChange={(e) => setNameVal(e.target.value)}
            onBlur={handleFinishRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleFinishRename()
              if (e.key === 'Escape') {
                setNameVal(frame.name)
                setIsEditingName(false)
              }
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              fontSize: 11,
              padding: '0 4px',
              height: 18,
              borderRadius: 2,
              border: '1px solid #94a3b8',
              outline: 'none',
              width: 80,
            }}
          />
        ) : (
          <span
            onDoubleClick={(e) => {
              e.stopPropagation()
              setIsEditingName(true)
            }}
            title="双击重命名画板"
          >
            {frame.name}
          </span>
        )}

        <span style={{ fontSize: 10, opacity: 0.75, fontWeight: 400 }}>
          {frame.width} × {frame.height}
          {totalChildren > 0 ? ` · ${totalChildren} 项` : ''}
        </span>

        {/* 下载整个画板及内部内容 */}
        <button
          type="button"
          disabled={isExporting}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={async (e) => {
            e.stopPropagation()
            if (isExporting) return
            setIsExporting(true)
            try {
              const state = useCanvasStore.getState()
              await downloadFrameAsPng(frame, state.images, state.texts || [])
            } finally {
              setIsExporting(false)
            }
          }}
          style={{
            border: 'none',
            background: 'none',
            cursor: isExporting ? 'wait' : 'pointer',
            padding: '2px 4px',
            borderRadius: 3,
            color: isSelected ? '#cbd5e1' : '#64748b',
            display: 'flex',
            alignItems: 'center',
            marginLeft: 2,
            opacity: isExporting ? 0.7 : 1,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = isSelected ? '#ffffff' : '#0f172a')}
          onMouseLeave={(e) => (e.currentTarget.style.color = isSelected ? '#cbd5e1' : '#64748b')}
          title="下载画板（导出画板及内部内容为 PNG）"
          aria-label="下载画板"
        >
          {isExporting ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
        </button>

        {/* 删除画板按钮 */}
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            deleteFrame(frame.id)
          }}
          style={{
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            padding: '2px 4px',
            borderRadius: 3,
            color: isSelected ? '#fecaca' : '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            marginLeft: 2,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
          onMouseLeave={(e) => (e.currentTarget.style.color = isSelected ? '#fecaca' : '#94a3b8')}
          title="删除画板（内部内容将保留在画布上）"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* 选中时显示的四周/四角拉伸手柄（放大/缩小画板） */}
      {isSelected &&
        FRAME_RESIZE_HANDLES.map((h) => (
          <div
            key={h.pos}
            onMouseDown={(e) => handleResizeHandleMouseDown(h.pos, e)}
            style={{
              position: 'absolute',
              left: h.x,
              top: h.y,
              width: 8,
              height: 8,
              backgroundColor: '#ffffff',
              border: '1.5px solid #181b24',
              borderRadius: 1.5,
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
              cursor: h.cursor,
              zIndex: 20,
              boxSizing: 'border-box',
              transform: `translate(-50%, -50%) scale(${1 / zoom})`,
              transformOrigin: 'center center',
            }}
          />
        ))}
    </div>
  )
}
