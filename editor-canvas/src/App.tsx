import { notifyError, feedback } from './utils/feedback'
import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Sparkles } from 'lucide-react'
import { CanvasGrid } from './components/CanvasGrid'
import { FrameShape } from './components/FrameShape'
import { ImageShape } from './components/ImageShape'
import {
  PendingImagePlaceholder,
  parsePendingAspectDimensions,
  type PendingCanvasImage,
} from './components/PendingImagePlaceholder'
import {
  PENDING_CLEAR_BUFFER_MS,
  applyInsertImagesToPending,
  applyPendingImagesUpdate,
} from './utils/pendingPlaceholders'
import { TextShape } from './components/TextShape'
import { SelectionOverlay } from './components/SelectionOverlay'
import { getTextBoundingBox } from './utils/textBounds'
import {
  CANVAS_CLIPBOARD_MIME,
  parseClipboardPayload,
  serializeClipboardPayload,
  type CanvasClipboardPayload,
} from './utils/canvasClipboard'
import { CanvasZoomBar } from './components/CanvasZoomBar'
import { Minimap } from './components/Minimap'
import { TopBar } from './components/TopBar'
import { BottomToolbar } from './components/BottomToolbar'
import { ContextualToolbar } from './components/ContextualToolbar'
import { OutpaintingOverlay } from './components/OutpaintingOverlay'
import { MarqueeSelection } from './components/MarqueeSelection'
import { ContextMenu, type ContextMenuState } from './components/ContextMenu'
import { ImportProductModal } from './components/ImportProductModal'
import { ImagePropertiesModal } from './components/ImagePropertiesModal'
import { ImageCompareModal } from './components/ImageCompareModal'
import { PublishInspirationModal } from './components/PublishInspirationModal'
import { QuickEditPopover } from './components/QuickEditPopover'
import { OutfitChangeModal } from './components/OutfitChangeModal'
import { OutfitTaskTray, type OutfitTask } from './components/OutfitTaskTray'
import { ViewAnglePanel } from './components/ViewAnglePanel'
import { QuickEditMarkerOverlay } from './components/QuickEditMarkerOverlay'
import { SnapGuides } from './components/SnapGuides'
import type { OutpaintMargins, CanvasImage, QuickEditMarker } from './types'
import { useViewportStore } from './store/viewportStore'
import {
  DESIGNFLOW_GRID_CELL_HEIGHT,
  DESIGNFLOW_GRID_CELL_WIDTH,
  DESIGNFLOW_GRID_COLUMNS,
  DESIGNFLOW_GRID_GAP,
  DESIGNFLOW_GRID_ROWS_PER_BLOCK,
  getSequentialLayoutContext,
  getSortedSequentialImages,
  gridResultPlacement,
  useCanvasStore,
} from './store/canvasStore'
import { useHistoryStore } from './store/historyStore'
import { useAIOperationStore } from './store/aiOperationStore'
import {
  runOutpainting,
  runQuickEdit,
  getImageDimensions,
  pollJob,
  normalizeAssetUrl,
  submitOutfitChange,
  submitViewAngle,
  type OutfitChangeRequest,
  type ViewAngleRequest,
  type OutpaintingMode,
} from './services/aiImageService'
import { convertLegacyTldrawSnapshot } from './compat/legacyTldraw'
import { loadImagesFromFiles } from './utils/imageLoader'
import { DEFAULT_OUTPAINTING_LIMITS, getOutpaintingPlan } from './utils/outpainting'
import { clampCanvasSpeed, getWheelZoomFactor } from './utils/wheelZoom'
import { buildSnapshotSavePayload, isStaleSnapshotConflict, requestSnapshot } from './utils/snapshotSave'
import { useTeamStore, type CanvasSource } from './store/teamStore'
import { NOT_PLACED_MESSAGE, sameCanvasSource, submitWithPlaceholder } from './utils/canvasTask'
import { teamSnapshotSaveUrl, teamSnapshotUrl } from './services/teamCanvasService'
import { handleTeamCanvasGone, useTeamCanvasSync } from './useTeamCanvasSync'
import { TeamActivityPanel } from './components/TeamActivityPanel'

const HOST_IMAGE_DRAG_TYPE = 'application/x-designflow-image'
const editorUserId = new URLSearchParams(window.location.search).get('user_id') || ''
const editorSnapshotUrl = `/editor/snapshot?user_id=${encodeURIComponent(editorUserId)}`

// 当前打开的是团队画布时，读写都走该团队画布的接口
function currentSnapshotUrl(forSave: boolean) {
  const source = useTeamStore.getState().source
  if (source.kind === 'team') return forSave ? teamSnapshotSaveUrl(source.id) : teamSnapshotUrl(source.id)
  return editorSnapshotUrl
}

function isTeamCanvasGone(status: number) {
  return status === 404 && useTeamStore.getState().source.kind === 'team'
}

