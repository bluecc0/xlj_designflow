import { notifyError } from '../utils/feedback'
import React, { useState } from 'react'
import { Rotate3d, Sparkles } from 'lucide-react'
import { gridResultPlacement, useCanvasStore } from '../store/canvasStore'
import { useTeamStore } from '../store/teamStore'
import { NOT_PLACED_MESSAGE, sameCanvasSource } from '../utils/canvasTask'
import { useViewportStore } from '../store/viewportStore'
import { useAIOperationStore } from '../store/aiOperationStore'
import { TextToolbar } from './TextToolbar'
import type { OutpaintMargins, CanvasImage } from '../types'
import {
  runMatting,
  runUpscale,
  runVectorize,
  runLayerExtract,
  type OutpaintingMode,
} from '../services/aiImageService'
import { downloadImagesAsZip } from '../utils/zipDownload'
import { getImageDownloadTarget } from '../utils/imageDownload'
import { getTextBoundingBox } from '../utils/textBounds'
import type { OutpaintingPlan } from '../utils/outpainting'

interface Props {
  isOutpainting?: boolean
  outpaintMargins?: OutpaintMargins
  outpaintingPlan?: OutpaintingPlan
  onStartOutpainting: (imageId: string) => void
  onExecuteOutpainting?: (mode: OutpaintingMode) => void
  onCancelOutpainting?: () => void
  onOpenCompareModal?: (imageA: CanvasImage, imageB: CanvasImage) => void
  onOpenViewAngle?: (image: CanvasImage) => void
  onPublishInspiration?: (images: CanvasImage[]) => void
}

/**
 * 还原原版 tldraw 自研矢量线性图标（17×17）
 */
function DesignflowToolbarIcon({ name }: { name: 'download' | 'outpaint' | 'upscale' | 'vectorize' | 'matting' | 'layers' | 'compare' }) {
  const commonProps = {
    viewBox: '0 0 24 24',
    width: 17,
    height: 17,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  }

  if (name === 'download') {
    return (
      <svg {...commonProps}>
        <path d="M12 3v12" />
        <path d="M7 10l5 5 5-5" />
        <path d="M4 19h16" />
      </svg>
    )
  }

  if (name === 'outpaint') {
    return (
      <svg {...commonProps}>
        <path d="M8 8h8v8H8z" />
        <path d="M12 5V2m0 3-1.5-1.5M12 5l1.5-1.5" />
        <path d="M19 12h3m-3 0 1.5-1.5M19 12l1.5 1.5" />
        <path d="M12 19v3m0-3-1.5 1.5M12 19l1.5 1.5" />
        <path d="M5 12H2m3 0-1.5-1.5M5 12l-1.5 1.5" />
      </svg>
    )
  }

  if (name === 'upscale') {
    return (
      <svg {...commonProps}>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M20 20l-4.35-4.35" />
        <path d="M10.5 8v5" />
        <path d="M8 10.5h5" />
      </svg>
    )
  }

  if (name === 'vectorize') {
    return (
      <svg {...commonProps}>
        <circle cx="5" cy="19" r="1.6" />
        <circle cx="19" cy="5" r="1.6" />
        <path d="M6.3 17.8C10 14 12 10 17.6 6.4" />
      </svg>
    )
  }

  if (name === 'matting') {
    return (
      <svg {...commonProps}>
        <circle cx="6" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M20 4L8.12 15.88" />
        <path d="M14.47 14.48L20 20" />
        <path d="M8.12 8.12L12 12" />
      </svg>
    )
  }

  if (name === 'layers') {
    return (
      <svg {...commonProps}>
        <path d="M12 3l8 4.5-8 4.5-8-4.5z" />
        <path d="M4 12.5l8 4.5 8-4.5" />
        <path d="M4 16.5l8 4.5 8-4.5" />
      </svg>
    )
  }

  if (name === 'compare') {
    return (
      <svg {...commonProps}>
        <path d="M12 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7z" fill="currentColor" fillOpacity={0.16} stroke="none" />
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M12 2.5v19" />
      </svg>
    )
  }

  return null
}