export function App() {
  const {
    zoom,
    panX,
    panY,
    isSpacePressed,
    isPanning,
    setSpacePressed,
    setIsPanning,
    panBy,
    zoomAt,
    screenToCanvas,
  } = useViewportStore()

  const {
    pages,
    activePageId,
    frames,
    images,
    texts,
    selectedIds,
    selectedType,
    activeTool,
    setActiveTool,
    setSelected,
    toggleSelected,
    clearSelection,
    deleteSelected,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    copySelectedToPage,
    selectAll,
    createPage,
    renamePage,
    addText,
    addImage,
    addImages,
    updateImages,
    insertImagesAuto,
    revision,
    isDirty,
    editSequence,
    markSaved,
    loadDocument,
    restoreHistoryDocument,
    mergeConflictDocument,
    getDocument,
  } = useCanvasStore()

  const undo = useHistoryStore((s) => s.undo)
  const redo = useHistoryStore((s) => s.redo)

  const containerRef = useRef<HTMLDivElement>(null)
  const isMouseDownRef = useRef(false)
  const lastMousePosRef = useRef({ x: 0, y: 0 })
  const mousePosRef = useRef<{ x: number; y: number } | null>(null)
  const snapshotHydratedRef = useRef(false)
  const pendingSystemCopyRef = useRef<CanvasClipboardPayload | null>(null)
  const systemClipboardWrittenRef = useRef(false)
  const pendingHostCommandsRef = useRef<any[]>([])
  const isConflictRef = useRef(false)
  const isResolvingConflictRef = useRef(false)
  const conflictRetryTimerRef = useRef<any>(null)
  const saveInFlightRef = useRef(false)
  const dirtySinceRef = useRef<number | null>(null)
  const autoSaveRetryTimerRef = useRef<any>(null)
  const wheelTimerRef = useRef<any>(null)
  const canvasZoomSpeedRef = useRef<number>(1)
  const canvasPanSpeedRef = useRef<number>(1)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved')
  const [saveError, setSaveError] = useState('')
  const [snapshotStatus, setSnapshotStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [pendingGenImages, setPendingGenImages] = useState<PendingCanvasImage[]>([])
  // 仅对本次刚新插入画布的生成图启用像素溶解显影，刷新页面加载历史图片时不播放动画
  const [freshRevealIds, setFreshRevealIds] = useState<Record<string, true>>({})
  // 锁定空画布占位符的初始世界坐标，避免滚动/缩放时因重算视口中心导致卡片被“钉死”在屏幕上
  const pendingLayoutAnchorRef = useRef<{ pageId: string; imageCount: number; ctx: { anchorX: number; anchorY: number; baseIndex: number } } | null>(null)
  const pendingClearTimerRef = useRef<number | null>(null)
  const lastInsertAtRef = useRef<number>(0)
  useEffect(() => {
    if (saveStatus === 'error' && saveError) notifyError(saveError, '画布暂未保存，请保留当前页面，稍后重试。', { key: 'canvas-save', persistent: true });
    else if (saveStatus === 'saved') feedback.resolve('canvas-save');
  }, [saveStatus, saveError]);
  useEffect(() => {
    if (snapshotStatus === 'error') notifyError('画布暂时无法加载，正在自动重试，请稍候。', undefined, { key: 'canvas-load', persistent: true });
    else feedback.resolve('canvas-load');
  }, [snapshotStatus]);
  useEffect(() => () => { feedback.resolve('canvas-save'); feedback.resolve('canvas-load'); }, []);


  const teamSwitching = useTeamStore((s) => s.switching)
  const claimOperation = useAIOperationStore((s) => s.claimOperation)
  const updateOperation = useAIOperationStore((s) => s.updateOperation)
  const releaseOperation = useAIOperationStore((s) => s.releaseOperation)
  const aiState = useAIOperationStore((s) => s.state)

  // 扩图状态与边距
  const [outpaintingImageId, setOutpaintingImageId] = useState<string | null>(null)
  const [outpaintMargins, setOutpaintMargins] = useState<OutpaintMargins>({
    top: 120,
    right: 120,
    bottom: 120,
    left: 120,
  })
  const [outpaintingLimits, setOutpaintingLimits] = useState(DEFAULT_OUTPAINTING_LIMITS)
  const [outpaintingConfigError, setOutpaintingConfigError] = useState<string | null>('正在检查扩图参数…')
  const [outpaintingHighMode, setOutpaintingHighMode] = useState(false)
  const [outpaintingSourceError, setOutpaintingSourceError] = useState<string | null>(null)

  useEffect(() => {
    const syncShift = (event: KeyboardEvent | MouseEvent) => setOutpaintingHighMode(event.shiftKey)
    const resetShift = () => setOutpaintingHighMode(false)
    window.addEventListener('keydown', syncShift)
    window.addEventListener('keyup', syncShift)
    window.addEventListener('mousemove', syncShift)
    window.addEventListener('blur', resetShift)
    return () => {
      window.removeEventListener('keydown', syncShift)
      window.removeEventListener('keyup', syncShift)
      window.removeEventListener('mousemove', syncShift)
      window.removeEventListener('blur', resetShift)
    }
  }, [])

  useEffect(() => {
    if (!outpaintingImageId) return
    const controller = new AbortController()
    setOutpaintingConfigError('正在检查扩图参数…')
    fetch('/ai-image/outpainting/config', { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('配置加载失败')
        const config = await response.json()
        if (controller.signal.aborted) return
        if (!config.enabled) {
          setOutpaintingConfigError('扩图服务暂不可用，请联系管理员')
          return
        }
        const capped = (value: unknown, fallback: number) =>
          typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? Math.min(value, fallback) : fallback
        const maxAreaPixels = capped(config.max_area_pixels, DEFAULT_OUTPAINTING_LIMITS.maxAreaPixels)
        setOutpaintingLimits({
          maxWidth: capped(config.max_width, DEFAULT_OUTPAINTING_LIMITS.maxWidth),
          maxHeight: capped(config.max_height, DEFAULT_OUTPAINTING_LIMITS.maxHeight),
          maxAreaPixels,
          fastMaxAreaPixels: Math.min(maxAreaPixels, capped(config.fast_max_area_pixels, DEFAULT_OUTPAINTING_LIMITS.fastMaxAreaPixels)),
        })
        setOutpaintingConfigError(null)
      })
      .catch(() => {
        if (!controller.signal.aborted) setOutpaintingConfigError('扩图配置加载失败，请退出扩图后重试')
      })
    return () => controller.abort()
  }, [outpaintingImageId])

  // 框选状态
  const [marqueeStart, setMarqueeStart] = useState<{ x: number; y: number } | null>(null)
  const [marqueeCurrent, setMarqueeCurrent] = useState<{ x: number; y: number } | null>(null)

  // 右键菜单与吸附参考线状态
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0 })
  const [importModalState, setImportModalState] = useState<{
    visible: boolean
    targetPos: { x: number; y: number } | null
  }>({ visible: false, targetPos: null })
  const [propertiesModalImage, setPropertiesModalImage] = useState<any>(null)
  const [compareImages, setCompareImages] = useState<[CanvasImage, CanvasImage] | null>(null)
  const [publishInspirationImages, setPublishInspirationImages] = useState<CanvasImage[] | null>(null)
  const [quickEditImage, setQuickEditImage] = useState<CanvasImage | null>(null)
  const [editingTextId, setEditingTextId] = useState<string | null>(null)
  const [quickEditMarkers, setQuickEditMarkers] = useState<QuickEditMarker[]>([])
  const [quickEditToast, setQuickEditToast] = useState<string | null>(null)
  const [isQuickEditSubmitting, setIsQuickEditSubmitting] = useState(false)
  const [outfitImage, setOutfitImage] = useState<CanvasImage | null>(null)
  const [viewAngleImage, setViewAngleImage] = useState<CanvasImage | null>(null)
  const [outfitTasks, setOutfitTasks] = useState<OutfitTask[]>([])
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const dragDepthRef = useRef(0)

  // 扩图初始状态记录（用于原图缩放与取消复原）
  const [outpaintInitialImage, setOutpaintInitialImage] = useState<{
    id: string
    x: number
    y: number
    width: number
    height: number
    naturalWidth: number
    naturalHeight: number
  } | null>(null)

  const outpaintingImageIdRef = useRef<string | null>(null)
  outpaintingImageIdRef.current = outpaintingImageId

  const outpaintInitialImageRef = useRef<{
    id: string
    x: number
    y: number
    width: number
    height: number
    naturalWidth: number
    naturalHeight: number
  } | null>(null)
  outpaintInitialImageRef.current = outpaintInitialImage

  const handleStartOutpainting = useCallback(async (id: string) => {
    setOutpaintingConfigError('正在检查扩图参数…')
    setOutpaintingSourceError(null)
    outpaintingImageIdRef.current = id
    setOutpaintingImageId(id)
    setOutpaintMargins({
      top: 120,
      right: 120,
      bottom: 120,
      left: 120,
    })
    const target = images.find((im) => im.id === id)
    if (target) {
      const initialSnapshot = {
        id: target.id,
        x: target.x,
        y: target.y,
        width: target.width,
        height: target.height,
        naturalWidth: target.naturalWidth || target.width,
        naturalHeight: target.naturalHeight || target.height,
      }
      outpaintInitialImageRef.current = initialSnapshot
      setOutpaintInitialImage(initialSnapshot)

      if (!target.naturalWidth || !target.naturalHeight) {
        setOutpaintingSourceError('正在读取原图尺寸…')
        try {
          const dims = await getImageDimensions(target.url)
          if (outpaintingImageIdRef.current === id) {
            setOutpaintInitialImage((prev) => {
              if (!prev || prev.id !== id) return prev
              const updated = {
                ...prev,
                naturalWidth: dims.width,
                naturalHeight: dims.height,
              }
              outpaintInitialImageRef.current = updated
              return updated
            })
            setOutpaintingSourceError(null)
          }
        } catch {
          if (outpaintingImageIdRef.current === id) {
            setOutpaintingSourceError('无法读取原图尺寸，请重新选择图片后重试')
          }
        }
      }
    }
  }, [images])

  const handleCancelOutpainting = useCallback(() => {
    const initial = outpaintInitialImageRef.current || outpaintInitialImage
    if (initial) {
      updateImages([
        {
          id: initial.id,
          patch: {
            x: initial.x,
            y: initial.y,
            width: initial.width,
            height: initial.height,
          },
        },
      ])
    }
    outpaintingImageIdRef.current = null
    outpaintInitialImageRef.current = null
    setOutpaintingImageId(null)
    setOutpaintInitialImage(null)
  }, [outpaintInitialImage, updateImages])

  // 原图 4 角拖拽缩放
  const handleOutpaintImageResize = useCallback(
    (patch: { x: number; y: number; width: number; height: number }) => {
      if (!outpaintingImageId) return
      updateImages([{ id: outpaintingImageId, patch }])
    },
    [outpaintingImageId, updateImages]
  )

  const handleExecuteOutpainting = useCallback(async (mode: OutpaintingMode = 'fast') => {
    if (!outpaintingImageId) return
    const target = images.find((im) => im.id === outpaintingImageId)
    if (!target) return

    const plan = getOutpaintingPlan(target, outpaintInitialImage, outpaintMargins, mode, outpaintingLimits)
    const validationError = outpaintingConfigError || outpaintingSourceError || plan.error
    if (validationError) {
      notifyError(validationError)
      return
    }

    if (!claimOperation('outpainting', '正在准备扩图...')) {
      notifyError('已有 AI 任务在进行中，请等待完成')
      return
    }

    try {
      // Submit exactly the physical geometry shown and validated by the toolbar.
      const result = await runOutpainting(
        target.url,
        plan.processingWidth,
        plan.processingHeight,
        plan.margins,
        (msg, progress) => {
          updateOperation({ message: msg, progress })
        },
        mode
      )

      const newX = target.x - outpaintMargins.left
      const newY = target.y - outpaintMargins.top
      const newWidth = target.width + outpaintMargins.left + outpaintMargins.right
      const newHeight = target.height + outpaintMargins.top + outpaintMargins.bottom

      const newImg = addImage({
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        frameId: target.frameId,
        x: newX,
        y: newY,
        width: newWidth,
        height: newHeight,
        rotation: target.rotation || 0,
        url: result.imageUrl,
        name: `${target.name}-扩图`,
        naturalWidth: result.width,
        naturalHeight: result.height,
        locked: false,
        opacity: 1,
        meta: { operation: 'outpainting', sourceImageId: target.id },
      })

      setOutpaintingImageId(null)
      setOutpaintInitialImage(null)
      outpaintingImageIdRef.current = null
      outpaintInitialImageRef.current = null
      setSelected([newImg.id], 'image')
    } catch (err: any) {
      notifyError(err, '扩图未完成，请稍后查看任务记录。')
    } finally {
      releaseOperation()
    }
  }, [outpaintingImageId, images, outpaintMargins, outpaintInitialImage, outpaintingLimits, outpaintingConfigError, outpaintingSourceError, claimOperation, updateOperation, releaseOperation, addImage, setSelected])

  const handleAddQuickEditMarker = useCallback((marker: QuickEditMarker) => {
    setQuickEditMarkers((prev) => [...prev, marker])
  }, [])

  const handleUpdateQuickEditMarker = useCallback((marker: QuickEditMarker) => {
    setQuickEditMarkers((prev) => prev.map((m) => (m.id === marker.id ? marker : m)))
  }, [])

  const handleRemoveQuickEditMarker = useCallback((id: string) => {
    setQuickEditMarkers((prev) => prev.filter((m) => m.id !== id))
  }, [])

  const handleClearQuickEditMarkers = useCallback(() => {
    setQuickEditMarkers([])
  }, [])

  const handleQuickEditSubmit = useCallback(
    async (prompt: string, targetImage: CanvasImage, markers: QuickEditMarker[] = []) => {
      setIsQuickEditSubmitting(true)
      try {
        let finalPrompt = prompt.trim()
        if (markers && markers.length > 0) {
          const sorted = [...markers].sort((a, b) => a.number - b.number)
          const markerLines = sorted.map((m) => {
            const pctX = Math.round(m.ratioX * 100)
            const pctY = Math.round(m.ratioY * 100)
            const normX = Math.round(m.ratioX * 1000)
            const normY = Math.round(m.ratioY * 1000)

            if (m.type === 'rect' && m.ratioWidth && m.ratioHeight) {
              const pctW = Math.round(m.ratioWidth * 100)
              const pctH = Math.round(m.ratioHeight * 100)
              const ymin = normY
              const xmin = normX
              const ymax = Math.round((m.ratioY + m.ratioHeight) * 1000)
              const xmax = Math.round((m.ratioX + m.ratioWidth) * 1000)
              return `- 标记 ${m.number} [选框区域]: 左上角 (x: ${pctX}%, y: ${pctY}%), 宽高 (w: ${pctW}%, h: ${pctH}%), 归一化选框 [ymin: ${ymin}, xmin: ${xmin}, ymax: ${ymax}, xmax: ${xmax}], 像素范围 [x: ${m.pixelX}px, y: ${m.pixelY}px, 宽: ${m.pixelWidth || 0}px, 高: ${m.pixelHeight || 0}px]`
            }

            return `- 标记 ${m.number} [坐标点]: 坐标 (x: ${pctX}%, y: ${pctY}%), 归一化坐标 (${normX}, ${normY}), 像素位置 (x: ${m.pixelX}px, y: ${m.pixelY}px)`
          })
          finalPrompt = `[精准局部修改需求]\n用户指定了参考图中的局部修改位置，坐标信息如下（以参考图左上角为原点 (0%, 0%)，包含归一化坐标与百分比坐标）：\n${markerLines.join('\n')}\n\n修改要求：\n${finalPrompt}`
        }

        const isEmbedded = typeof window !== 'undefined' && window.parent && window.parent !== window
        if (isEmbedded) {
          window.parent.postMessage(
            {
              type: 'designflow:quick-edit-generate',
              prompt: finalPrompt,
              // 聊天框只展示用户在编辑框里输入的内容，坐标信息仅用于生图
              displayPrompt: prompt.trim(),
              image: {
                id: targetImage.id,
                src: targetImage.url,
                url: targetImage.url,
                name: targetImage.name || 'reference.png',
                width: targetImage.width,
                height: targetImage.height,
              },
            },
            '*'
          )
          const toastMsg = markers && markers.length > 0
            ? `已提交生图任务，包含 ${markers.length} 处精准坐标标记...`
            : '已提交生图任务，正在使用 gpt-image-2.6 智能路由生成...'
          setQuickEditToast(toastMsg)
          setTimeout(() => {
            setQuickEditToast(null)
          }, 3500)
          setQuickEditImage(null)
          setQuickEditMarkers([])
        } else {
          // 独立运行时的直接调用
          claimOperation('quick-edit', '正在提交快捷编辑任务...')
          const toastMsg = markers && markers.length > 0
            ? `正在使用 gpt-image-2.6 结合 ${markers.length} 处坐标精准生图...`
            : '正在使用 gpt-image-2.6 生成图片...'
          setQuickEditToast(toastMsg)
          const origin = useTeamStore.getState().source
          const result = await runQuickEdit(
            targetImage.url,
            finalPrompt,
            (msg, progress) => {
              updateOperation({ message: msg, progress })
            }
          )
          // 只放回发起时的那份画布；排到网格最后一个空格（满 4 张换行），已有图片不动
          if (!sameCanvasSource(origin, useTeamStore.getState().source)) throw new Error(NOT_PLACED_MESSAGE)
          const { layoutMeta, ...place } = gridResultPlacement(
            targetImage.pageId, result.width || targetImage.width, result.height || targetImage.height
          )
          const newImg = addImage({
            id: 'img-' + Math.random().toString(36).slice(2, 10),
            ...place,
            rotation: 0,
            url: result.imageUrl,
            name: `${targetImage.name || 'image'}-编辑`,
            naturalWidth: result.width,
            naturalHeight: result.height,
            locked: false,
            opacity: 1,
            meta: { operation: 'quick-edit', prompt: prompt.trim(), sourceImageId: targetImage.id, ...layoutMeta },
          })
          setSelected([newImg.id], 'image')
          setQuickEditToast('快捷编辑生图完成')
          setTimeout(() => setQuickEditToast(null), 3000)
          setQuickEditImage(null)
          setQuickEditMarkers([])
        }
      } catch (err: any) {
        notifyError(err, '图片编辑未完成，请稍后查看任务记录。')
      } finally {
        setIsQuickEditSubmitting(false)
        releaseOperation()
      }
    },
    [claimOperation, updateOperation, releaseOperation, addImage, setSelected]
  )

  // ─── AI 换装：提交后后台跟踪任务，结果按完成顺序排到画布网格最后 ───
  const updateOutfitTask = useCallback((taskId: string, patch: Partial<OutfitTask>) => {
    setOutfitTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t)))
  }, [])

  const dismissOutfitTask = useCallback((taskId: string) => {
    setOutfitTasks((prev) => prev.filter((t) => t.id !== taskId))
  }, [])

  const placeOutfitResult = useCallback(
    (
      source: CanvasImage,
      result: { imageUrl: string; width: number; height: number },
      meta: Record<string, any>,
      origin: CanvasSource,
      nameSuffix = '换装'
    ): boolean => {
      // 只放回发起任务时的那份画布；画布已经换了（例如团队画布被取消分享后自动回到个人画布）就不放，
      // 不能退回当前画布，否则结果会出现在另一份个人或团队画布里
      if (!sameCanvasSource(origin, useTeamStore.getState().source)) return false
      const state = useCanvasStore.getState()
      const anchor = state.images.find((im) => im.id === source.id) || source
      // 写回原图所在页面（原页面已删除/归档时退回当前页面），按主画布的排序规则排到网格最后一个空格
      const { layoutMeta, ...place } = gridResultPlacement(anchor.pageId, result.width || anchor.width, result.height || anchor.height)
      addImage({
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        ...place,
        rotation: 0,
        url: result.imageUrl,
        name: `${anchor.name || 'image'}-${nameSuffix}`,
        naturalWidth: result.width,
        naturalHeight: result.height,
        locked: false,
        opacity: 1,
        meta: { ...meta, ...layoutMeta },
      })
      return true
    },
    [addImage]
  )

  const handleOutfitSubmit = useCallback(
    async (req: OutfitChangeRequest) => {
      const source = outfitImage
      if (!source) return
      const origin = useTeamStore.getState().source
      const skus = Array.from(new Set(req.assets.map((a) => a.sku).filter(Boolean)))
      const taskId = 'outfit-' + Math.random().toString(36).slice(2, 10)
      // 提交前先登记任务，提交期间也不能切换画布；提交失败撤掉任务并抛给弹窗展示，弹窗保持打开便于调整后重试
      const submitted = await submitWithPlaceholder(
        () => setOutfitTasks((prev) => [
          ...prev,
          {
            id: taskId,
            label: skus.length ? skus.join('、') : '本地素材',
            thumbUrl: normalizeAssetUrl(source.url),
            status: 'running',
            total: Math.max(1, req.batchCount),
            done: 0,
            failed: 0,
            message: '正在提交…',
          },
        ]),
        () => dismissOutfitTask(taskId),
        () => submitOutfitChange(req),
      )
      updateOutfitTask(taskId, { total: submitted.jobIds.length, message: '已提交，排队中…' })
      setOutfitImage(null)

      let done = 0
      let failed = 0
      let lastError = ''
      await Promise.all(
        submitted.jobIds.map(async (jobId) => {
          try {
            const job = await pollJob(jobId, 660, (message, progress) => {
              updateOutfitTask(taskId, {
                message,
                progress: typeof progress === 'number' ? progress : undefined,
              })
            })
            const imageUrl = normalizeAssetUrl(job.image_url)
            const dims = await getImageDimensions(imageUrl).catch(() => ({
              width: source.naturalWidth || source.width,
              height: source.naturalHeight || source.height,
            }))
            const placed = placeOutfitResult(source, { imageUrl, ...dims }, {
              jobId,
              model: submitted.model,
              size: submitted.size,
              resolvedPrompt: submitted.resolvedPrompt,
              operation: 'outfit-change',
              skus,
            }, origin)
            if (!placed) throw new Error(NOT_PLACED_MESSAGE)
            done += 1
          } catch (err: any) {
            failed += 1
            lastError = feedback.message(err) || '生成失败'
          }
          updateOutfitTask(taskId, { done, failed })
        })
      )
      if (failed) notifyError(`完成 ${done} 张，${failed} 张未完成。${lastError}`, '换装未完成，请稍后查看任务记录。', { key: taskId });
      updateOutfitTask(taskId, {
        status: done > 0 ? 'done' : 'error',
        message:
          done > 0
            ? failed > 0
              ? `完成 ${done} 张，失败 ${failed} 张：${lastError}`
              : '换装完成，已放到画布末尾'
            : lastError || '生成失败',
      })
    },
    [outfitImage, placeOutfitResult, updateOutfitTask, dismissOutfitTask]
  )

  // ─── 切换视角：与换装共用后台任务托盘，结果按视角顺序排到画布网格最后 ───
  const handleViewAngleSubmit = useCallback(
    async (req: ViewAngleRequest) => {
      const source = viewAngleImage
      if (!source) return
      const origin = useTeamStore.getState().source
      const taskId = 'view-' + Math.random().toString(36).slice(2, 10)
      // 提交（含原图上传和后端识别原图朝向）可能持续数秒：先登记任务，提交期间也不能切换画布；
      // 提交失败撤掉任务并抛给弹窗展示，弹窗保持打开便于重试
      const submitted = await submitWithPlaceholder(
        () => setOutfitTasks((prev) => [
          ...prev,
          {
            id: taskId,
            kind: 'view-angle',
            label: '新视角',
            thumbUrl: normalizeAssetUrl(source.url),
            status: 'running',
            total: req.views.length,
            done: 0,
            failed: 0,
            message: '正在提交…',
          },
        ]),
        () => dismissOutfitTask(taskId),
        () => submitViewAngle(req),
      )
      updateOutfitTask(taskId, {
        label: submitted.labels.join('、') || '新视角',
        total: submitted.jobIds.length,
        message: '已提交，排队中…',
      })
      setViewAngleImage(null)

      let done = 0
      let failed = 0
      let lastError = ''
      // 先全部等完再按视角顺序放置，避免先完成的视角排到前面
      const results = await Promise.all(
        submitted.jobIds.map(async (jobId, index) => {
          try {
            const job = await pollJob(jobId, 660, (message, progress) => {
              updateOutfitTask(taskId, {
                message,
                progress: typeof progress === 'number' ? progress : undefined,
              })
            })
            const imageUrl = normalizeAssetUrl(job.image_url)
            const dims = await getImageDimensions(imageUrl).catch(() => ({
              width: source.naturalWidth || source.width,
              height: source.naturalHeight || source.height,
            }))
            done += 1
            updateOutfitTask(taskId, { done, failed })
            return { jobId, label: submitted.labels[index] || '新视角', imageUrl, ...dims }
          } catch (err: any) {
            failed += 1
            lastError = feedback.message(err) || '生成失败'
            updateOutfitTask(taskId, { done, failed })
            return null
          }
        })
      )
      for (const result of results) {
        if (!result) continue
        const placed = placeOutfitResult(source, result, {
          jobId: result.jobId,
          model: submitted.model,
          size: submitted.size,
          operation: 'view-angle',
          viewAngle: result.label,
        }, origin, result.label)
        if (!placed) {
          done -= 1
          failed += 1
          lastError = NOT_PLACED_MESSAGE
        }
      }
      if (failed) notifyError(`完成 ${done} 张，${failed} 张未完成。${lastError}`, '切换视角未完成，请稍后查看任务记录。', { key: taskId });
      updateOutfitTask(taskId, {
        status: done > 0 ? 'done' : 'error',
        message:
          done > 0
            ? failed > 0
              ? `完成 ${done} 张，失败 ${failed} 张：${lastError}`
              : '已放到画布末尾，看不到的一面由 AI 推测'
            : lastError || '生成失败',
      })
    },
    [viewAngleImage, placeOutfitResult, updateOutfitTask, dismissOutfitTask]
  )

  const getCurrentCanvasKey = useCallback(() => {
    const src = useTeamStore.getState().source
    return src.kind === 'team' ? `team:${src.id}` : 'personal'
  }, [])

  const formatClipboardSummary = useCallback(
    (counts: { imageCount: number; textCount: number; frameCount: number; count: number }) => {
      if (counts.frameCount > 0 && counts.imageCount === 0 && counts.textCount === 0) {
        return `${counts.frameCount} 个画板`
      }
      if (counts.imageCount > 0 && counts.textCount === 0 && counts.frameCount === 0) {
        return `${counts.imageCount} 张图片`
      }
      if (counts.textCount > 0 && counts.imageCount === 0 && counts.frameCount === 0) {
        return `${counts.textCount} 段文本`
      }
      return `${counts.count} 个元素`
    },
    [],
  )

  const writeCanvasClipboardToSystem = useCallback((payload: CanvasClipboardPayload) => {
    pendingSystemCopyRef.current = payload
    systemClipboardWrittenRef.current = false
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const textarea = document.createElement('textarea')
    textarea.value = ' '
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    textarea.style.top = '-9999px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    try {
      textarea.focus({ preventScroll: true })
      textarea.select()
      document.execCommand('copy')
    } catch {
      // 忽略系统剪贴板写入失败，仍可使用内存剪贴板在画板间粘贴
    } finally {
      pendingSystemCopyRef.current = null
      textarea.remove()
      if (prevActive && prevActive.isConnected) {
        try {
          prevActive.focus({ preventScroll: true })
        } catch {}
      }
    }
  }, [])

  const handleCopySelected = useCallback(
    (clipboardEvent?: ClipboardEvent) => {
      const payload = copySelected(getCurrentCanvasKey())
      if (!payload) return false
      const serialized = serializeClipboardPayload(payload)
      if (clipboardEvent?.clipboardData) {
        clipboardEvent.preventDefault()
        clipboardEvent.clipboardData.setData(CANVAS_CLIPBOARD_MIME, serialized)
        clipboardEvent.clipboardData.setData('text/plain', '')
        systemClipboardWrittenRef.current = true
      } else {
        writeCanvasClipboardToSystem(payload)
      }
      const label = formatClipboardSummary({
        imageCount: payload.images.length,
        textCount: payload.texts.length,
        frameCount: payload.frames.length,
        count: payload.images.length + payload.texts.length + payload.frames.length,
      })
      feedback.show(`已复制 ${label}，可切换画板粘贴`, { tone: 'ok', key: 'canvas-clipboard' })
      return true
    },
    [copySelected, formatClipboardSummary, getCurrentCanvasKey, writeCanvasClipboardToSystem],
  )

  const handlePasteCanvasPayload = useCallback(
    (payload: CanvasClipboardPayload | null, explicitTargetCenter?: { x: number; y: number } | null) => {
      const effectivePayload = payload ?? useCanvasStore.getState().clipboard
      if (!effectivePayload) return false
      const targetCanvasKey = getCurrentCanvasKey()
      const currentPageId = useCanvasStore.getState().activePageId
      const isCrossBoard =
        effectivePayload.sourcePageId !== currentPageId ||
        effectivePayload.sourceCanvasKey !== targetCanvasKey

      let targetCenter = explicitTargetCenter ?? null
      if (!targetCenter && isCrossBoard) {
        targetCenter = screenToCanvas({
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        })
      }

      const result = pasteClipboard({
        payload: effectivePayload,
        targetCanvasKey,
        targetCenter,
      })
      if (!result) return false
      const label = formatClipboardSummary(result)
      feedback.show(`已粘贴 ${label}`, { tone: 'ok', key: 'canvas-clipboard' })
      return true
    },
    [formatClipboardSummary, getCurrentCanvasKey, pasteClipboard, screenToCanvas],
  )

  const handleCopyToPage = useCallback(
    (targetPageId: string) => {
      const result = copySelectedToPage(targetPageId)
      if (!result) return
      const label = formatClipboardSummary(result)
      feedback.show(`已复制 ${label} 到「${result.targetPageName}」`, { tone: 'ok', key: 'canvas-clipboard' })
    },
    [copySelectedToPage, formatClipboardSummary],
  )

  // 1. 快捷键监听
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!snapshotHydratedRef.current) return
      // 换装弹窗打开时只处理弹窗内的按键，避免按钮聚焦时误删、撤销或复制画布内容。
      // 不拦截事件本身，保留检索回车、部位方向键及输入框的正常行为。
      if (outfitImage || viewAngleImage) return
      // 忽略在输入框内的快捷键
      const target = e.target as HTMLElement | null
      const isInput =
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      if (isInput) return

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        setSpacePressed(true)
        if (mousePosRef.current) {
          lastMousePosRef.current = { x: mousePosRef.current.x, y: mousePosRef.current.y }
        }
      }

      // 退出扩图 (Escape) / 确认扩图 (Enter)
      if (e.key === 'Escape') {
        if (outpaintingImageIdRef.current) {
          e.preventDefault()
          handleCancelOutpainting()
          return
        }
      } else if (e.key === 'Enter') {
        if (outpaintingImageIdRef.current && aiState.status !== 'running') {
          e.preventDefault()
          handleExecuteOutpainting(e.shiftKey ? 'high' : 'fast')
          return
        }
      }

      // 工具快捷键
      if (e.key === 'v' || e.key === 'V') {
        setActiveTool('select')
      } else if (e.key === 'h' || e.key === 'H') {
        setActiveTool('hand')
      } else if (e.key === 'f' || e.key === 'F') {
        setActiveTool('frame')
      } else if (e.key === 't' || e.key === 'T') {
        setActiveTool('text')
      }

      // 撤销 / 重做
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault()
        const doc = getDocument()
        const prev = undo(doc)
        if (prev) restoreHistoryDocument(prev)
      } else if (
        (e.metaKey || e.ctrlKey) &&
        (e.shiftKey && (e.key === 'z' || e.key === 'Z') || e.key === 'y' || e.key === 'Y')
      ) {
        e.preventDefault()
        const doc = getDocument()
        const next = redo(doc)
        if (next) restoreHistoryDocument(next)
      }

      // 复制到画布剪贴板（支持跨画板粘贴）
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key === 'c' || e.key === 'C')) {
        const hasDomSelection = Boolean(window.getSelection()?.toString())
        if (
          !hasDomSelection &&
          selectedIds.length > 0 &&
          !quickEditImage &&
          !importModalState.visible &&
          !propertiesModalImage &&
          !compareImages &&
          !(publishInspirationImages && publishInspirationImages.length > 0) &&
          !outpaintingImageId &&
          !useTeamStore.getState().switching
        ) {
          e.preventDefault()
          handleCopySelected()
          return
        }
      }

      // 复制
      if ((e.metaKey || e.ctrlKey) && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault()
        duplicateSelected()
      }

      // 全选
      if ((e.metaKey || e.ctrlKey) && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault()
        selectAll()
      }

      // 查看图片属性 (Alt+I / Option+I)
      if (e.altKey && (e.key === 'i' || e.key === 'I')) {
        if (selectedType === 'image' && selectedIds.length === 1) {
          const targetImg = images.find((im) => im.id === selectedIds[0])
          if (targetImg) {
            e.preventDefault()
            setPropertiesModalImage(targetImg)
            return
          }
        }
      }

      // 双图对比快捷键 (C 键，选中恰好 2 张图片时)
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'c' || e.key === 'C')) {
        if (selectedType === 'image' && selectedIds.length === 2) {
          const selectedImgs = images.filter((im) => selectedIds.includes(im.id))
          if (selectedImgs.length === 2) {
            e.preventDefault()
            setCompareImages([selectedImgs[0], selectedImgs[1]])
            return
          }
        }
      }

      // 删除
      if ((e.code === 'Delete' || e.code === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault()
        deleteSelected()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        setSpacePressed(false)
        if (!isMouseDownRef.current) {
          setIsPanning(false)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    // 实时记录鼠标屏幕坐标与平移追踪（保障零瞬移跳跃）
    const onMouseMoveWindow = (e: MouseEvent) => {
      mousePosRef.current = { x: e.clientX, y: e.clientY }

      // 仅在鼠标真正按下且处于平移状态时执行平移
      if (isMouseDownRef.current && useViewportStore.getState().isPanning) {
        const dx = e.clientX - lastMousePosRef.current.x
        const dy = e.clientY - lastMousePosRef.current.y
        lastMousePosRef.current = { x: e.clientX, y: e.clientY }
        if (dx !== 0 || dy !== 0) {
          const panSpeed = canvasPanSpeedRef.current
          panBy(dx * panSpeed, dy * panSpeed)
        }
        return
      }

      // 鼠标未按下时，始终与指针实时同步坐标，彻底杜绝下一次按键或按下时的瞬移跳跃
      lastMousePosRef.current = { x: e.clientX, y: e.clientY }
    }

    const onMouseUpWindow = () => {
      if (isMouseDownRef.current && useViewportStore.getState().isPanning) {
        setIsPanning(false)
        clearTimeout(wheelTimerRef.current)
        wheelTimerRef.current = setTimeout(() => {
          useCanvasStore.setState((s) => ({ isDirty: true, editSequence: (s.editSequence || 0) + 1 }))
        }, 1000)
      }
      isMouseDownRef.current = false
    }

    const onBlurWindow = () => {
      setSpacePressed(false)
      setIsPanning(false)
      isMouseDownRef.current = false
    }

    const onMouseLeaveWindow = () => {
      mousePosRef.current = null
    }

    const isCanvasClipboardBlocked = () =>
      Boolean(
        outfitImage ||
          viewAngleImage ||
          quickEditImage ||
          importModalState.visible ||
          propertiesModalImage ||
          compareImages ||
          (publishInspirationImages && publishInspirationImages.length > 0) ||
          outpaintingImageId ||
          useTeamStore.getState().switching,
      )

    // 剪贴板复制处理（支持 Ctrl+C 与右键复制写入自定义画布数据）
    const onCopyWindow = (e: ClipboardEvent) => {
      if (pendingSystemCopyRef.current && e.clipboardData) {
        e.preventDefault()
        e.clipboardData.setData(
          CANVAS_CLIPBOARD_MIME,
          serializeClipboardPayload(pendingSystemCopyRef.current),
        )
        e.clipboardData.setData('text/plain', '')
        systemClipboardWrittenRef.current = true
        return
      }
      if (!snapshotHydratedRef.current) return
      if (isCanvasClipboardBlocked()) {
        return
      }
      const target = e.target as HTMLElement | null
      const isInput =
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      if (isInput) return
      if (window.getSelection()?.toString()) return
      if (selectedIds.length === 0) return
      handleCopySelected(e)
    }

    // 剪贴板粘贴图片处理
    const onPasteWindow = async (e: ClipboardEvent) => {
      if (!snapshotHydratedRef.current) return
      if (isCanvasClipboardBlocked()) {
        return
      }
      const target = e.target as HTMLElement | null
      const isInput =
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)

      const clipboardData = e.clipboardData
      if (!clipboardData) return

      // 0. 优先处理画布内复制的跨画板元素数据
      const canvasClipboardRaw = clipboardData.getData(CANVAS_CLIPBOARD_MIME)
      const canvasPayload = parseClipboardPayload(canvasClipboardRaw)
      if (canvasPayload && !isInput) {
        e.preventDefault()
        e.stopPropagation()
        handlePasteCanvasPayload(canvasPayload)
        return
      }

      const items = Array.from(clipboardData.items || [])
      const files = Array.from(clipboardData.files || [])

      // 提取图片文件项
      const imageFiles: File[] = []
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) imageFiles.push(f)
        }
      }
      if (imageFiles.length === 0) {
        for (const file of files) {
          if (file.type.startsWith('image/')) {
            imageFiles.push(file)
          }
        }
      }

      // 如果在输入框中且剪贴板没有图片，放行原生文本输入
      if (isInput && imageFiles.length === 0) {
        return
      }

      // 1. 处理剪贴板图片文件（截图或复制的文件，支持多张，自动走网格流式排版）
      if (imageFiles.length > 0) {
        e.preventDefault()
        e.stopPropagation()

        loadImagesFromFiles(imageFiles).then((loaded) => {
          if (loaded.length > 0) {
            insertImagesAuto(loaded)
          }
        })
        return
      }

      // 2. 处理剪贴板纯文本为图片 URL 的情况
      const text = (clipboardData.getData('text/plain') || '').trim()
      const isImageUrl = (url: string) => {
        if (!url) return false
        if (url.startsWith('data:image/')) return true
        if (/^\/(ai-images|output|results|avatars|products\/reference-image|products\/mock-image)/.test(url)) return true
        if (/^https?:\/\/.+\.(png|jpe?g|webp|gif|svg|bmp)(\?.*)?$/i.test(url)) return true
        return false
      }

      if (text && isImageUrl(text) && !isInput) {
        e.preventDefault()
        e.stopPropagation()

        const screenCenter = mousePosRef.current || {
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        }
        const center = screenToCanvas(screenCenter)

        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const MAX_DIM = 800
          const nw = img.naturalWidth || img.width || 400
          const nh = img.naturalHeight || img.height || 400
          const scale = Math.min(1, MAX_DIM / Math.max(nw, nh))
          const w = Math.round(nw * scale)
          const h = Math.round(nh * scale)

          addImages([
            {
              id: 'img-' + Math.random().toString(36).slice(2, 10),
              frameId: null,
              x: Math.round(center.x - w / 2),
              y: Math.round(center.y - h / 2),
              width: w,
              height: h,
              rotation: 0,
              url: text,
              name: '粘贴图片',
              locked: false,
              opacity: 1,
            },
          ])
        }
        img.onerror = () => {
          console.warn('[Canvas] 粘贴图片链接加载失败:', text)
          notifyError('这张图片暂时无法读取，请检查链接，或保存图片后重新上传。')
        }
        img.src = text
        return
      }

      // 3. 兜底：系统剪贴板无外部图片文件/图片 URL 时，若剪贴板为空或上次未能写入系统剪贴板，则回落到画布内存剪贴板
      if (
        !isInput &&
        imageFiles.length === 0 &&
        (!text || !systemClipboardWrittenRef.current) &&
        useCanvasStore.getState().clipboard
      ) {
        e.preventDefault()
        e.stopPropagation()
        handlePasteCanvasPayload(null)
      }
    }

    window.addEventListener('mousemove', onMouseMoveWindow)
    window.addEventListener('mouseup', onMouseUpWindow)
    window.addEventListener('blur', onBlurWindow)
    window.addEventListener('mouseleave', onMouseLeaveWindow)
    window.addEventListener('copy', onCopyWindow)
    window.addEventListener('paste', onPasteWindow)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouseMoveWindow)
      window.removeEventListener('mouseup', onMouseUpWindow)
      window.removeEventListener('blur', onBlurWindow)
      window.removeEventListener('mouseleave', onMouseLeaveWindow)
      window.removeEventListener('copy', onCopyWindow)
      window.removeEventListener('paste', onPasteWindow)
    }
  }, [
    outfitImage,
    viewAngleImage,
    quickEditImage,
    importModalState.visible,
    propertiesModalImage,
    compareImages,
    publishInspirationImages,
    outpaintingImageId,
    selectedIds,
    selectedType,
    images,
    deleteSelected,
    duplicateSelected,
    handleCopySelected,
    handlePasteCanvasPayload,
    selectAll,
    setSpacePressed,
    setIsPanning,
    setActiveTool,
    undo,
    redo,
    getDocument,
    restoreHistoryDocument,
    addImages,
    screenToCanvas,
    handleCancelOutpainting,
    handleExecuteOutpainting,
  ])

  // 1.1 外部多图片文件拖拽置入画布 (Drag & Drop)
  useEffect(() => {
    // dragenter/dragleave 计数在跨 iframe、拖到画布外松手、Esc 取消时会漏掉 dragleave，
    // 浮层就一直挂着。文件悬停期间浏览器会持续触发 dragover，超时没收到就视为拖拽已结束。
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    const resetDrag = () => {
      clearTimeout(hideTimer)
      dragDepthRef.current = 0
      setIsDraggingFiles(false)
    }
    const armHideTimer = () => {
      clearTimeout(hideTimer)
      hideTimer = setTimeout(resetDrag, 800)
    }

    // 外部文件，或从右侧聊天框拖来的图片（同源宿主页按自定义类型带上图片地址）
    const isImageDrag = (e: DragEvent) => {
      const types = e.dataTransfer?.types
      return Boolean(types && (types.includes('Files') || types.includes(HOST_IMAGE_DRAG_TYPE)))
    }

    const onDragEnter = (e: DragEvent) => {
      if (!snapshotHydratedRef.current) return
      if (isImageDrag(e)) {
        dragDepthRef.current++
        e.preventDefault()
        setIsDraggingFiles(true)
        armHideTimer()
      }
    }

    const onDragOver = (e: DragEvent) => {
      if (!snapshotHydratedRef.current) return
      if (isImageDrag(e)) {
        e.preventDefault()
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'copy'
        }
        armHideTimer()
      }
    }

    const onDragLeave = (e: DragEvent) => {
      if (isImageDrag(e)) {
        dragDepthRef.current--
        if (dragDepthRef.current <= 0) resetDrag()
      }
    }

    const onDrop = async (e: DragEvent) => {
      if (!snapshotHydratedRef.current) return
      resetDrag()
      // 弹窗（如 AI 换装的本地上传区）自行处理拖入的文件
      if ((e.target as HTMLElement | null)?.closest?.('[data-modal]')) return

      const hostImageUrl = e.dataTransfer?.getData(HOST_IMAGE_DRAG_TYPE)
      if (hostImageUrl) {
        e.preventDefault()
        e.stopPropagation()
        insertImagesAuto([hostImageUrl])
        return
      }

      const files = e.dataTransfer?.files
      if (!files || files.length === 0) return

      e.preventDefault()
      e.stopPropagation()

      const loaded = await loadImagesFromFiles(files)
      if (loaded.length > 0) {
        insertImagesAuto(loaded)
      }
    }

    window.addEventListener('dragenter', onDragEnter)
    // 捕获阶段监听 dragover，避免子元素 stopPropagation 后误判拖拽结束
    window.addEventListener('dragover', onDragOver, true)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    window.addEventListener('dragend', resetDrag)
    window.addEventListener('blur', resetDrag)

    return () => {
      clearTimeout(hideTimer)
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver, true)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('dragend', resetDrag)
      window.removeEventListener('blur', resetDrag)
    }
  }, [insertImagesAuto])

  // 2. 原生非 passive 滚轮与手势监听（彻底杜绝放大整个浏览器界面）
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleNativeWheel = (e: WheelEvent) => {
      // 模态弹窗内的滚轮交给弹窗自身，不平移/缩放画布
      if ((e.target as HTMLElement | null)?.closest?.('[data-modal]')) return
      // 检查滚轮事件是否发生在下拉框、弹出层或具有滚动条的子元素内，避免拦截子区域的原生滚动
      let el = e.target as HTMLElement | null
      while (el && el !== container) {
        const style = window.getComputedStyle(el)
        const overflowY = style.overflowY
        const overflowX = style.overflowX
        const isScrollableY =
          (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
          el.scrollHeight > el.clientHeight
        const isScrollableX =
          (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'overlay') &&
          el.scrollWidth > el.clientWidth

        if (
          isScrollableY ||
          isScrollableX ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'INPUT' ||
          el.tagName === 'SELECT'
        ) {
          return
        }
        el = el.parentElement
      }

      e.preventDefault()
      e.stopPropagation()

      const isCtrlOrMeta = e.ctrlKey || e.metaKey
      if (isCtrlOrMeta) {
        // 触控板捏合或 Ctrl/Cmd+滚轮：区分设备灵敏度并叠加用户自定义缩放速度倍率
        const factor = getWheelZoomFactor(
          e as WheelEvent & { wheelDeltaY?: number },
          canvasZoomSpeedRef.current
        )
        if (factor !== 1) {
          zoomAt({ x: e.clientX, y: e.clientY }, factor)
        }
      } else if (e.shiftKey) {
        // 兼容浏览器已将 Shift+滚轮转换成 deltaX 的情况。
        const panSpeed = canvasPanSpeedRef.current
        panBy(-(e.deltaX || e.deltaY) * panSpeed, 0)
      } else {
        // 双指滑动平移或鼠标常规滚轮
        const panSpeed = canvasPanSpeedRef.current
        panBy(-e.deltaX * panSpeed, -e.deltaY * panSpeed)
      }

      // 视角变动后防抖触发存盘
      clearTimeout(wheelTimerRef.current)
      wheelTimerRef.current = setTimeout(() => {
        useCanvasStore.setState((s) => ({ isDirty: true, editSequence: (s.editSequence || 0) + 1 }))
      }, 1000)
    }

    const preventGesture = (e: Event) => {
      e.preventDefault()
    }

    container.addEventListener('wheel', handleNativeWheel, { passive: false })
    container.addEventListener('gesturestart', preventGesture as any, { passive: false })
    container.addEventListener('gesturechange', preventGesture as any, { passive: false })
    container.addEventListener('gestureend', preventGesture as any, { passive: false })

    return () => {
      container.removeEventListener('wheel', handleNativeWheel)
      container.removeEventListener('gesturestart', preventGesture as any)
      container.removeEventListener('gesturechange', preventGesture as any)
      container.removeEventListener('gestureend', preventGesture as any)
    }
  }, [zoomAt, panBy])

  // 3. 画布背景拖拽平移 & 框选
  const handleMouseDown = (e: React.MouseEvent) => {
    if (contextMenu.visible) {
      setContextMenu((m) => ({ ...m, visible: false }))
    }

    // 中键平移、或者按住空格键点左键、或者抓手工具点左键：触发平移
    if (e.button === 1 || (e.button === 0 && (isSpacePressed || activeTool === 'hand'))) {
      e.preventDefault()
      isMouseDownRef.current = true
      setIsPanning(true)
      lastMousePosRef.current = { x: e.clientX, y: e.clientY }
      return
    }

    // 在空白区域按下
    const isCanvasBg =
      e.target === containerRef.current ||
      (e.target as HTMLElement).getAttribute('data-canvas-bg') === 'true'
    if (isCanvasBg) {
      if (outpaintingImageIdRef.current) {
        handleCancelOutpainting()
      }
      clearSelection()

      if (activeTool === 'text') {
        const pt = screenToCanvas({ x: e.clientX, y: e.clientY })
        addText({
          x: Math.round(pt.x),
          y: Math.round(pt.y),
        })
        setActiveTool('select')
        return
      }

      if (activeTool === 'select' && e.button === 0) {
        // 开启框选
        setMarqueeStart({ x: e.clientX, y: e.clientY })
        setMarqueeCurrent({ x: e.clientX, y: e.clientY })
      }
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (marqueeStart) {
      setMarqueeCurrent({ x: e.clientX, y: e.clientY })
    }
  }

  const handleMouseUp = () => {
    if (isPanning) {
      clearTimeout(wheelTimerRef.current)
      wheelTimerRef.current = setTimeout(() => {
        useCanvasStore.setState((s) => ({ isDirty: true, editSequence: (s.editSequence || 0) + 1 }))
      }, 1000)
    }

    isMouseDownRef.current = false
    setIsPanning(false)

    // 框选结束判定
    if (marqueeStart && marqueeCurrent) {
      const sx = Math.min(marqueeStart.x, marqueeCurrent.x)
      const sy = Math.min(marqueeStart.y, marqueeCurrent.y)
      const sw = Math.abs(marqueeCurrent.x - marqueeStart.x)
      const sh = Math.abs(marqueeCurrent.y - marqueeStart.y)

      if (sw > 6 || sh > 6) {
        // 转换为画布世界坐标系
        const topLeft = screenToCanvas({ x: sx, y: sy })
        const bottomRight = screenToCanvas({ x: sx + sw, y: sy + sh })

        const pageImages = images.filter((im) => im.pageId === activePageId)
        const hitImageIds = pageImages
          .filter((im) => {
            const imR = im.x + im.width
            const imB = im.y + im.height
            return !(
              imR < topLeft.x ||
              im.x > bottomRight.x ||
              imB < topLeft.y ||
              im.y > bottomRight.y
            )
          })
          .map((im) => im.id)

        const pageTexts = (texts || []).filter((t) => t.pageId === activePageId)
        const hitTextIds = pageTexts
          .filter((t) => {
            const b = getTextBoundingBox(t)
            return !(
              b.x + b.width < topLeft.x ||
              b.x > bottomRight.x ||
              b.y + b.height < topLeft.y ||
              b.y > bottomRight.y
            )
          })
          .map((t) => t.id)

        if (hitImageIds.length > 0 && hitTextIds.length > 0) {
          setSelected([...hitImageIds, ...hitTextIds], 'mixed')
        } else if (hitImageIds.length > 0) {
          setSelected(hitImageIds, 'image')
        } else if (hitTextIds.length > 0) {
          setSelected(hitTextIds, 'text')
        }
      }

      setMarqueeStart(null)
      setMarqueeCurrent(null)
    }
  }

  // 4. 恢复快照
  useEffect(() => {
    let active = true
    let retryTimer: ReturnType<typeof setTimeout> | null = null

    const drainPendingCommandsAndNotify = () => {
      snapshotHydratedRef.current = true
      setSnapshotStatus('ready')
      const queued = pendingHostCommandsRef.current
      pendingHostCommandsRef.current = []
      for (const cmd of queued) {
        if (cmd.type === 'designflow:insert-image') {
          const items: any[] = Array.isArray(cmd.images) && cmd.images.length
            ? cmd.images
            : Array.isArray(cmd.urls) && cmd.urls.length
            ? cmd.urls
            : cmd.url
            ? [cmd.url]
            : []
          if (items.length > 0) {
            insertImagesAuto(items, cmd.mode, cmd.name, cmd.select !== false)
            const insertedUrls = items.map((it) => (typeof it === 'string' ? it : it?.url || ''))
            window.parent.postMessage({ type: 'designflow:editor-inserted', urls: insertedUrls, mode: cmd.mode }, '*')
          }
        } else if (cmd.type === 'designflow:new-canvas') {
          const { activePageId, images, texts } = useCanvasStore.getState()
          const pageImages = images.filter((im) => im.pageId === activePageId)
          const pageTexts = texts.filter((t) => t.pageId === activePageId)
          if (pageImages.length === 0 && pageTexts.length === 0) {
            renamePage(activePageId, cmd.pageName || '画板 1')
          } else {
            createPage(cmd.pageName)
          }
        } else if (cmd.type === 'designflow:set-page-name' && cmd.name) {
          renamePage(useCanvasStore.getState().activePageId, cmd.name)
        }
      }
      notifyReady()
    }

    if (!editorUserId) {
      drainPendingCommandsAndNotify()
      return
    }

    const scheduleRetry = () => {
      if (!active) return
      setSnapshotStatus('error')
      retryTimer = setTimeout(loadSnapshot, 2000)
    }

    const loadSnapshot = async () => {
      try {
        const response = await requestSnapshot(editorSnapshotUrl)
        if (!active) return
        if (!response.ok) {
          if (response.status === 401) {
            window.parent.postMessage({ type: 'designflow:auth-required' }, '*')
          }
          throw new Error(`快照请求失败 (${response.status})`)
        }
        const data = response.body
        if (!active) return
        if (data.snapshot) {
          const parsed = typeof data.snapshot === 'string' ? JSON.parse(data.snapshot) : data.snapshot
          const converted = convertLegacyTldrawSnapshot(parsed)
          if (!converted) throw new Error('无法识别快照格式')
          loadDocument(converted, Number(data.revision || 0))
        } else {
          loadDocument(useCanvasStore.getState().getDocument(), Number(data.revision || 0))
        }
        drainPendingCommandsAndNotify()
      } catch (err) {
        console.warn('[Canvas] 快照加载失败:', err)
        scheduleRetry()
      }
    }

    loadSnapshot()

    return () => {
      active = false
      if (retryTimer) clearTimeout(retryTimer)
    }
  }, [insertImagesAuto, createPage, renamePage, loadDocument])

  // 冲突解决控制器：生命周期独立于防抖保存 effect，重试循环不受每次编辑 cleanup 的影响
  const resolveConflict = useCallback(() => {
    if (!editorUserId || !isConflictRef.current) {
      isResolvingConflictRef.current = false
      return
    }

    isResolvingConflictRef.current = true

    requestSnapshot(currentSnapshotUrl(false))
      .then((r) => {
        if (isTeamCanvasGone(r.status)) {
          isConflictRef.current = false
          isResolvingConflictRef.current = false
          handleTeamCanvasGone()
          return null
        }
        return r.ok ? r.body : null
      })
      .then((data) => {
        if (!isConflictRef.current) {
          isResolvingConflictRef.current = false
          return
        }
        if (data && data.snapshot) {
          try {
            const parsed = typeof data.snapshot === 'string' ? JSON.parse(data.snapshot) : data.snapshot
            const converted = convertLegacyTldrawSnapshot(parsed)
            if (converted) {
              isConflictRef.current = false
              isResolvingConflictRef.current = false
              clearTimeout(conflictRetryTimerRef.current)
              mergeConflictDocument(converted, Number(data.revision || useCanvasStore.getState().revision + 1))
              // 团队画布合并了别人的修改：撤销记录是整份快照，保留会在撤销时抹掉别人的修改
              if (useTeamStore.getState().source.kind === 'team') useHistoryStore.getState().clear()
              setSaveStatus(useCanvasStore.getState().isDirty ? 'saving' : 'saved')
              return
            }
          } catch (err) {
            console.warn('[Canvas] 冲突快照解析错误:', err)
          }
        }
        // 远端快照尚未拉取成功，排定独立重试
        if (isConflictRef.current) {
          clearTimeout(conflictRetryTimerRef.current)
          conflictRetryTimerRef.current = setTimeout(resolveConflict, 2000)
        }
      })
      .catch((err) => {
        console.warn('[Canvas] 冲突快照拉取网络失败:', err)
        if (isConflictRef.current) {
          clearTimeout(conflictRetryTimerRef.current)
          conflictRetryTimerRef.current = setTimeout(resolveConflict, 2000)
        }
      })
  }, [mergeConflictDocument])

  const startConflictResolution = useCallback(() => {
    isConflictRef.current = true
    setSaveStatus('saving')
    if (isResolvingConflictRef.current) return
    clearTimeout(conflictRetryTimerRef.current)
    resolveConflict()
  }, [resolveConflict])

  // 组件卸载时清理独立冲突定时器
  useEffect(() => {
    return () => {
      isConflictRef.current = false
      clearTimeout(conflictRetryTimerRef.current)
      clearTimeout(autoSaveRetryTimerRef.current)
      clearTimeout(wheelTimerRef.current)
    }
  }, [])

  // 5. 自动防抖存盘
  useEffect(() => {
    if (!isDirty) {
      dirtySinceRef.current = null
      return
    }
    if (!snapshotHydratedRef.current || !editorUserId) return
    if (isConflictRef.current) return // 冲突等待处理中时暂停主动保存

    if (dirtySinceRef.current === null) dirtySinceRef.current = Date.now()
    setSaveStatus('saving')
    setSaveError('')
    const timer = setTimeout(() => {
      if (saveInFlightRef.current) {
        // Completion updates the revision or schedules a retry; do not manufacture edits.
        return
      }

      const state = useCanvasStore.getState()
      const saveSeq = state.editSequence
      const saveIntent = state.lastSaveIntent || 'update'
      const baseRev = state.revision
      const doc = getDocument()

      saveInFlightRef.current = true
      dirtySinceRef.current = null

      requestSnapshot(currentSnapshotUrl(true), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSnapshotSavePayload(doc, state.baseDocument, baseRev, saveIntent)),
      })
        .then((res) => {
          if (res.ok) {
            isConflictRef.current = false
            clearTimeout(autoSaveRetryTimerRef.current)
            const d = res.body
            if (d?.saved !== true || !Number.isInteger(d.revision) || d.revision <= baseRev) {
              throw new Error('服务端未确认保存成功')
            }
            markSaved(d.revision, saveSeq, doc)
            if (d.rewritten_urls && Object.keys(d.rewritten_urls).length) {
              useCanvasStore.getState().replaceImageUrls(d.rewritten_urls)
            }
            setSaveStatus(useCanvasStore.getState().isDirty ? 'saving' : 'saved')
          } else if (res.status === 401) {
            console.warn('[Canvas] 会话未认证或已过期 (401)，保存未执行，保留本地修改')
            setSaveStatus('error')
            setSaveError('登录已过期，本地修改尚未保存，请重新登录')
            window.parent.postMessage({ type: 'designflow:auth-required' }, '*')
            clearTimeout(autoSaveRetryTimerRef.current)
          } else if (isTeamCanvasGone(res.status)) {
            handleTeamCanvasGone()
          } else if (res.status === 409) {
            const body = res.body
            if (isStaleSnapshotConflict(body)) {
              startConflictResolution()
            } else {
              console.warn('[Canvas] 保存被保护性拒绝，保留本地修改:', body)
              clearTimeout(autoSaveRetryTimerRef.current)
              setSaveError('保存被安全保护拦截，本地修改尚未保存，请勿刷新或关闭页面')
              setSaveStatus('error')
            }
          } else {
            setSaveStatus('error')
            setSaveError(`画布暂时无法保存，本地修改已保留，稍后自动重试`)
            clearTimeout(autoSaveRetryTimerRef.current)
            autoSaveRetryTimerRef.current = setTimeout(() => {
              if (useCanvasStore.getState().isDirty && snapshotHydratedRef.current && !isConflictRef.current) {
                useCanvasStore.setState((s) => ({ editSequence: (s.editSequence || 0) + 1 }))
              }
            }, 4000)
          }
        })
        .catch((err) => {
          console.warn('[Canvas] 保存网络失败:', err)
          setSaveStatus('error')
          setSaveError('保存请求超时或网络异常，本地修改已保留，稍后自动重试')
          clearTimeout(autoSaveRetryTimerRef.current)
          autoSaveRetryTimerRef.current = setTimeout(() => {
            if (useCanvasStore.getState().isDirty && snapshotHydratedRef.current && !isConflictRef.current) {
              useCanvasStore.setState((s) => ({ editSequence: (s.editSequence || 0) + 1 }))
            }
          }, 4000)
        })
        .finally(() => {
          saveInFlightRef.current = false
        })
    }, Math.max(0, Math.min(800, 5000 - (Date.now() - dirtySinceRef.current))))

    return () => {
      clearTimeout(timer)
    }
  }, [isDirty, editSequence, revision, getDocument, markSaved, startConflictResolution])

  // 页面卸载或刷新时，如有未保存的修改，发起 keepalive 同步存盘，避免刷新丢数据
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const state = useCanvasStore.getState()
      if (!state.isDirty || !snapshotHydratedRef.current || !editorUserId || isConflictRef.current) {
        if (state.isDirty) {
          event.preventDefault()
          event.returnValue = ''
        }
        return
      }
      // keepalive has a small browser quota; never treat it as confirmed persistence.
      event.preventDefault()
      event.returnValue = ''
      const doc = getDocument()
      const payload = JSON.stringify(buildSnapshotSavePayload(
        doc, state.baseDocument, state.revision, state.lastSaveIntent || 'update',
      ))
      try {
        fetch(currentSnapshotUrl(true), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {})
      } catch (e) {}
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [getDocument])

  // 6. 主站握手与 postMessage
  const notifyReady = useCallback(() => {
    window.parent.postMessage({ type: 'designflow:editor-ready' }, '*')
  }, [])

  useTeamCanvasSync({
    snapshotHydratedRef,
    saveInFlightRef,
    isConflictRef,
    personalSnapshotUrl: editorSnapshotUrl,
    getBusyReason: () => {
      // 生成结果会写回发起时的画布，任务未完成前不能换到另一份文档
      if (aiState.status === 'running' || outfitTasks.some((t) => t.status === 'running')) {
        return '有 AI 任务正在进行，完成后再切换画布'
      }
      return null
    },
    onSwitched: () => {
      setSaveStatus(useCanvasStore.getState().isDirty ? 'saving' : 'saved')
      const queued = pendingHostCommandsRef.current
      pendingHostCommandsRef.current = []
      for (const cmd of queued) window.dispatchEvent(new MessageEvent('message', { data: cmd }))
    },
  })

  useEffect(() => {
    const handleHostMessage = (e: MessageEvent) => {
      const data = e.data
      if (!data || typeof data !== 'object') return

      if (data.type === 'designflow:ping') {
        if (snapshotHydratedRef.current) {
          notifyReady()
        }
        return
      }

      if (data.type === 'designflow:canvas-preferences') {
        if (data.canvas_zoom_speed !== undefined) {
          canvasZoomSpeedRef.current = clampCanvasSpeed(data.canvas_zoom_speed)
        }
        if (data.canvas_pan_speed !== undefined) {
          canvasPanSpeedRef.current = clampCanvasSpeed(data.canvas_pan_speed)
        }
        return
      }

      if (data.type === 'designflow:auth-restored') {
        if (isConflictRef.current) {
          startConflictResolution()
        } else {
          useCanvasStore.setState((s) => ({
            editSequence: (s.editSequence || 0) + 1,
            isDirty: true,
          }))
        }
        return
      }

      if (data.type === 'designflow:pending-images') {
        const nextItems = Array.isArray(data.items) ? data.items : []
        const nowMs = Date.now()
        setPendingGenImages((prev) => {
          const transition = applyPendingImagesUpdate(prev, nextItems, nowMs, lastInsertAtRef.current)
          if (transition.cancelClearTimer && pendingClearTimerRef.current !== null) {
            window.clearTimeout(pendingClearTimerRef.current)
            pendingClearTimerRef.current = null
          }
          if (transition.resetAnchor) {
            pendingLayoutAnchorRef.current = null
          }
          if (transition.scheduleClear) {
            if (pendingClearTimerRef.current !== null) {
              window.clearTimeout(pendingClearTimerRef.current)
            }
            pendingClearTimerRef.current = window.setTimeout(() => {
              pendingClearTimerRef.current = null
              pendingLayoutAnchorRef.current = null
              setPendingGenImages([])
            }, PENDING_CLEAR_BUFFER_MS)
          }
          return transition.nextItems
        })
        return
      }

      if (data.type === 'designflow:insert-image') {
        if (!snapshotHydratedRef.current) {
          pendingHostCommandsRef.current.push(data)
          return
        }
        const items: any[] = Array.isArray(data.images) && data.images.length
          ? data.images
          : Array.isArray(data.urls) && data.urls.length
          ? data.urls
          : data.url
          ? [data.url]
          : []
        const insertedUrls = items.map((it) => (typeof it === 'string' ? it : it?.url || ''))
        lastInsertAtRef.current = Date.now()
        const hadClearTimer = pendingClearTimerRef.current !== null
        setPendingGenImages((prev) => {
          const transition = applyInsertImagesToPending(prev, insertedUrls, hadClearTimer)
          if (transition.cancelClearTimer && pendingClearTimerRef.current !== null) {
            window.clearTimeout(pendingClearTimerRef.current)
            pendingClearTimerRef.current = null
          }
          if (transition.resetAnchor) {
            pendingLayoutAnchorRef.current = null
          }
          return transition.nextItems
        })
        if (items.length > 0) {
          const inserted = insertImagesAuto(items, data.mode, data.name, data.select !== false)
          if (inserted.length > 0) {
            setFreshRevealIds((prev) => {
              const next = { ...prev }
              inserted.forEach((im) => { next[im.id] = true })
              return next
            })
          }
          window.parent.postMessage({ type: 'designflow:editor-inserted', urls: insertedUrls, mode: data.mode }, '*')
        }
        return
      }

      // 新建/命名画布只作用于个人画布；打开团队画布时先回到个人画布再执行
      if ((data.type === 'designflow:new-canvas' || data.type === 'designflow:set-page-name')
        && snapshotHydratedRef.current && useTeamStore.getState().source.kind === 'team') {
        pendingHostCommandsRef.current.push(data)
        useTeamStore.getState().requestOpen({ kind: 'personal' })
        return
      }

      if (data.type === 'designflow:new-canvas') {
        if (!snapshotHydratedRef.current) {
          pendingHostCommandsRef.current.push(data)
          return
        }
        const { activePageId: currPageId, images: currImages, texts: currTexts } = useCanvasStore.getState()
        const pageImages = currImages.filter((im) => im.pageId === currPageId)
        const pageTexts = currTexts.filter((t) => t.pageId === currPageId)
        if (pageImages.length === 0 && pageTexts.length === 0) {
          renamePage(currPageId, data.pageName || '画板 1')
        } else {
          createPage(data.pageName)
        }
        return
      }

      if (data.type === 'designflow:set-page-name') {
        if (!snapshotHydratedRef.current) {
          pendingHostCommandsRef.current.push(data)
          return
        }
        if (data.name) {
          renamePage(activePageId, data.name)
        }
        return
      }

      if (data.type === 'designflow:undo') {
        const doc = getDocument()
        const prev = undo(doc)
        if (prev) restoreHistoryDocument(prev)
        return
      }

      if (data.type === 'designflow:redo') {
        const doc = getDocument()
        const next = redo(doc)
        if (next) restoreHistoryDocument(next)
        return
      }
    }

    window.addEventListener('message', handleHostMessage)
    return () => window.removeEventListener('message', handleHostMessage)
  }, [notifyReady, insertImagesAuto, createPage, renamePage, activePageId, undo, redo, getDocument, restoreHistoryDocument])

  // 7. 自动同步画布选中的图片给主站聊天框作为参考图；点选空白或非图片时，通知主站清空自动参考图
  useEffect(() => {
    if (!snapshotHydratedRef.current) return

    if ((selectedType === 'image' || selectedType === 'mixed') && selectedIds.length > 0) {
      const selectedImages = images.filter((im) => im.pageId === activePageId && selectedIds.includes(im.id))
      if (selectedImages.length > 0) {
        const payload = selectedImages.map((im, idx) => ({
          src: im.url,
          name: im.name || `reference-${idx + 1}.png`,
        }))
        window.parent.postMessage(
          {
            type: 'designflow:use-as-reference',
            images: payload,
          },
          '*'
        )
        return
      }
    }

    // 选区为空或非图片时，通知主站清空画布自动参考图（不影响用户手动上传的参考图）
    window.parent.postMessage(
      {
        type: 'designflow:use-as-reference',
        images: [],
      },
      '*'
    )
  }, [selectedIds, selectedType, images, activePageId])

  // 过滤当前活动页面的画板和图片
  const currentFrames = frames.filter((f) => f.pageId === activePageId)
  const currentImages = images.filter((im) => im.pageId === activePageId)
  const currentTexts = (texts || []).filter((t) => t.pageId === activePageId)

  // 正在扩图的目标图元
  const outpaintingTarget = currentImages.find((im) => im.id === outpaintingImageId)
  const outpaintingPlan = outpaintingTarget
    ? getOutpaintingPlan(outpaintingTarget, outpaintInitialImage, outpaintMargins, outpaintingHighMode ? 'high' : 'fast', outpaintingLimits)
    : undefined
  if (outpaintingPlan && (outpaintingConfigError || outpaintingSourceError)) {
    outpaintingPlan.error = outpaintingConfigError || outpaintingSourceError
  }

  // 选中的图片与文本（单图、多图、纯多选文本及图文混合选区均挂载变换拉伸手柄）
  const selectedOverlayImages =
    selectedType === 'image' || selectedType === 'mixed'
      ? currentImages.filter((im) => selectedIds.includes(im.id))
      : []
  const selectedOverlayTexts =
    selectedType === 'mixed' || (selectedType === 'text' && selectedIds.length > 1)
      ? currentTexts.filter((t) => selectedIds.includes(t.id))
      : []
  const showSelectionOverlay =
    selectedOverlayImages.length > 0 || selectedOverlayTexts.length > 1
  const singleSelectedImage =
    selectedOverlayImages.length === 1 && selectedOverlayTexts.length === 0
      ? selectedOverlayImages[0]
      : null

  // 抓手或平移交互模式（在此模式下子图元不截断点击与移动事件，支持画布全局统一抓取）
  const isHandOrPanMode = isSpacePressed || activeTool === 'hand' || isPanning

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => {
        e.preventDefault()
        const isCanvasBackground =
          e.target === containerRef.current ||
          (e.target as HTMLElement).getAttribute('data-canvas-bg') === 'true'
        if (isCanvasBackground) {
          if (outpaintingImageIdRef.current) {
            handleCancelOutpainting()
          }
          clearSelection()
        }
        setContextMenu({
          visible: true,
          x: e.clientX,
          y: e.clientY,
          targetType: 'canvas',
        })
      }}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        touchAction: 'none',
        overscrollBehavior: 'none',
        cursor: isPanning
          ? 'grabbing'
          : isSpacePressed || activeTool === 'hand'
          ? 'grab'
          : activeTool === 'text'
          ? 'text'
          : 'default',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        backgroundColor: '#f8fafc',
      }}
    >
      {/* 顶部多画板标签栏与存盘指示 */}
      <div style={{ pointerEvents: isPanning ? 'none' : 'auto' }}>
        <TopBar saveStatus={saveStatus} saveError={saveError} onRetrySave={() => {
          if (isConflictRef.current) {
            startConflictResolution()
          } else if (!saveInFlightRef.current && snapshotHydratedRef.current) {
            clearTimeout(autoSaveRetryTimerRef.current)
            useCanvasStore.setState((s) => ({ editSequence: s.editSequence + 1 }))
          }
        }} />
        <TeamActivityPanel />
      </div>

      {/* 切换画布期间锁住画布，避免新修改被即将加载的文档覆盖 */}
      {teamSwitching && (
        <div
          aria-hidden
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation() }}
          style={{ position: 'absolute', inset: 0, zIndex: 9000, cursor: 'progress' }}
        />
      )}

      {/* 点阵网格背景 */}
      <CanvasGrid zoom={zoom} panX={panX} panY={panY} />

      {/* 无限视口容器（应用矩阵变换） */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          transformOrigin: '0 0',
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
          pointerEvents: 'none',
        }}
      >
        {/* 画板列表 */}
        {currentFrames.map((frame) => (
          <div key={frame.id} style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <FrameShape
              frame={frame}
              isSelected={selectedType === 'frame' && selectedIds.includes(frame.id)}
              onSelect={() => {
                if (outpaintingImageIdRef.current) {
                  handleCancelOutpainting()
                }
                setSelected([frame.id], 'frame')
              }}
              onContextMenu={(e) => {
                if (outpaintingImageIdRef.current) {
                  handleCancelOutpainting()
                }
                setSelected([frame.id], 'frame')
                setContextMenu({
                  visible: true,
                  x: e.clientX,
                  y: e.clientY,
                  targetId: frame.id,
                  targetType: 'frame',
                })
              }}
            />
          </div>
        ))}

        {/* 图片图元列表 */}
        {currentImages.map((im) => (
          <div key={im.id} style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <ImageShape
              image={im}
              isSelected={(selectedType === 'image' || selectedType === 'mixed') && selectedIds.includes(im.id)}
              isSingleSelected={selectedType === 'image' && selectedIds.length === 1 && selectedIds[0] === im.id}
              revealOnLoad={Boolean(freshRevealIds[im.id])}
              onRevealComplete={() => {
                setFreshRevealIds((prev) => {
                  if (!prev[im.id]) return prev
                  const next = { ...prev }
                  delete next[im.id]
                  return next
                })
              }}
              onSelect={(isShift) => {
                if (outpaintingImageIdRef.current && outpaintingImageIdRef.current !== im.id) {
                  handleCancelOutpainting()
                }
                if (isShift) {
                  toggleSelected(im.id, 'image')
                } else {
                  setSelected([im.id], 'image')
                }
              }}
              onDoubleClick={() => {
                if (outpaintingImageIdRef.current && outpaintingImageIdRef.current !== im.id) {
                  handleCancelOutpainting()
                }
                setSelected([im.id], 'image')
                setQuickEditImage(im)
                setQuickEditMarkers([])
              }}
              onContextMenu={(e) => {
                if (outpaintingImageIdRef.current && outpaintingImageIdRef.current !== im.id) {
                  handleCancelOutpainting()
                }
                if (!selectedIds.includes(im.id)) {
                  setSelected([im.id], 'image')
                }
                setContextMenu({
                  visible: true,
                  x: e.clientX,
                  y: e.clientY,
                  targetId: im.id,
                  targetType: 'image',
                })
              }}
            />
          </div>
        ))}

        {/* 正在生成的动态创意图片占位符（纯临时覆盖层，不落库，严格对齐 reflowSequentialImages 槽位顺序） */}
        {pendingGenImages.length > 0 && (() => {
          const cached = pendingLayoutAnchorRef.current
          let layoutCtx: { anchorX: number; anchorY: number; baseIndex: number }
          if (cached && cached.pageId === activePageId && cached.imageCount === currentImages.length) {
            layoutCtx = cached.ctx
          } else {
            const seq = getSequentialLayoutContext(images, frames, activePageId)
            const orderedCount = getSortedSequentialImages(images, activePageId, 'stored').length
            layoutCtx = {
              anchorX: seq.anchorX,
              anchorY: seq.anchorY,
              baseIndex: orderedCount,
            }
            pendingLayoutAnchorRef.current = {
              pageId: activePageId,
              imageCount: currentImages.length,
              ctx: layoutCtx,
            }
          }
          const itemsPerBlock = DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_ROWS_PER_BLOCK
          const blockWidth = DESIGNFLOW_GRID_COLUMNS * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
          return pendingGenImages.map((item, idx) => {
            const { width: w, height: h } = parsePendingAspectDimensions(
              item.aspectRatio,
              DESIGNFLOW_GRID_CELL_WIDTH,
              DESIGNFLOW_GRID_CELL_HEIGHT
            )
            const index = layoutCtx.baseIndex + idx
            const block = Math.floor(index / itemsPerBlock)
            const indexInBlock = index % itemsPerBlock
            const col = indexInBlock % DESIGNFLOW_GRID_COLUMNS
            const row = Math.floor(indexInBlock / DESIGNFLOW_GRID_COLUMNS)
            const cellX = layoutCtx.anchorX + block * blockWidth + col * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
            const cellY = layoutCtx.anchorY + row * (DESIGNFLOW_GRID_CELL_HEIGHT + DESIGNFLOW_GRID_GAP)
            const x = cellX + Math.round((DESIGNFLOW_GRID_CELL_WIDTH - w) / 2)
            const y = cellY
            return (
              <PendingImagePlaceholder
                key={item.id}
                item={item}
                x={x}
                y={y}
                width={w}
                height={h}
                cellX={cellX}
                cellWidth={DESIGNFLOW_GRID_CELL_WIDTH}
                cellHeight={DESIGNFLOW_GRID_CELL_HEIGHT}
                index={idx}
                zoom={zoom}
              />
            )
          })
        })()}

        {/* 文本图元列表 */}
        {currentTexts.map((txt) => (
          <div key={txt.id} style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <TextShape
              text={txt}
              isSelected={(selectedType === 'text' || selectedType === 'mixed') && selectedIds.includes(txt.id)}
              forceEdit={editingTextId === txt.id}
              onEditingEnd={() => setEditingTextId((cur) => (cur === txt.id ? null : cur))}
              onSelect={(isShift) => {
                if (outpaintingImageIdRef.current) {
                  handleCancelOutpainting()
                }
                if (isShift) {
                  toggleSelected(txt.id, 'text')
                } else {
                  setSelected([txt.id], 'text')
                }
              }}
              onContextMenu={(e) => {
                if (outpaintingImageIdRef.current) {
                  handleCancelOutpainting()
                }
                if (!selectedIds.includes(txt.id)) {
                  setSelected([txt.id], 'text')
                }
                setContextMenu({
                  visible: true,
                  x: e.clientX,
                  y: e.clientY,
                  targetId: txt.id,
                  targetType: 'text',
                })
              }}
            />
          </div>
        ))}

        {/* 智能磁吸辅助线（位于世界坐标系） */}
        <SnapGuides />

        {/* 单图 / 多图 / 纯多选文本 / 图文混合选区的变换拉伸手柄 Overlay */}
        {showSelectionOverlay && !outpaintingImageId && !quickEditImage && (
          <div style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <SelectionOverlay
              images={selectedOverlayImages}
              texts={selectedOverlayTexts}
              onDoubleClick={singleSelectedImage ? () => {
                setQuickEditImage(singleSelectedImage)
                setQuickEditMarkers([])
              } : undefined}
              onDoubleClickImage={(im) => {
                setSelected([im.id], 'image')
                setQuickEditImage(im)
                setQuickEditMarkers([])
              }}
              onDoubleClickText={(txt) => {
                setSelected([txt.id], 'text')
                setEditingTextId(txt.id)
              }}
              onContextMenu={(e) => {
                const targetImage = singleSelectedImage || selectedOverlayImages[0]
                const targetText = selectedOverlayTexts[0]
                setContextMenu({
                  visible: true,
                  x: e.clientX,
                  y: e.clientY,
                  targetId: targetImage ? targetImage.id : (targetText?.id ?? null),
                  targetType: targetImage ? 'image' : 'text',
                })
              }}
            />
          </div>
        )}

        {/* 快捷修改精准标记点交互浮层 */}
        {quickEditImage && (
          <div style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <QuickEditMarkerOverlay
              image={quickEditImage}
              markers={quickEditMarkers}
              onAddMarker={handleAddQuickEditMarker}
              onUpdateMarker={handleUpdateQuickEditMarker}
              onRemoveMarker={handleRemoveQuickEditMarker}
            />
          </div>
        )}

        {/* 智能扩图交互外框 */}
        {outpaintingTarget && (
          <div style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
            <OutpaintingOverlay
              image={outpaintingTarget}
              margins={outpaintMargins}
              onMarginsChange={setOutpaintMargins}
              initialImage={outpaintInitialImage}
              onImageResize={handleOutpaintImageResize}
              isSubmitting={aiState.status === 'running' && aiState.type === 'outpainting'}
              outputSize={outpaintingPlan ? { width: outpaintingPlan.outputWidth, height: outpaintingPlan.outputHeight } : undefined}
            />
          </div>
        )}
      </div>

      {/* 框选矩形浮层 */}
      <MarqueeSelection startScreen={marqueeStart} currentScreen={marqueeCurrent} />

      {/* 选中图元的浮动工具条（位于屏幕坐标系） */}
      <div style={{ pointerEvents: isHandOrPanMode ? 'none' : 'auto' }}>
        <ContextualToolbar
          isOutpainting={Boolean(outpaintingImageId)}
          outpaintMargins={outpaintMargins}
          outpaintingPlan={outpaintingPlan}
          onStartOutpainting={handleStartOutpainting}
          onExecuteOutpainting={handleExecuteOutpainting}
          onCancelOutpainting={handleCancelOutpainting}
          onOpenCompareModal={(imgA, imgB) => setCompareImages([imgA, imgB])}
          onOpenViewAngle={(img) => {
            setQuickEditImage(null)
            setViewAngleImage(img)
          }}
          onPublishInspiration={(imgs) => {
            if (imgs.length > 0) setPublishInspirationImages(imgs)
          }}
        />
      </div>

      {/* 自定义右键上下文菜单 */}
      <ContextMenu
        menuState={contextMenu}
        onClose={() => setContextMenu((m) => ({ ...m, visible: false }))}
        onOpenImportModal={(screenPos) => {
          const pt = screenToCanvas(screenPos)
          setImportModalState({ visible: true, targetPos: pt })
        }}
        onOpenPropertiesModal={(img) => setPropertiesModalImage(img)}
        onOpenQuickEdit={(img) => {
          setSelected([img.id], 'image')
          setQuickEditImage(img)
          setQuickEditMarkers([])
        }}
        onOpenCompareModal={(imgA, imgB) => setCompareImages([imgA, imgB])}
        onOpenOutfitChange={(img) => {
          setSelected([img.id], 'image')
          setQuickEditImage(null)
          setOutfitImage(img)
        }}
        onOpenViewAngle={(img) => {
          setSelected([img.id], 'image')
          setQuickEditImage(null)
          setViewAngleImage(img)
        }}
        onPublishInspiration={(imgs) => {
          if (imgs.length > 0) setPublishInspirationImages(imgs)
        }}
        onCopySelected={() => {
          handleCopySelected()
        }}
        onPasteAt={(canvasPos) => {
          handlePasteCanvasPayload(null, canvasPos)
        }}
        onCopyToPage={handleCopyToPage}
      />

      {/* 导入产品图输入弹窗 */}
      <ImportProductModal
        visible={importModalState.visible}
        targetPos={importModalState.targetPos}
        onClose={() => setImportModalState((s) => ({ ...s, visible: false }))}
      />

      {/* 图片详细属性及 AI Prompt 弹窗 */}
      {propertiesModalImage && (
        <ImagePropertiesModal
          image={propertiesModalImage}
          onClose={() => setPropertiesModalImage(null)}
        />
      )}

      {/* 选中两张图片的 Before / After 对比弹窗 */}
      {compareImages && (
        <ImageCompareModal
          imageA={compareImages[0]}
          imageB={compareImages[1]}
          onClose={() => setCompareImages(null)}
        />
      )}

      {/* 画布单选/多选发布到灵感弹窗 */}
      {publishInspirationImages && publishInspirationImages.length > 0 && (
        <PublishInspirationModal
          images={publishInspirationImages}
          onClose={() => setPublishInspirationImages(null)}
        />
      )}

      {/* 图片快捷编辑弹出输入框 */}
      {quickEditImage && (
        <QuickEditPopover
          image={quickEditImage}
          markers={quickEditMarkers}
          onRemoveMarker={handleRemoveQuickEditMarker}
          onClearMarkers={handleClearQuickEditMarkers}
          onClose={() => {
            setQuickEditImage(null)
            setQuickEditMarkers([])
          }}
          onSubmit={handleQuickEditSubmit}
          isSubmitting={isQuickEditSubmitting}
        />
      )}

      {/* AI 换装弹窗 */}
      {outfitImage && (
        <OutfitChangeModal
          image={outfitImage}
          onClose={() => setOutfitImage(null)}
          onSubmit={handleOutfitSubmit}
        />
      )}

      {/* 切换视角弹窗 */}
      {viewAngleImage && (
        <ViewAnglePanel
          image={viewAngleImage}
          onClose={() => setViewAngleImage(null)}
          onSubmit={handleViewAngleSubmit}
        />
      )}

      {/* AI 换装 / 切换视角后台任务进度 */}
      <OutfitTaskTray
        tasks={outfitTasks}
        onDismiss={dismissOutfitTask}
      />

      {/* 快捷操作反馈轻提示 */}
      {quickEditToast && (
        <div
          style={{
            position: 'fixed',
            top: 54,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1100,
            backgroundColor: '#0f172a',
            color: '#ffffff',
            padding: '7px 16px',
            borderRadius: 99,
            fontSize: 12,
            fontWeight: 500,
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.22)',
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            pointerEvents: 'none',
          }}
        >
          <Sparkles size={13} />
          <span>{quickEditToast}</span>
        </div>
      )}

      {/* 竖向浮动右侧工具坞 */}
      <div style={{ pointerEvents: isPanning ? 'none' : 'auto' }}>
        <BottomToolbar />
      </div>

      {/* 左下角鸟瞰图 / Minimap 导航器 */}
      <div style={{ pointerEvents: isPanning ? 'none' : 'auto' }}>
        <Minimap />
      </div>

      {/* 右下角缩放控制条 */}
      <div style={{ pointerEvents: isPanning ? 'none' : 'auto' }}>
        <CanvasZoomBar />
      </div>

      {/* 外部多图拖拽放置指示浮层 */}
      {isDraggingFiles && (
        <div
          style={{
            position: 'absolute',
            inset: 12,
            borderRadius: 16,
            border: '2px dashed #3b82f6',
            backgroundColor: 'rgba(239, 246, 255, 0.76)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            zIndex: 999,
            pointerEvents: 'none',
            color: '#1d4ed8',
            boxShadow: '0 16px 40px rgba(37, 99, 235, 0.12)',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: '#dbeafe',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#2563eb',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.18)',
            }}
          >
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <div style={{ fontSize: 16, fontWeight: 600 }}>松开鼠标，自动排版置入图片</div>
          <div style={{ fontSize: 13, color: '#3b82f6' }}>支持批量多图导入，自动按 4 列流式网格排版并适配视野</div>
        </div>
      )}

      {snapshotStatus !== 'ready' && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(248, 250, 252, 0.94)',
            color: '#334155',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {snapshotStatus === 'loading' ? '正在加载画板…' : '正在重新连接画布…'}
        </div>
      )}
    </div>
  )
}