export function ContextualToolbar({
  isOutpainting = false,
  outpaintMargins,
  outpaintingPlan,
  onStartOutpainting,
  onExecuteOutpainting,
  onCancelOutpainting,
  onOpenCompareModal,
  onOpenViewAngle,
  onPublishInspiration,
}: Props) {
  const selectedIds = useCanvasStore((s) => s.selectedIds)
  const selectedType = useCanvasStore((s) => s.selectedType)
  const images = useCanvasStore((s) => s.images)
  const texts = useCanvasStore((s) => s.texts)
  const addImage = useCanvasStore((s) => s.addImage)
  const addImages = useCanvasStore((s) => s.addImages)
  const alignSelected = useCanvasStore((s) => s.alignSelected)
  const tidyUpSelected = useCanvasStore((s) => s.tidyUpSelected)
  const reflowSequentialImages = useCanvasStore((s) => s.reflowSequentialImages)
  const activePageId = useCanvasStore((s) => s.activePageId)

  const zoom = useViewportStore((s) => s.zoom)
  const panX = useViewportStore((s) => s.panX)
  const panY = useViewportStore((s) => s.panY)

  const claimOperation = useAIOperationStore((s) => s.claimOperation)
  const updateOperation = useAIOperationStore((s) => s.updateOperation)
  const releaseOperation = useAIOperationStore((s) => s.releaseOperation)
  const aiState = useAIOperationStore((s) => s.state)

  const [activeTaskMsg, setActiveTaskMsg] = useState<string | null>(null)
  const [tidyGap, setTidyGap] = useState(24)
  const [isZipping, setIsZipping] = useState(false)
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null)

  const selectedImages = images.filter((im) => selectedIds.includes(im.id))
  const selectedTexts = selectedType === 'mixed' ? (texts || []).filter((t) => selectedIds.includes(t.id)) : []

  // 文本选中时显示文本专属控制工具条
  if (selectedType === 'text') {
    return <TextToolbar />
  }

  // 仅在有选中图片（含图文混合选区）时显示（画板不显示此图片工具条）
  if ((selectedType !== 'image' && selectedType !== 'mixed') || selectedImages.length === 0) return null

  // 计算选区在屏幕坐标系的中心与顶部位置
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const im of selectedImages) {
    minX = Math.min(minX, im.x)
    minY = Math.min(minY, im.y)
    maxX = Math.max(maxX, im.x + im.width)
    maxY = Math.max(maxY, im.y + im.height)
  }
  for (const t of selectedTexts) {
    const b = getTextBoundingBox(t)
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }

  if (minX === Infinity) return null

  if (isOutpainting && outpaintMargins) {
    minX -= outpaintMargins.left
    maxX += outpaintMargins.right
    minY -= outpaintMargins.top
    maxY += outpaintMargins.bottom
  }

  const screenCenterX = ((minX + maxX) / 2) * zoom + panX
  const screenTopY = minY * zoom + panY - 52

  const isSingleImage = selectedType === 'image' && selectedImages.length === 1
  const halfWidth = isSingleImage ? 230 : 260
  const clampedX = Math.max(halfWidth + 16, Math.min(window.innerWidth - (halfWidth + 16), screenCenterX))
  const clampedY = Math.max(62, screenTopY)

  // 1. 下载单张图片
  const handleDownloadSingle = (im: (typeof images)[0]) => {
    const target = getImageDownloadTarget(im)
    const a = document.createElement('a')
    a.href = target.url
    a.download = target.filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  // 2. 批量打包下载为 ZIP
  const handleBatchDownload = async () => {
    if (isZipping || selectedImages.length === 0) return
    setIsZipping(true)
    setZipProgress({ current: 0, total: selectedImages.length })

    try {
      await downloadImagesAsZip(
        selectedImages.map((im) => ({
          url: getImageDownloadTarget(im).url,
          name: im.name || 'image',
        })),
        {
          onProgress: (current, total) => {
            setZipProgress({ current, total })
          },
        }
      )
    } catch (err) {
      console.error('打包下载失败:', err)
      notifyError('打包下载失败，请重试')
    } finally {
      setIsZipping(false)
      setZipProgress(null)
    }
  }

  // 3. 智能抠图
  const handleMatting = async () => {
    const target = selectedImages[0]
    if (!target) return

    if (!claimOperation('matting', '智能抠图中...')) {
      notifyError('已有 AI 任务在进行中')
      return
    }
    setActiveTaskMsg('智能抠图中...')

    try {
      const origin = useTeamStore.getState().source
      const res = await runMatting(target.url, (msg) => {
        setActiveTaskMsg(msg)
        updateOperation({ message: msg })
      })

      // 只放回发起时的那份画布；排到网格最后一个空格（满 4 张换行），已有图片不动
      if (!sameCanvasSource(origin, useTeamStore.getState().source)) throw new Error(NOT_PLACED_MESSAGE)
      const { layoutMeta, ...place } = gridResultPlacement(target.pageId, res.width || target.width, res.height || target.height)
      addImage({
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        ...place,
        rotation: 0,
        url: res.imageUrl,
        name: `${target.name}-抠图`,
        meta: { operation: 'matting', sourceImageId: target.id, ...layoutMeta },
        naturalWidth: res.width,
        naturalHeight: res.height,
        locked: false,
        opacity: 1,
      })
    } catch (e: any) {
      notifyError(e, '图片暂时无法抠图，请稍后再试。')
    } finally {
      releaseOperation()
      setActiveTaskMsg(null)
    }
  }

  // 4. 高清放大 2x
  const handleUpscale = async () => {
    const target = selectedImages[0]
    if (!target) return

    if (!claimOperation('upscale', '超分高清放大中...')) {
      notifyError('已有 AI 任务在进行中')
      return
    }
    setActiveTaskMsg('超分高清放大中...')

    try {
      const origin = useTeamStore.getState().source
      const res = await runUpscale(target.url, 2, (msg) => {
        setActiveTaskMsg(msg)
        updateOperation({ message: msg })
      })

      // 只放回发起时的那份画布；排到网格最后一个空格（满 4 张换行），已有图片不动
      if (!sameCanvasSource(origin, useTeamStore.getState().source)) throw new Error(NOT_PLACED_MESSAGE)
      const { layoutMeta, ...place } = gridResultPlacement(target.pageId, res.width || target.width, res.height || target.height)
      addImage({
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        ...place,
        rotation: 0,
        url: res.imageUrl,
        name: `${target.name}-2x高清`,
        meta: { operation: 'upscale', sourceImageId: target.id, ...layoutMeta },
        naturalWidth: res.width,
        naturalHeight: res.height,
        locked: false,
        opacity: 1,
      })
    } catch (e: any) {
      notifyError(e, '图片暂时无法放大，请稍后再试。')
    } finally {
      releaseOperation()
      setActiveTaskMsg(null)
    }
  }

  // 5. 转矢量 SVG
  const handleVectorize = async () => {
    const target = selectedImages[0]
    if (!target) return

    if (!claimOperation('vectorize', '矢量化提取轮廓中...')) {
      notifyError('已有 AI 任务在进行中')
      return
    }
    setActiveTaskMsg('矢量化提取轮廓中...')

    try {
      const origin = useTeamStore.getState().source
      const res = await runVectorize(target.url, (msg) => {
        setActiveTaskMsg(msg)
        updateOperation({ message: msg })
      })

      // 只放回发起时的那份画布；排到网格最后一个空格（满 4 张换行），已有图片不动
      if (!sameCanvasSource(origin, useTeamStore.getState().source)) throw new Error(NOT_PLACED_MESSAGE)
      const { layoutMeta, ...place } = gridResultPlacement(target.pageId, target.naturalWidth || target.width, target.naturalHeight || target.height)
      addImage({
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        ...place,
        rotation: 0,
        url: res.svgUrl,
        name: `${target.name}-矢量`,
        meta: { operation: 'vectorize', sourceImageId: target.id, ...layoutMeta },
        locked: false,
        opacity: 1,
      })
    } catch (e: any) {
      notifyError(e, '图片暂时无法转换，请稍后再试。')
    } finally {
      releaseOperation()
      setActiveTaskMsg(null)
    }
  }

  // 6. 图层分离 PSD
  const handleLayerExtract = async () => {
    const target = selectedImages[0]
    if (!target) return

    if (!claimOperation('layer-extract', '正在分解 PSD 图层...')) {
      notifyError('已有 AI 任务在进行中')
      return
    }
    setActiveTaskMsg('正在分解 PSD 图层...')

    try {
      const res = await runLayerExtract(target.url, (msg) => {
        setActiveTaskMsg(msg)
        updateOperation({ message: msg })
      })

      if (res.psdUrl) {
        const a = document.createElement('a')
        a.href = res.psdUrl
        a.download = `${target.name || 'layers'}.psd`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
      }

      if (res.layers && res.layers.length > 0) {
        // 图层坐标是原图像素坐标：按原图尺寸等比缩放到画布上，在原图右侧拼合还原
        const sourceWidth =
          res.sourceSize?.[0] || Math.max(...res.layers.map((l) => l.x + l.width)) || target.width
        const scale = target.width / sourceWidth
        const originX = target.x + target.width + 36
        const originY = target.y
        addImages(
          res.layers.map((l) => ({
            id: 'img-' + Math.random().toString(36).slice(2, 10),
            frameId: target.frameId,
            x: originX + l.x * scale,
            y: originY + l.y * scale,
            width: (l.width || sourceWidth) * scale,
            height: (l.height || target.height / scale) * scale,
            rotation: 0,
            url: l.url,
            name: `${target.name}-${l.name || '分层'}`,
            locked: false,
            opacity: 1,
            meta: { layerExtractFrom: target.id },
          }))
        )
      }
    } catch (e: any) {
      notifyError(e, '图片暂时无法分层，请稍后再试。')
    } finally {
      releaseOperation()
      setActiveTaskMsg(null)
    }
  }

  const firstImage = selectedImages[0]
  const isAiBusy = aiState.status === 'running'
  const isOutpaintBusy = isAiBusy && aiState.type === 'outpainting'

  const totalOutW = outpaintingPlan?.outputWidth || 0
  const totalOutH = outpaintingPlan?.outputHeight || 0
  const outpaintError = isOutpainting ? outpaintingPlan?.error || (!outpaintingPlan ? '正在检查扩图参数…' : null) : null

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        left: clampedX,
        top: clampedY,
        transform: 'translateX(-50%)',
        zIndex: 100,
      }}
    >
      <div className="designflow-upscale-toolbar">
        {isSingleImage ? (
          <>
            {/* 1. 下载原图 */}
            <button
              onClick={() => handleDownloadSingle(firstImage)}
              className="designflow-toolbar-button"
              title="下载原图"
              disabled={isAiBusy || isOutpainting}
            >
              <DesignflowToolbarIcon name="download" />
              <span className="designflow-toolbar-label">下载原图</span>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 2. 智能扩图 / 生成 */}
            {isOutpainting ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {/* 最终尺寸指示 */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 4px',
                    color: outpaintError ? '#dc2626' : '#334155',
                    whiteSpace: 'nowrap',
                  }}
                  title={
                    outpaintError || `预计最终出图: ${totalOutW} × ${totalOutH} px`
                  }
                >
                  <span>{Number.isFinite(totalOutW + totalOutH) ? `最终 ${totalOutW}×${totalOutH}` : '尺寸无效'}</span>
                </div>

                <button
                  onClick={(e) => onExecuteOutpainting?.(e.shiftKey ? 'high' : 'fast')}
                  className="designflow-toolbar-button designflow-toolbar-button-ai"
                  data-composing="true"
                  title={outpaintError || '点击开始 FLUX 扩图 (Enter)；按住 Shift 点击或 Shift+Enter 使用 high 模式'}
                  disabled={isAiBusy || Boolean(outpaintError)}
                  style={outpaintError ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                >
                  {isOutpaintBusy ? (
                    <span className="designflow-upscale-spinner" />
                  ) : (
                    <DesignflowToolbarIcon name="outpaint" />
                  )}
                  <span className="designflow-toolbar-label">
                    {isOutpaintBusy ? '生成中...' : '生成'}
                  </span>
                </button>

                <button
                  onClick={onCancelOutpainting}
                  className="designflow-toolbar-button"
                  title="取消扩图 (Esc)"
                  disabled={isAiBusy}
                  style={{ width: 28, height: 28, padding: 0, color: '#94a3b8' }}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                onClick={() => onStartOutpainting(firstImage.id)}
                className="designflow-toolbar-button designflow-toolbar-button-ai"
                title="智能扩图 (FLUX Outpainting)"
                disabled={isAiBusy}
              >
                <DesignflowToolbarIcon name="outpaint" />
                <span className="designflow-toolbar-label">扩图</span>
              </button>
            )}

            <span className="designflow-toolbar-divider" />

            {/* 3. 高清放大 */}
            <button
              onClick={handleUpscale}
              className="designflow-toolbar-button"
              title="高清放大 2x"
              disabled={isAiBusy || isOutpainting}
            >
              {aiState.type === 'upscale' && isAiBusy ? (
                <span className="designflow-upscale-spinner" />
              ) : (
                <DesignflowToolbarIcon name="upscale" />
              )}
              <span className="designflow-toolbar-label">高清放大</span>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 4. 转矢量 SVG */}
            <button
              onClick={handleVectorize}
              className="designflow-toolbar-button"
              title="转为 SVG"
              disabled={isAiBusy || isOutpainting}
            >
              {aiState.type === 'vectorize' && isAiBusy ? (
                <span className="designflow-upscale-spinner" />
              ) : (
                <DesignflowToolbarIcon name="vectorize" />
              )}
              <span className="designflow-toolbar-label">转为 SVG</span>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 5. 智能抠图 */}
            <button
              onClick={handleMatting}
              className="designflow-toolbar-button"
              title="智能抠图 (消除背景)"
              disabled={isAiBusy || isOutpainting}
            >
              {aiState.type === 'matting' && isAiBusy ? (
                <span className="designflow-upscale-spinner" />
              ) : (
                <DesignflowToolbarIcon name="matting" />
              )}
              <span className="designflow-toolbar-label">抠图</span>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 6. 图层分离 PSD */}
            <button
              onClick={handleLayerExtract}
              className="designflow-toolbar-button"
              title="图层分离 (导出 PSD)"
              disabled={isAiBusy || isOutpainting}
            >
              {aiState.type === 'layer-extract' && isAiBusy ? (
                <span className="designflow-upscale-spinner" />
              ) : (
                <DesignflowToolbarIcon name="layers" />
              )}
              <span className="designflow-toolbar-label">图层分离</span>
            </button>

            {onOpenViewAngle && (
              <>
                <span className="designflow-toolbar-divider" />

                {/* 7. 切换视角 */}
                <button
                  onClick={() => onOpenViewAngle(firstImage)}
                  className="designflow-toolbar-button"
                  title="切换视角（生成其他角度，看不到的一面由 AI 推测）"
                  disabled={isOutpainting}
                >
                  <Rotate3d size={17} strokeWidth={1.4} />
                  <span className="designflow-toolbar-label">切换视角</span>
                </button>
              </>
            )}

            {onPublishInspiration && (
              <>
                <span className="designflow-toolbar-divider" />

                {/* 8. 发布到灵感 */}
                <button
                  onClick={() => onPublishInspiration([firstImage])}
                  className="designflow-toolbar-button"
                  title="发布到灵感"
                  disabled={isOutpainting}
                >
                  <Sparkles size={16} strokeWidth={1.6} />
                  <span className="designflow-toolbar-label">发布灵感</span>
                </button>
              </>
            )}
          </>
        ) : (
          /* 多图选中：批量打包下载、发布灵感与对齐操作组 */
          <>
            {/* 选中恰好 2 张图片时显示前后对比按钮 */}
            {selectedImages.length === 2 && onOpenCompareModal && (
              <>
                <button
                  onClick={() => onOpenCompareModal(selectedImages[0], selectedImages[1])}
                  className="designflow-toolbar-button"
                  title="前后对比 (C)"
                >
                  <DesignflowToolbarIcon name="compare" />
                  <span className="designflow-toolbar-label">前后对比</span>
                </button>
                <span className="designflow-toolbar-divider" />
              </>
            )}

            {onPublishInspiration && (
              <>
                <button
                  onClick={() => onPublishInspiration(selectedImages)}
                  className="designflow-toolbar-button"
                  title={`批量发布选中图片到灵感 (${selectedImages.length})`}
                >
                  <Sparkles size={16} strokeWidth={1.6} />
                  <span className="designflow-toolbar-label">
                    {`发布灵感 (${selectedImages.length})`}
                  </span>
                </button>
                <span className="designflow-toolbar-divider" />
              </>
            )}

            <button
              onClick={handleBatchDownload}
              className="designflow-toolbar-button"
              title={
                isZipping
                  ? `正在打包下载 (${zipProgress?.current || 0}/${selectedImages.length})...`
                  : `打包下载选中图片 (${selectedImages.length})`
              }
              disabled={isZipping}
            >
              {isZipping ? (
                <span className="designflow-upscale-spinner" />
              ) : (
                <DesignflowToolbarIcon name="download" />
              )}
              <span
                className="designflow-toolbar-label"
                style={isZipping ? { maxWidth: 130, opacity: 1, marginInlineStart: 6 } : undefined}
              >
                {isZipping
                  ? `打包中 ${zipProgress ? `${zipProgress.current}/${zipProgress.total}` : ''}`
                  : `打包下载 (${selectedImages.length})`}
              </span>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 对齐按钮组 */}
            <button
              onClick={() => alignSelected('left')}
              className="designflow-toolbar-button"
              title="左对齐"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="4" y1="21" x2="4" y2="3" />
                <rect x="8" y="5" width="12" height="4" rx="1" />
                <rect x="8" y="13" width="8" height="4" rx="1" />
              </svg>
            </button>

            <button
              onClick={() => alignSelected('center')}
              className="designflow-toolbar-button"
              title="水平居中"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="21" x2="12" y2="3" />
                <rect x="5" y="5" width="14" height="4" rx="1" />
                <rect x="7" y="13" width="10" height="4" rx="1" />
              </svg>
            </button>

            <button
              onClick={() => alignSelected('right')}
              className="designflow-toolbar-button"
              title="右对齐"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="20" y1="21" x2="20" y2="3" />
                <rect x="4" y="5" width="12" height="4" rx="1" />
                <rect x="8" y="13" width="8" height="4" rx="1" />
              </svg>
            </button>

            <span className="designflow-toolbar-divider" />

            <button
              onClick={() => alignSelected('top')}
              className="designflow-toolbar-button"
              title="顶对齐"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="4" x2="21" y2="4" />
                <rect x="5" y="8" width="4" height="12" rx="1" />
                <rect x="13" y="8" width="4" height="8" rx="1" />
              </svg>
            </button>

            <button
              onClick={() => alignSelected('middle')}
              className="designflow-toolbar-button"
              title="垂直居中"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <rect x="5" y="5" width="4" height="14" rx="1" />
                <rect x="13" y="7" width="4" height="10" rx="1" />
              </svg>
            </button>

            <button
              onClick={() => alignSelected('bottom')}
              className="designflow-toolbar-button"
              title="底对齐"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="20" x2="21" y2="20" />
                <rect x="5" y="4" width="4" height="12" rx="1" />
                <rect x="13" y="8" width="4" height="8" rx="1" />
              </svg>
            </button>

            <span className="designflow-toolbar-divider" />

            {/* 快速整理工具组 (类似 Photoshop / Figma Tidy Up) */}
            <button
              onClick={() => tidyUpSelected('horizontal', tidyGap)}
              className="designflow-toolbar-button"
              title={`水平整齐排列 (间距 ${tidyGap}px)`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="5" width="5" height="14" rx="1.5" />
                <rect x="9.5" y="5" width="5" height="14" rx="1.5" />
                <rect x="16" y="5" width="5" height="14" rx="1.5" />
              </svg>
            </button>

            <button
              onClick={() => tidyUpSelected('vertical', tidyGap)}
              className="designflow-toolbar-button"
              title={`垂直整齐排列 (间距 ${tidyGap}px)`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="5" y="3" width="14" height="5" rx="1.5" />
                <rect x="5" y="9.5" width="14" height="5" rx="1.5" />
                <rect x="5" y="16" width="14" height="5" rx="1.5" />
              </svg>
            </button>

            <button
              onClick={() => tidyUpSelected('grid', tidyGap)}
              className="designflow-toolbar-button"
              title={`网格方阵排列 (间距 ${tidyGap}px)`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
                <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
                <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
                <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
              </svg>
            </button>

            <button
              onClick={() => reflowSequentialImages(activePageId, 'visual')}
              className="designflow-toolbar-button"
              title="一键整理 (按当前顺序，4 列流式网格排版)"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="18" rx="1.5" />
                <rect x="14" y="3" width="7" height="7.5" rx="1.5" />
                <rect x="14" y="13.5" width="7" height="7.5" rx="1.5" />
              </svg>
            </button>

            {/* 间距快捷调节胶囊 */}
            <button
              onClick={() => {
                const nextGap = tidyGap === 16 ? 24 : tidyGap === 24 ? 36 : tidyGap === 36 ? 48 : 16
                setTidyGap(nextGap)
              }}
              className="designflow-toolbar-button"
              title={`点击切换固定间距 (当前 ${tidyGap}px，支持 16/24/36/48px)`}
              style={{
                padding: '0 6px',
                fontSize: 11,
                fontWeight: 600,
                color: '#475569',
                minWidth: 40,
                height: 24,
              }}
            >
              <span>{tidyGap}px</span>
            </button>
          </>
        )}
      </div>

    </div>
  )
}
