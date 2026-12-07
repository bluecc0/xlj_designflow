import { create } from 'zustand'
import type { CanvasDocument, CanvasFrame, CanvasImage, CanvasPage, CanvasPageGroup, CanvasText, CanvasTool } from '../types'
import { useHistoryStore } from './historyStore'
import { getTextBoundingBox } from '../utils/textBounds'
import {
  computePastedItems,
  createClipboardCopyId,
  getPayloadBounds,
  type CanvasClipboardPayload,
} from '../utils/canvasClipboard'
import {
  useViewportStore,
  hasLocalStoredViewport,
  getStoredPageViewport,
  setActivePageForViewport,
} from './viewportStore'

function getActivePageStorageKey(): string {
  const uid =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('user_id') || 'default'
      : 'default'
  return `designflow_canvas_active_page_${uid}`
}

function getStoredActivePageId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(getActivePageStorageKey())
  } catch {
    return null
  }
}

function persistActivePageId(pageId: string) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(getActivePageStorageKey(), pageId)
  } catch {}
}

interface CanvasState {
  // 多页面与分组
  pages: CanvasPage[]
  groups: CanvasPageGroup[]
  activePageId: string

  // 画板与图元
  frames: CanvasFrame[]
  images: CanvasImage[]
  texts: CanvasText[]

  // 选区与工具
  selectedIds: string[]
  selectedType: 'image' | 'frame' | 'text' | 'mixed' | null
  activeTool: CanvasTool

  // 跨画板剪贴板（不随页面切换或文档重载清空）
  clipboard: CanvasClipboardPayload | null
  clipboardPasteCount: number
  clipboardLastTargetKey: string | null

  // 持久化与状态
  revision: number
  isDirty: boolean
  editSequence: number
  lastSavedSequence: number
  lastSaveIntent: 'update' | 'user_delete'
  baseDocument: CanvasDocument | null

  // 页面操作
  createPage: (name?: string, groupId?: string | null) => string
  switchPage: (pageId: string) => void
  renamePage: (pageId: string, name: string) => void
  deletePage: (pageId: string) => void
  archivePage: (pageId: string) => void
  unarchivePage: (pageId: string) => void
  togglePinPage: (pageId: string) => void

  // 分组操作
  createGroup: (name?: string) => string
  renameGroup: (groupId: string, name: string) => void
  deleteGroup: (groupId: string) => void
  toggleGroupCollapse: (groupId: string) => void

  // 画板操作
  addFrame: (frame: Omit<CanvasFrame, 'pageId' | 'name'> & { name?: string }) => CanvasFrame
  updateFrame: (id: string, patch: Partial<CanvasFrame>, moveChildren?: boolean) => void
  deleteFrame: (id: string) => void

  // 图片操作
  /** pageId 默认当前页面；异步结果（如 AI 换装）需写回原图所在页面时显式传入 */
  addImage: (image: Omit<CanvasImage, 'pageId'> & { pageId?: string }) => CanvasImage
  addImages: (images: Omit<CanvasImage, 'pageId'>[]) => CanvasImage[]
  updateImage: (id: string, patch: Partial<CanvasImage>) => void
  updateImages: (patches: { id: string; patch: Partial<CanvasImage> }[]) => void
  deleteImage: (id: string) => void

  // 文本操作
  addText: (text: Partial<CanvasText> & { x: number; y: number }) => CanvasText
  updateText: (id: string, patch: Partial<CanvasText>) => void
  updateTexts: (patches: { id: string; patch: Partial<CanvasText> }[]) => void
  updateSelectionItems: (
    imagePatches: { id: string; patch: Partial<CanvasImage> }[],
    textPatches: { id: string; patch: Partial<CanvasText> }[],
  ) => void
  deleteText: (id: string) => void

  deleteSelected: () => void
  duplicateSelected: () => void
  copySelected: (sourceCanvasKey?: string) => CanvasClipboardPayload | null
  pasteClipboard: (options?: {
    payload?: CanvasClipboardPayload | null
    targetCanvasKey?: string
    targetCenter?: { x: number; y: number } | null
  }) => { count: number; imageCount: number; textCount: number; frameCount: number } | null
  copySelectedToPage: (
    targetPageId: string,
    targetCenter?: { x: number; y: number } | null,
  ) => { count: number; imageCount: number; textCount: number; frameCount: number; targetPageName: string } | null
  bringToFront: (id: string) => void
  bringForward: (id: string) => void
  sendBackward: (id: string) => void
  sendToBack: (id: string) => void
  alignSelected: (type: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void
  distributeSelected: (type: 'horizontal' | 'vertical') => void
  tidyUpSelected: (mode: 'horizontal' | 'vertical' | 'grid', gap?: number) => void
  toggleLockSelected: () => void
  selectAll: () => void

  // 选区与工具
  setSelected: (ids: string[], type: 'image' | 'frame' | 'text' | 'mixed' | null) => void
  toggleSelected: (id: string, type: 'image' | 'frame' | 'text') => void
  clearSelection: () => void
  setActiveTool: (tool: CanvasTool) => void
  recalcFrameAttachment: (type: 'image' | 'text', ids: string[]) => void

  // 自动排版与流式重排
  insertImagesAuto: (items: (string | { url: string; name?: string; [key: string]: any })[], mode?: string, name?: string, select?: boolean) => CanvasImage[]
  reflowSequentialImages: (pageId?: string, order?: 'stored' | 'visual') => void

  // 快照与保存
  recordHistory: (snapshot?: CanvasDocument) => void
  loadDocument: (doc: any, rev?: number, preferredPageId?: string) => void
  restoreHistoryDocument: (doc: any) => void
  mergeConflictDocument: (serverDoc: any, serverRev: number) => void
  restoreRecords: (records: { frames?: CanvasFrame[]; images?: CanvasImage[]; texts?: CanvasText[] }) => number
  replaceImageUrls: (mapping: Record<string, string>) => void
  getDocument: () => CanvasDocument
  markSaved: (rev: number, savedSequence?: number, savedDoc?: CanvasDocument) => void
}

const DEFAULT_PAGE: CanvasPage = {
  id: 'page-1',
  name: '画布 1',
  order: 0,
}

const DEFAULT_FRAME: CanvasFrame = {
  id: 'frame-1',
  pageId: 'page-1',
  name: '画板 1',
  x: 0,
  y: 0,
  width: 1080,
  height: 1080,
}

// 2D 实体深度比较与三方合并
function isEntityEqual<T>(a: T | undefined | null, b: T | undefined | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return JSON.stringify(a) === JSON.stringify(b)
}

function arraysEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function threeWayMergeList<T extends { id: string }>(
  baseList: T[] = [],
  localList: T[] = [],
  serverList: T[] = []
): T[] {
  const baseMap = new Map(baseList.map((x) => [x.id, x]))
  const localMap = new Map(localList.map((x) => [x.id, x]))
  const serverMap = new Map(serverList.map((x) => [x.id, x]))

  const allIds = new Set([
    ...baseMap.keys(),
    ...localMap.keys(),
    ...serverMap.keys(),
  ])

  const mergedEntities = new Map<string, T>()

  for (const id of allIds) {
    const base = baseMap.get(id)
    const local = localMap.get(id)
    const server = serverMap.get(id)

    if (base && local && server) {
      const localChanged = !isEntityEqual(local, base)
      const serverChanged = !isEntityEqual(server, base)

      if (localChanged && !serverChanged) {
        // 本地修改了，服务端未变 -> 保留本地修改
        mergedEntities.set(id, local)
      } else if (!localChanged && serverChanged) {
        // 服务端修改了，本地未变 -> 保留服务端修改
        mergedEntities.set(id, server)
      } else if (localChanged && serverChanged) {
        // 两端均修改：优先保留本地当前编辑版本
        mergedEntities.set(id, local)
      } else {
        // 两端均无修改
        mergedEntities.set(id, server)
      }
    } else if (base && !local && server) {
      // 存在于基线，本地删除了
      const serverChanged = !isEntityEqual(server, base)
      if (serverChanged) {
        // 服务端在删除前有新修改 -> 保留服务端新版防丢
        mergedEntities.set(id, server)
      } else {
        // 服务端未变，本地明确删除 -> 保持删除
      }
    } else if (base && local && !server) {
      // 存在于基线，服务端删除了
      const localChanged = !isEntityEqual(local, base)
      if (localChanged) {
        // 本地在服务端删除后仍进行了主动修改 -> 保留本地修改
        mergedEntities.set(id, local)
      } else {
        // 本地未变，服务端删除了 -> 保持删除
      }
    } else if (!base && local && !server) {
      // 本地新增
      mergedEntities.set(id, local)
    } else if (!base && !local && server) {
      // 服务端新增
      mergedEntities.set(id, server)
    } else if (!base && local && server) {
      // 两端同时新增
      mergedEntities.set(id, local)
    }
  }

  // 顺序三方合并：检查单端是否主动调整了图层/元素顺序
  const baseOrder = baseList.map((x) => x.id)
  const localOrder = localList.map((x) => x.id)
  const serverOrder = serverList.map((x) => x.id)

  const baseCommonWithServer = baseOrder.filter((id) => serverMap.has(id))
  const serverCommonWithBase = serverOrder.filter((id) => baseMap.has(id))
  const serverReordered = !arraysEqual(baseCommonWithServer, serverCommonWithBase)

  const baseCommonWithLocal = baseOrder.filter((id) => localMap.has(id))
  const localCommonWithBase = localOrder.filter((id) => baseMap.has(id))
  const localReordered = !arraysEqual(baseCommonWithLocal, localCommonWithBase)

  let finalOrder: string[] = []

  if (serverReordered && !localReordered) {
    // 仅远端调整了顺序：优先按远端顺序排列
    const serverInMerged = serverOrder.filter((id) => mergedEntities.has(id))
    const localRemaining = localOrder.filter((id) => mergedEntities.has(id) && !serverOrder.includes(id))
    finalOrder = [...serverInMerged, ...localRemaining]
  } else {
    // 本地调整了顺序或双方均调整：优先保留本地视口当前的顺序
    const localInMerged = localOrder.filter((id) => mergedEntities.has(id))
    const serverRemaining = serverOrder.filter((id) => mergedEntities.has(id) && !localOrder.includes(id))
    finalOrder = [...localInMerged, ...serverRemaining]
  }

  // 确保所有存在于 mergedEntities 的 ID 都在 finalOrder 中
  const orderSet = new Set(finalOrder)
  for (const id of mergedEntities.keys()) {
    if (!orderSet.has(id)) {
      finalOrder.push(id)
    }
  }

  return finalOrder.map((id) => mergedEntities.get(id)!).filter(Boolean)
}

// ─── 4列流式网格排版规范与辅助算法（对齐旧版 Tldraw 规格） ───────────────────
export const DESIGNFLOW_GRID_COLUMNS = 4
export const DESIGNFLOW_GRID_ROWS_PER_BLOCK = 20
export const DESIGNFLOW_GRID_CELL_WIDTH = 420
export const DESIGNFLOW_GRID_CELL_HEIGHT = 560
export const DESIGNFLOW_GRID_GAP = 40

/**
 * 网格最后一个空格：生成结果（AI 换装、切换视角）按主画布的排序规则依次往后放，满 4 张换行。
 * 只算新图的位置，不重排已有图片——用户可能手动摆过图，重排会让人找不到图；
 * 这个格子已被拖过来的图或画板占住时，顺延到下一个空格。
 */
export function getNextGridSlot(
  images: CanvasImage[],
  frames: CanvasFrame[],
  pageId: string,
  rawWidth: number,
  rawHeight: number
): { x: number; y: number; width: number; height: number; order: number; anchorX: number; anchorY: number } {
  const context = getSequentialLayoutContext(images, frames, pageId)
  const scale = Math.min(1, DESIGNFLOW_GRID_CELL_WIDTH / Math.max(1, rawWidth), DESIGNFLOW_GRID_CELL_HEIGHT / Math.max(1, rawHeight))
  const width = Math.max(1, Math.round(rawWidth * scale))
  const height = Math.max(1, Math.round(rawHeight * scale))
  const itemsPerBlock = DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_ROWS_PER_BLOCK
  const blockWidth = DESIGNFLOW_GRID_COLUMNS * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
  const occupied = [
    ...images.filter((im) => im.pageId === pageId),
    ...frames.filter((f) => f.pageId === pageId),
  ]
  for (let order = context.nextOrder; ; order++) {
    const index = order - 1
    const block = Math.floor(index / itemsPerBlock)
    const indexInBlock = index % itemsPerBlock
    const col = indexInBlock % DESIGNFLOW_GRID_COLUMNS
    const row = Math.floor(indexInBlock / DESIGNFLOW_GRID_COLUMNS)
    const x = context.anchorX + block * blockWidth + col * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP) +
      Math.round((DESIGNFLOW_GRID_CELL_WIDTH - width) / 2)
    const y = context.anchorY + row * (DESIGNFLOW_GRID_CELL_HEIGHT + DESIGNFLOW_GRID_GAP)
    const taken = occupied.some((o) => x < o.x + o.width && x + width > o.x && y < o.y + o.height && y + height > o.y)
    // 上限只是防御，正常几格之内就能找到空位
    if (!taken || order - context.nextOrder > 400) {
      return { x, y, width, height, order, anchorX: context.anchorX, anchorY: context.anchorY }
    }
  }
}

/**
 * 画布内生成结果（换装、切换视角、快捷编辑、放大、抠图、矢量化）放到网格最后一个空格时要写入的字段：
 * 位置、尺寸，以及排布序号等 meta（之后「整理」时按顺序参与排列）。
 */
export function gridResultPlacement(sourcePageId: string, rawWidth: number, rawHeight: number) {
  const { images, frames, pages, activePageId } = useCanvasStore.getState()
  // 处理期间原页面可能被删除或归档：改放到当前页面，否则结果会写进看不到的页面。
  // 只在同一份画布内回退；换了画布要由调用方先拦下（见 utils/canvasTask 的 sameCanvasSource）
  const pageId = pages.some((p) => p.id === sourcePageId && !p.archived) ? sourcePageId : activePageId
  const slot = getNextGridSlot(images, frames, pageId, rawWidth, rawHeight)
  return {
    pageId,
    frameId: null,
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    layoutMeta: {
      designflowLayoutOrder: slot.order,
      designflowLayoutAnchorX: slot.anchorX,
      designflowLayoutAnchorY: slot.anchorY,
      designflowOriginalWidth: rawWidth,
      designflowOriginalHeight: rawHeight,
    },
  }
}

export function isSequentialLayoutImage(img: CanvasImage, pageId: string): boolean {
  if (img.pageId !== pageId) return false
  if (img.locked) return false
  if (img.frameId) return false // 画板内图层不参与无限画布自由流式重排
  const meta = img.meta || {}
  if (meta.designflowLayoutExcluded || meta.layerExtractFrom) return false
  return true
}

export function getVisualImageOrder(images: CanvasImage[]): CanvasImage[] {
  if (images.length === 0) return []

  // 多于 80 张时，画布按 4 列 × 20 行向右分块；逐块读序，避免反复整理时穿插各块。
  const blockWidth = DESIGNFLOW_GRID_COLUMNS * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
  const leftCenter = Math.min(...images.map((im) => im.x + im.width / 2))
  const blocks = new Map<number, CanvasImage[]>()
  images.forEach((im) => {
    const block = images.length > DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_ROWS_PER_BLOCK
      ? Math.max(0, Math.floor((im.x + im.width / 2 - leftCenter + DESIGNFLOW_GRID_GAP / 2) / blockWidth))
      : 0
    const list = blocks.get(block) || []
    list.push(im)
    blocks.set(block, list)
  })

  return Array.from(blocks).sort(([a], [b]) => a - b).flatMap(([, block]) => {
    const byTop = block.slice().sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id))
    const rows: { top: number; tolerance: number; images: CanvasImage[] }[] = []
    byTop.forEach((im) => {
      // 同一行允许少量上下错位；先分行再按 X 排序，避免轻微拖动打乱整行顺序。
      const tolerance = Math.max(8, Math.min(DESIGNFLOW_GRID_GAP, im.height / 4))
      const row = rows[rows.length - 1]
      if (row && im.y - row.top <= Math.min(row.tolerance, tolerance)) {
        row.images.push(im)
        row.tolerance = Math.min(row.tolerance, tolerance)
      } else {
        rows.push({ top: im.y, tolerance, images: [im] })
      }
    })
    return rows.flatMap((row) => row.images.sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id)))
  })
}

export function getSortedSequentialImages(images: CanvasImage[], pageId: string, order: 'stored' | 'visual' = 'stored'): CanvasImage[] {
  const targetImages = images.filter((img) => isSequentialLayoutImage(img, pageId))
  if (targetImages.length === 0) return []

  const visualOrder = getVisualImageOrder(targetImages)
  if (order === 'visual') return visualOrder

  return targetImages.slice().sort((a, b) => {
    const aOrder = Number(a.meta?.designflowLayoutOrder)
    const bOrder = Number(b.meta?.designflowLayoutOrder)
    const aValid = Number.isFinite(aOrder) && aOrder > 0
    const bValid = Number.isFinite(bOrder) && bOrder > 0
    if (aValid && bValid && aOrder !== bOrder) return aOrder - bOrder
    if (aValid !== bValid) return aValid ? -1 : 1
    return visualOrder.indexOf(a) - visualOrder.indexOf(b)
  })
}

export function getSequentialLayoutContext(
  images: CanvasImage[],
  frames: CanvasFrame[],
  pageId: string,
  order: 'stored' | 'visual' = 'stored'
): { anchorX: number; anchorY: number; nextOrder: number } {
  const ordered = getSortedSequentialImages(images, pageId, order)

  if (ordered.length > 0) {
    const first = ordered[0]
    const firstMeta = first.meta || {}
    let anchorX = Number(firstMeta.designflowLayoutAnchorX)
    let anchorY = Number(firstMeta.designflowLayoutAnchorY)
    if (!Number.isFinite(anchorX) || !Number.isFinite(anchorY)) {
      const naturalW = Math.min(first.width, DESIGNFLOW_GRID_CELL_WIDTH)
      anchorX = Math.round(first.x - (DESIGNFLOW_GRID_CELL_WIDTH - naturalW) / 2)
      anchorY = Math.round(first.y)
    }
    const maxOrder = ordered.reduce((max, im) => {
      const ord = Number(im.meta?.designflowLayoutOrder)
      return Number.isFinite(ord) && ord > max ? ord : max
    }, 0)
    return {
      anchorX,
      anchorY,
      nextOrder: maxOrder + 1,
    }
  }

  // 若无已有流式图片，优先检查画板
  const pageFrames = frames.filter((f) => f.pageId === pageId)
  if (pageFrames.length > 0) {
    const minFrameY = Math.min(...pageFrames.map((f) => f.y))
    const maxFrameRight = Math.max(...pageFrames.map((f) => f.x + f.width))
    return {
      anchorX: maxFrameRight + 80,
      anchorY: minFrameY,
      nextOrder: 1,
    }
  }

  // 既无图片也无画板，取当前视口中心
  let anchorX = 0
  let anchorY = 0
  if (typeof window !== 'undefined') {
    const vp = useViewportStore.getState()
    const vpW = window.innerWidth || 1200
    const vpH = window.innerHeight || 800
    const centerX = (vpW / 2 - vp.panX) / vp.zoom
    const centerY = (vpH / 2 - vp.panY) / vp.zoom
    const totalGridW =
      DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_CELL_WIDTH +
      (DESIGNFLOW_GRID_COLUMNS - 1) * DESIGNFLOW_GRID_GAP
    anchorX = Math.round(centerX - totalGridW / 2)
    anchorY = Math.round(centerY - DESIGNFLOW_GRID_CELL_HEIGHT / 2)
  }

  return {
    anchorX,
    anchorY,
    nextOrder: 1,
  }
}

// 异步探测加载图片尺寸的防抖重排计时器
let autoReflowTimer: number | null = null

// 记录历史操作快照
function recordHistory(get: () => CanvasState) {
  const doc = get().getDocument()
  useHistoryStore.getState().record(doc)
}

function withMutation<T extends Partial<CanvasState>>(
  s: CanvasState,
  patch: T,
  intent: 'update' | 'user_delete' = 'update'
): T & { isDirty: boolean; editSequence: number; lastSaveIntent: 'update' | 'user_delete' } {
  return {
    ...patch,
    isDirty: true,
    editSequence: (s.editSequence || 0) + 1,
    lastSaveIntent: intent === 'user_delete' ? 'user_delete' : (patch.lastSaveIntent || s.lastSaveIntent || 'update'),
  }
}

function buildClipboardPayloadFromSelection(
  state: Pick<CanvasState, 'selectedIds' | 'selectedType' | 'frames' | 'images' | 'texts' | 'activePageId'>,
  sourceCanvasKey: string,
): CanvasClipboardPayload | null {
  const { selectedIds, selectedType, frames, images, texts, activePageId } = state
  if (selectedIds.length === 0 || !selectedType) return null
  const idSet = new Set(selectedIds)
  const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))

  let copiedFrames: CanvasFrame[] = []
  let copiedImages: CanvasImage[] = []
  let copiedTexts: CanvasText[] = []

  if (selectedType === 'frame') {
    copiedFrames = frames.filter((f) => idSet.has(f.id) && f.pageId === activePageId).map(clone)
    const frameIdSet = new Set(copiedFrames.map((f) => f.id))
    copiedImages = images.filter((im) => im.frameId && frameIdSet.has(im.frameId)).map(clone)
    copiedTexts = texts.filter((t) => t.frameId && frameIdSet.has(t.frameId)).map(clone)
  } else if (selectedType === 'mixed') {
    copiedImages = images.filter((im) => idSet.has(im.id) && im.pageId === activePageId).map(clone)
    copiedTexts = texts.filter((t) => idSet.has(t.id) && t.pageId === activePageId).map(clone)
  } else if (selectedType === 'image') {
    copiedImages = images.filter((im) => idSet.has(im.id) && im.pageId === activePageId).map(clone)
  } else if (selectedType === 'text') {
    copiedTexts = texts.filter((t) => idSet.has(t.id) && t.pageId === activePageId).map(clone)
  }

  if (copiedFrames.length === 0 && copiedImages.length === 0 && copiedTexts.length === 0) {
    return null
  }

  return {
    kind: 'designflow-canvas-clipboard',
    version: 1,
    copyId: createClipboardCopyId(),
    sourcePageId: activePageId,
    sourceCanvasKey,
    frames: copiedFrames,
    images: copiedImages,
    texts: copiedTexts,
  }
}

export const useCanvasStore = create<CanvasState>((set, get) => ({
  pages: [DEFAULT_PAGE],
  groups: [],
  activePageId: 'page-1',
  frames: [DEFAULT_FRAME],
  images: [],
  texts: [],
  selectedIds: [],
  selectedType: null,
  activeTool: 'select',
  clipboard: null,
  clipboardPasteCount: 0,
  clipboardLastTargetKey: null,
  revision: 0,
  isDirty: false,
  editSequence: 0,
  lastSavedSequence: 0,
  lastSaveIntent: 'update',

    baseDocument: null,

  // ─── 页面管理 ─────────────────────────────────────────────
  createPage: (name, groupId = null) => {
    recordHistory(get)
    const { pages } = get()
    const newPageId = 'page-' + Math.random().toString(36).slice(2, 9)
    const newPageName = name || `画布 ${pages.length + 1}`
    const newPage: CanvasPage = {
      id: newPageId,
      name: newPageName,
      order: pages.length,
      archived: false,
      groupId: groupId || null,
    }
    useViewportStore.getState().switchPageViewport(newPageId)
    persistActivePageId(newPageId)
    set((s) => withMutation(s, {
      pages: [...s.pages, newPage],
      activePageId: newPageId,
      selectedIds: [],
      selectedType: null,
    }))
    if (typeof window !== 'undefined') {
      try {
        useViewportStore.getState().setPan(120, 80)
        useViewportStore.getState().setZoom(0.8)
      } catch (e) {}
    }
    return newPageId
  },

  switchPage: (pageId) => {
    if (pageId === get().activePageId || !get().pages.some((p) => p.id === pageId && !p.archived)) return
    useViewportStore.getState().switchPageViewport(pageId)
    persistActivePageId(pageId)
    set((s) => withMutation(s, {
      activePageId: pageId,
      selectedIds: [],
      selectedType: null,
    }))
  },

  renamePage: (pageId, name) => {
    recordHistory(get)
    set((s) => withMutation(s, {
      pages: s.pages.map((p) => (p.id === pageId ? { ...p, name: name.trim() || p.name } : p)),
    }))
  },

  togglePinPage: (pageId) => {
    const target = get().pages.find((p) => p.id === pageId)
    if (!target) return
    recordHistory(get)
    const nextPinned = !target.pinned
    set((s) => withMutation(s, {
      pages: s.pages.map((p) =>
        p.id === pageId
          ? { ...p, pinned: nextPinned, pinnedAt: nextPinned ? Date.now() : undefined }
          : p
      ),
    }))
  },

  archivePage: (pageId) => {
    const { pages, activePageId } = get()
    const target = pages.find((p) => p.id === pageId)
    if (!target || target.archived) return

    const unarchived = pages.filter((p) => !p.archived)
    if (unarchived.length <= 1) return // 至少保留一个未归档画布

    recordHistory(get)
    const nextPages = pages.map((p) =>
      p.id === pageId ? { ...p, archived: true, archivedAt: Date.now() } : p
    )
    let nextActiveId = activePageId
    if (activePageId === pageId) {
      const remainingUnarchived = nextPages.filter((p) => !p.archived && p.id !== pageId)
      nextActiveId = remainingUnarchived[0]?.id || activePageId
    }

    if (nextActiveId !== activePageId) {
      useViewportStore.getState().switchPageViewport(nextActiveId)
      persistActivePageId(nextActiveId)
    }
    set((s) => withMutation(s, {
      pages: nextPages,
      activePageId: nextActiveId,
      selectedIds: activePageId === pageId ? [] : s.selectedIds,
      selectedType: activePageId === pageId ? null : s.selectedType,
    }))
  },

  unarchivePage: (pageId) => {
    const { pages, groups } = get()
    const target = pages.find((p) => p.id === pageId)
    if (!target || !target.archived) return

    recordHistory(get)
    const validGroupIds = new Set((groups || []).map((g) => g.id))
    const nextPages = pages.map((p) => {
      if (p.id !== pageId) return p
      return {
        ...p,
        archived: false,
        archivedAt: undefined,
        groupId: p.groupId && validGroupIds.has(p.groupId) ? p.groupId : null,
      }
    })

    useViewportStore.getState().switchPageViewport(pageId)
    persistActivePageId(pageId)
    set((s) => withMutation(s, {
      pages: nextPages,
      activePageId: pageId,
      selectedIds: [],
      selectedType: null,
    }))
  },

  deletePage: (pageId) => {
    const { pages, activePageId } = get()
    const target = pages.find((p) => p.id === pageId)
    if (!target) return

    const unarchivedPages = pages.filter((p) => !p.archived)
    if (!target.archived && unarchivedPages.length <= 1) return // 至少保留一个未归档页面

    recordHistory(get)
    const remainingPages = pages.filter((p) => p.id !== pageId)
    const nextActive = activePageId === pageId
      ? (remainingPages.find((p) => !p.archived)?.id || remainingPages[0]?.id || 'page-1')
      : activePageId

    if (nextActive !== activePageId) {
      useViewportStore.getState().switchPageViewport(nextActive)
      persistActivePageId(nextActive)
    }
    set((s) => withMutation(s, {
      pages: remainingPages,
      activePageId: nextActive,
      frames: s.frames.filter((f) => f.pageId !== pageId),
      images: s.images.filter((im) => im.pageId !== pageId),
      texts: s.texts.filter((t) => t.pageId !== pageId),
      selectedIds: [],
      selectedType: null,
    }, 'user_delete'))
  },

  // ─── 分组管理 ─────────────────────────────────────────────
  createGroup: (name) => {
    recordHistory(get)
    const { groups = [] } = get()
    const newGroupId = 'group-' + Math.random().toString(36).slice(2, 9)
    const newGroupName = name?.trim() || `分组 ${groups.length + 1}`
    const newGroup: CanvasPageGroup = {
      id: newGroupId,
      name: newGroupName,
      order: groups.length,
      collapsed: false,
    }
    set((s) => withMutation(s, {
      groups: [...(s.groups || []), newGroup],
    }))
    return newGroupId
  },

  renameGroup: (groupId, name) => {
    const trimmed = name.trim()
    if (!trimmed) return
    recordHistory(get)
    set((s) => withMutation(s, {
      groups: (s.groups || []).map((g) => (g.id === groupId ? { ...g, name: trimmed } : g)),
    }))
  },

  deleteGroup: (groupId) => {
    recordHistory(get)
    set((s) => withMutation(s, {
      groups: (s.groups || []).filter((g) => g.id !== groupId),
      pages: s.pages.map((p) => (p.groupId === groupId ? { ...p, groupId: null } : p)),
    }))
  },

  toggleGroupCollapse: (groupId) => {
    set((s) => withMutation(s, {
      groups: (s.groups || []).map((g) =>
        g.id === groupId ? { ...g, collapsed: !g.collapsed } : g
      ),
    }))
  },

  // ─── 画板管理 ─────────────────────────────────────────────
  addFrame: (frameData) => {
    recordHistory(get)
    const { activePageId, frames } = get()
    let name = frameData.name
    if (!name || name === '画板') {
      const pageFrames = frames.filter((f) => f.pageId === activePageId)
      let maxNum = 0
      for (const f of pageFrames) {
        const m = (f.name || '').match(/^画板\s*(\d+)$/)
        if (m) {
          const n = parseInt(m[1], 10)
          if (n > maxNum) maxNum = n
        }
      }
      name = `画板 ${maxNum ? maxNum + 1 : pageFrames.length + 1}`
    }
    const newFrame: CanvasFrame = {
      ...frameData,
      name,
      pageId: activePageId,
    }
    set((s) => withMutation(s, {
      frames: [...s.frames, newFrame],
      selectedIds: [newFrame.id],
      selectedType: 'frame',
    }))
    return newFrame
  },

  updateFrame: (id, patch, moveChildren = false) => {
    const { frames, images, texts } = get()
    const oldFrame = frames.find((f) => f.id === id)
    if (!oldFrame) return

    let nextImages = images
    let nextTexts = texts
    if (moveChildren && (patch.x !== undefined || patch.y !== undefined)) {
      const dx = (patch.x ?? oldFrame.x) - oldFrame.x
      const dy = (patch.y ?? oldFrame.y) - oldFrame.y
      if (dx !== 0 || dy !== 0) {
        nextImages = images.map((im) =>
          im.frameId === id
            ? { ...im, x: im.x + dx, y: im.y + dy }
            : im
        )
        nextTexts = texts.map((t) =>
          t.frameId === id
            ? { ...t, x: t.x + dx, y: t.y + dy }
            : t
        )
      }
    }

    set((s) => withMutation(s, {
      frames: s.frames.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      images: nextImages,
      texts: nextTexts,
    }))
  },

  deleteFrame: (id) => {
    recordHistory(get)
    set((s) => withMutation(s, {
      frames: s.frames.filter((f) => f.id !== id),
      // 画板删除后，原画板内部图片与文本解绑成为画布自由排版图元，不强制丢失
      images: s.images.map((im) => (im.frameId === id ? { ...im, frameId: null } : im)),
      texts: s.texts.map((t) => (t.frameId === id ? { ...t, frameId: null } : t)),
      selectedIds: s.selectedIds.filter((selId) => selId !== id),
      selectedType: s.selectedIds.includes(id) ? null : s.selectedType,
    }, 'user_delete'))
  },

  // ─── 图片管理 ─────────────────────────────────────────────
  addImage: (imageData) => {
    recordHistory(get)
    const { activePageId, frames } = get()
    const pageId = imageData.pageId ?? activePageId
    let frameId = imageData.frameId ?? null
    if (frameId === null) {
      const pageFrames = frames.filter((f) => f.pageId === pageId)
      const cx = imageData.x + imageData.width / 2
      const cy = imageData.y + imageData.height / 2
      for (let i = pageFrames.length - 1; i >= 0; i--) {
        const f = pageFrames[i]
        if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) {
          frameId = f.id
          break
        }
      }
    }
    const newImg: CanvasImage = {
      ...imageData,
      frameId,
      pageId,
    }
    // 写入其他页面时不改动当前页面的选中状态
    set((s) => withMutation(s, pageId === activePageId
      ? { images: [...s.images, newImg], selectedIds: [newImg.id], selectedType: 'image' }
      : { images: [...s.images, newImg] }))
    return newImg
  },

  addImages: (imagesData) => {
    if (imagesData.length === 0) return []
    recordHistory(get)
    const { activePageId, frames } = get()
    const pageFrames = frames.filter((f) => f.pageId === activePageId)

    const newImgs: CanvasImage[] = imagesData.map((img) => {
      let frameId = img.frameId ?? null
      if (frameId === null) {
        const cx = img.x + img.width / 2
        const cy = img.y + img.height / 2
        for (let i = pageFrames.length - 1; i >= 0; i--) {
          const f = pageFrames[i]
          if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) {
            frameId = f.id
            break
          }
        }
      }
      return {
        ...img,
        frameId,
        pageId: activePageId,
      }
    })

    set((s) => withMutation(s, {
      images: [...s.images, ...newImgs],
      selectedIds: newImgs.map((im) => im.id),
      selectedType: 'image',
    }))
    return newImgs
  },

  updateImage: (id, patch) => {
    set((s) => withMutation(s, {
      images: s.images.map((im) => (im.id === id ? { ...im, ...patch } : im)),
    }))
  },

  updateImages: (patches) => {
    const patchMap = new Map(patches.map((p) => [p.id, p.patch]))
    set((s) => withMutation(s, {
      images: s.images.map((im) => {
        const patch = patchMap.get(im.id)
        return patch ? { ...im, ...patch } : im
      }),
    }))
  },

  deleteImage: (id) => {
    recordHistory(get)
    set((s) => {
      const nextImages = s.images.filter((im) => im.id !== id)
      const nextSelectedIds = s.selectedIds.filter((selId) => selId !== id)
      const hasImg = nextSelectedIds.some((selId) => nextImages.some((im) => im.id === selId))
      const hasTxt = nextSelectedIds.some((selId) => s.texts.some((t) => t.id === selId))
      const nextType = nextSelectedIds.length === 0
        ? null
        : hasImg && hasTxt
          ? 'mixed'
          : hasImg
            ? 'image'
            : hasTxt
              ? 'text'
              : s.selectedType
      return withMutation(s, {
        images: nextImages,
        selectedIds: nextSelectedIds,
        selectedType: nextType,
      }, 'user_delete')
    })
  },

  // ─── 文本操作 ─────────────────────────────────────────────
  addText: (text) => {
    recordHistory(get)
    const { activePageId, frames } = get()
    const width = text.width || 200
    const height = text.height || 40
    let frameId = text.frameId ?? null
    if (frameId === null) {
      const pageFrames = frames.filter((f) => f.pageId === activePageId)
      const cx = text.x + width / 2
      const cy = text.y + height / 2
      for (let i = pageFrames.length - 1; i >= 0; i--) {
        const f = pageFrames[i]
        if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) {
          frameId = f.id
          break
        }
      }
    }
    const newText: CanvasText = {
      id: text.id || 'txt-' + Math.random().toString(36).slice(2, 10),
      pageId: activePageId,
      frameId,
      x: text.x,
      y: text.y,
      width,
      height,
      text: text.text || '双击编辑文本',
      fontSize: text.fontSize || 24,
      color: text.color || '#0f172a',
      fontWeight: text.fontWeight || 'normal',
      textAlign: text.textAlign || 'left',
      locked: false,
    }
    set((s) => withMutation(s, {
      texts: [...s.texts, newText],
      selectedIds: [newText.id],
      selectedType: 'text',
    }))
    return newText
  },

  updateText: (id, patch) => {
    set((s) => withMutation(s, {
      texts: s.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  },

  updateTexts: (patches) => {
    const patchMap = new Map(patches.map((p) => [p.id, p.patch]))
    set((s) => withMutation(s, {
      texts: s.texts.map((t) => {
        const p = patchMap.get(t.id)
        return p ? { ...t, ...p } : t
      }),
    }))
  },

  updateSelectionItems: (imagePatches, textPatches) => {
    const imageMap = new Map(imagePatches.map((p) => [p.id, p.patch]))
    const textMap = new Map(textPatches.map((p) => [p.id, p.patch]))
    set((s) => withMutation(s, {
      images: imageMap.size > 0
        ? s.images.map((im) => {
            const p = imageMap.get(im.id)
            return p ? { ...im, ...p } : im
          })
        : s.images,
      texts: textMap.size > 0
        ? s.texts.map((t) => {
            const p = textMap.get(t.id)
            return p ? { ...t, ...p } : t
          })
        : s.texts,
    }))
  },

  deleteText: (id) => {
    recordHistory(get)
    set((s) => {
      const nextTexts = s.texts.filter((t) => t.id !== id)
      const nextSelectedIds = s.selectedIds.filter((selId) => selId !== id)
      const hasImg = nextSelectedIds.some((selId) => s.images.some((im) => im.id === selId))
      const hasTxt = nextSelectedIds.some((selId) => nextTexts.some((t) => t.id === selId))
      const nextType = nextSelectedIds.length === 0
        ? null
        : hasImg && hasTxt
          ? 'mixed'
          : hasImg
            ? 'image'
            : hasTxt
              ? 'text'
              : s.selectedType
      return withMutation(s, {
        texts: nextTexts,
        selectedIds: nextSelectedIds,
        selectedType: nextType,
      }, 'user_delete')
    })
  },

  deleteSelected: () => {
    const { selectedIds, selectedType } = get()
    if (selectedIds.length === 0) return
    recordHistory(get)

    if (selectedType === 'frame') {
      const frameId = selectedIds[0]
      get().deleteFrame(frameId)
    } else if (selectedType === 'mixed') {
      const idSet = new Set(selectedIds)
      set((s) => withMutation(s, {
        images: s.images.filter((im) => !idSet.has(im.id)),
        texts: s.texts.filter((t) => !idSet.has(t.id)),
        selectedIds: [],
        selectedType: null,
      }, 'user_delete'))
    } else if (selectedType === 'text') {
      const idSet = new Set(selectedIds)
      set((s) => withMutation(s, {
        texts: s.texts.filter((t) => !idSet.has(t.id)),
        selectedIds: [],
        selectedType: null,
      }, 'user_delete'))
    } else {
      const idSet = new Set(selectedIds)
      set((s) => withMutation(s, {
        images: s.images.filter((im) => !idSet.has(im.id)),
        selectedIds: [],
        selectedType: null,
      }, 'user_delete'))
    }
  },

  duplicateSelected: () => {
    const { selectedIds, selectedType, frames, images, texts, activePageId } = get()
    if (selectedIds.length === 0) return
    recordHistory(get)

    if (selectedType === 'frame') {
      const frameId = selectedIds[0]
      const targetFrame = frames.find((f) => f.id === frameId)
      if (!targetFrame) return
      const newFrameId = 'frame-' + Math.random().toString(36).slice(2, 10)
      const offset = 40
      const newFrame: CanvasFrame = {
        ...targetFrame,
        id: newFrameId,
        name: `${targetFrame.name} 副本`,
        x: targetFrame.x + offset,
        y: targetFrame.y + offset,
      }
      // 复制该画板内的所有图片与文本
      const frameImages = images.filter((im) => im.frameId === frameId)
      const frameTexts = texts.filter((t) => t.frameId === frameId)
      const newImages = frameImages.map((im) => ({
        ...im,
        id: 'img-' + Math.random().toString(36).slice(2, 10),
        frameId: newFrameId,
        x: im.x + offset,
        y: im.y + offset,
      }))
      const newTexts = frameTexts.map((t) => ({
        ...t,
        id: 'txt-' + Math.random().toString(36).slice(2, 10),
        frameId: newFrameId,
        x: t.x + offset,
        y: t.y + offset,
      }))

      set((s) => withMutation(s, {
        frames: [...s.frames, newFrame],
        images: [...s.images, ...newImages],
        texts: [...s.texts, ...newTexts],
        selectedIds: [newFrameId],
        selectedType: 'frame',
      }))
      return
    }

    if (selectedType === 'mixed') {
      const idSet = new Set(selectedIds)
      const dupImages: CanvasImage[] = images
        .filter((im) => idSet.has(im.id))
        .map((im) => ({
          ...im,
          id: 'img-' + Math.random().toString(36).slice(2, 10),
          x: im.x + 30,
          y: im.y + 30,
          pageId: activePageId,
        }))
      const dupTexts: CanvasText[] = texts
        .filter((t) => idSet.has(t.id))
        .map((t) => ({
          ...t,
          id: 'txt-' + Math.random().toString(36).slice(2, 10),
          x: t.x + 30,
          y: t.y + 30,
          pageId: activePageId,
        }))
      set((s) => withMutation(s, {
        images: [...s.images, ...dupImages],
        texts: [...s.texts, ...dupTexts],
        selectedIds: [...dupImages.map((d) => d.id), ...dupTexts.map((d) => d.id)],
        selectedType: dupImages.length > 0 && dupTexts.length > 0
          ? 'mixed'
          : dupImages.length > 0
            ? 'image'
            : dupTexts.length > 0
              ? 'text'
              : null,
      }))
      return
    }

    if (selectedType === 'text') {
      const idSet = new Set(selectedIds)
      const targets = texts.filter((t) => idSet.has(t.id))
      const duplicates: CanvasText[] = targets.map((t) => ({
        ...t,
        id: 'txt-' + Math.random().toString(36).slice(2, 10),
        x: t.x + 20,
        y: t.y + 20,
        pageId: activePageId,
      }))
      set((s) => withMutation(s, {
        texts: [...s.texts, ...duplicates],
        selectedIds: duplicates.map((d) => d.id),
        selectedType: 'text',
      }))
      return
    }

    if (selectedType !== 'image') return

    const idSet = new Set(selectedIds)
    const targets = images.filter((im) => idSet.has(im.id))
    const duplicates: CanvasImage[] = targets.map((im) => ({
      ...im,
      id: 'img-' + Math.random().toString(36).slice(2, 10),
      x: im.x + 30,
      y: im.y + 30,
      pageId: activePageId,
    }))

    set((s) => withMutation(s, {
      images: [...s.images, ...duplicates],
      selectedIds: duplicates.map((d) => d.id),
      selectedType: 'image',
    }))
  },

  copySelected: (sourceCanvasKey = 'personal') => {
    const payload = buildClipboardPayloadFromSelection(get(), sourceCanvasKey)
    if (!payload) return null

    set({
      clipboard: payload,
      clipboardPasteCount: 0,
      clipboardLastTargetKey: null,
    })

    return payload
  },

  pasteClipboard: (options = {}) => {
    const state = get()
    const payload = options.payload ?? state.clipboard
    if (!payload) return null

    const targetCanvasKey = options.targetCanvasKey ?? 'personal'
    const targetPageId = state.activePageId
    const targetKey = `${targetCanvasKey}:${targetPageId}`
    const isSameCopy =
      !options.payload ||
      (Boolean(state.clipboard?.copyId) && options.payload.copyId === state.clipboard?.copyId)
    const nextPasteCount =
      isSameCopy && state.clipboardLastTargetKey === targetKey
        ? state.clipboardPasteCount + 1
        : 1

    const pasted = computePastedItems(payload, {
      targetPageId,
      targetCanvasKey,
      pasteCount: nextPasteCount,
      targetCenter: options.targetCenter ?? null,
    })

    if (pasted.frames.length === 0 && pasted.images.length === 0 && pasted.texts.length === 0) {
      return null
    }

    recordHistory(get)
    set((s) => withMutation(s, {
      frames: pasted.frames.length > 0 ? [...s.frames, ...pasted.frames] : s.frames,
      images: pasted.images.length > 0 ? [...s.images, ...pasted.images] : s.images,
      texts: pasted.texts.length > 0 ? [...s.texts, ...pasted.texts] : s.texts,
      selectedIds: pasted.selectedIds,
      selectedType: pasted.selectedType,
      clipboard: payload,
      clipboardPasteCount: nextPasteCount,
      clipboardLastTargetKey: targetKey,
    }))

    return {
      count: pasted.frames.length + pasted.images.length + pasted.texts.length,
      imageCount: pasted.images.length,
      textCount: pasted.texts.length,
      frameCount: pasted.frames.length,
    }
  },

  copySelectedToPage: (targetPageId, targetCenter = null) => {
    const state = get()
    if (!targetPageId || targetPageId === state.activePageId) return null
    const targetPage = state.pages.find((p) => p.id === targetPageId && !p.archived)
    if (!targetPage) return null

    const payload = buildClipboardPayloadFromSelection(state, 'personal')
    if (!payload) return null

    let resolvedCenter = targetCenter
    if (!resolvedCenter) {
      const storedVp = getStoredPageViewport(targetPageId)
      if (storedVp && storedVp.zoom > 0 && typeof window !== 'undefined') {
        resolvedCenter = {
          x: (window.innerWidth / 2 - storedVp.panX) / storedVp.zoom,
          y: (window.innerHeight / 2 - storedVp.panY) / storedVp.zoom,
        }
      } else {
        const existingBoxes = [
          ...state.frames.filter((f) => f.pageId === targetPageId).map((f) => ({ x: f.x, y: f.y, w: f.width, h: f.height })),
          ...state.images.filter((im) => im.pageId === targetPageId).map((im) => ({ x: im.x, y: im.y, w: im.width, h: im.height })),
          ...state.texts.filter((t) => t.pageId === targetPageId).map((t) => ({ x: t.x, y: t.y, w: t.width || 120, h: t.height || 36 })),
        ]
        const payloadBounds = getPayloadBounds(payload)
        if (existingBoxes.length > 0 && payloadBounds) {
          const maxX = Math.max(...existingBoxes.map((b) => b.x + b.w))
          const minY = Math.min(...existingBoxes.map((b) => b.y))
          const maxY = Math.max(...existingBoxes.map((b) => b.y + b.h))
          const groupW = payloadBounds.maxX - payloadBounds.minX
          resolvedCenter = {
            x: maxX + 48 + groupW / 2,
            y: (minY + maxY) / 2,
          }
        }
      }
    }

    const pasted = computePastedItems(payload, {
      targetPageId,
      targetCanvasKey: 'personal',
      pasteCount: 1,
      targetCenter: resolvedCenter,
    })

    if (pasted.frames.length === 0 && pasted.images.length === 0 && pasted.texts.length === 0) {
      return null
    }

    recordHistory(get)
    set((s) => withMutation(s, {
      frames: pasted.frames.length > 0 ? [...s.frames, ...pasted.frames] : s.frames,
      images: pasted.images.length > 0 ? [...s.images, ...pasted.images] : s.images,
      texts: pasted.texts.length > 0 ? [...s.texts, ...pasted.texts] : s.texts,
    }))

    return {
      count: pasted.frames.length + pasted.images.length + pasted.texts.length,
      imageCount: pasted.images.length,
      textCount: pasted.texts.length,
      frameCount: pasted.frames.length,
      targetPageName: targetPage.name,
    }
  },

  bringToFront: (id) => {
    recordHistory(get)
    set((s) => {
      const isImg = s.images.some((im) => im.id === id)
      if (isImg) {
        const idx = s.images.findIndex((im) => im.id === id)
        if (idx === -1 || idx === s.images.length - 1) return s
        const target = s.images[idx]
        return withMutation(s, {
          images: s.images.filter((im) => im.id !== id).concat(target),
        })
      }
      const isTxt = s.texts.some((t) => t.id === id)
      if (isTxt) {
        const idx = s.texts.findIndex((t) => t.id === id)
        if (idx === -1 || idx === s.texts.length - 1) return s
        const target = s.texts[idx]
        return withMutation(s, {
          texts: s.texts.filter((t) => t.id !== id).concat(target),
        })
      }
      return s
    })
  },

  bringForward: (id) => {
    recordHistory(get)
    set((s) => {
      const isImg = s.images.some((im) => im.id === id)
      if (isImg) {
        const idx = s.images.findIndex((im) => im.id === id)
        if (idx === -1 || idx === s.images.length - 1) return s
        const nextImages = [...s.images]
        const temp = nextImages[idx]
        nextImages[idx] = nextImages[idx + 1]
        nextImages[idx + 1] = temp
        return withMutation(s, { images: nextImages })
      }
      const isTxt = s.texts.some((t) => t.id === id)
      if (isTxt) {
        const idx = s.texts.findIndex((t) => t.id === id)
        if (idx === -1 || idx === s.texts.length - 1) return s
        const nextTexts = [...s.texts]
        const temp = nextTexts[idx]
        nextTexts[idx] = nextTexts[idx + 1]
        nextTexts[idx + 1] = temp
        return withMutation(s, { texts: nextTexts })
      }
      return s
    })
  },

  sendBackward: (id) => {
    recordHistory(get)
    set((s) => {
      const isImg = s.images.some((im) => im.id === id)
      if (isImg) {
        const idx = s.images.findIndex((im) => im.id === id)
        if (idx <= 0) return s
        const nextImages = [...s.images]
        const temp = nextImages[idx]
        nextImages[idx] = nextImages[idx - 1]
        nextImages[idx - 1] = temp
        return withMutation(s, { images: nextImages })
      }
      const isTxt = s.texts.some((t) => t.id === id)
      if (isTxt) {
        const idx = s.texts.findIndex((t) => t.id === id)
        if (idx <= 0) return s
        const nextTexts = [...s.texts]
        const temp = nextTexts[idx]
        nextTexts[idx] = nextTexts[idx - 1]
        nextTexts[idx - 1] = temp
        return withMutation(s, { texts: nextTexts })
      }
      return s
    })
  },

  sendToBack: (id) => {
    recordHistory(get)
    set((s) => {
      const isImg = s.images.some((im) => im.id === id)
      if (isImg) {
        const idx = s.images.findIndex((im) => im.id === id)
        if (idx === -1 || idx === 0) return s
        const target = s.images[idx]
        return withMutation(s, {
          images: [target].concat(s.images.filter((im) => im.id !== id)),
        })
      }
      const isTxt = s.texts.some((t) => t.id === id)
      if (isTxt) {
        const idx = s.texts.findIndex((t) => t.id === id)
        if (idx === -1 || idx === 0) return s
        const target = s.texts[idx]
        return withMutation(s, {
          texts: [target].concat(s.texts.filter((t) => t.id !== id)),
        })
      }
      return s
    })
  },

  alignSelected: (type) => {
    const { selectedIds, images, texts } = get()
    if (selectedIds.length <= 1) return

    const idSet = new Set(selectedIds)
    const targets: Array<{ kind: 'image' | 'text'; id: string; x: number; y: number; width: number; height: number }> = [
      ...images
        .filter((im) => idSet.has(im.id) && !im.locked)
        .map((im) => ({ kind: 'image' as const, id: im.id, x: im.x, y: im.y, width: im.width, height: im.height })),
      ...(texts || [])
        .filter((t) => idSet.has(t.id) && !t.locked)
        .map((t) => {
          const b = getTextBoundingBox(t)
          return { kind: 'text' as const, id: t.id, x: b.x, y: b.y, width: b.width, height: b.height }
        }),
    ]
    if (targets.length < 2) return
    recordHistory(get)

    const minX = Math.min(...targets.map((t) => t.x))
    const maxX = Math.max(...targets.map((t) => t.x + t.width))
    const minY = Math.min(...targets.map((t) => t.y))
    const maxY = Math.max(...targets.map((t) => t.y + t.height))

    const imagePatches: { id: string; patch: Partial<CanvasImage> }[] = []
    const textPatches: { id: string; patch: Partial<CanvasText> }[] = []

    for (const t of targets) {
      let nextX = t.x
      let nextY = t.y
      if (type === 'left') nextX = minX
      if (type === 'center') nextX = minX + (maxX - minX) / 2 - t.width / 2
      if (type === 'right') nextX = maxX - t.width
      if (type === 'top') nextY = minY
      if (type === 'middle') nextY = minY + (maxY - minY) / 2 - t.height / 2
      if (type === 'bottom') nextY = maxY - t.height
      const patch = { x: Math.round(nextX), y: Math.round(nextY) }
      if (t.kind === 'image') imagePatches.push({ id: t.id, patch })
      else textPatches.push({ id: t.id, patch })
    }

    get().updateSelectionItems(imagePatches, textPatches)
    if (imagePatches.length > 0) get().recalcFrameAttachment('image', imagePatches.map((p) => p.id))
    if (textPatches.length > 0) get().recalcFrameAttachment('text', textPatches.map((p) => p.id))
  },

  distributeSelected: (type) => {
    const { selectedIds, images, texts } = get()
    if (selectedIds.length < 3) return

    const idSet = new Set(selectedIds)
    const targets: Array<{ kind: 'image' | 'text'; id: string; x: number; y: number; width: number; height: number }> = [
      ...images
        .filter((im) => idSet.has(im.id) && !im.locked)
        .map((im) => ({ kind: 'image' as const, id: im.id, x: im.x, y: im.y, width: im.width, height: im.height })),
      ...(texts || [])
        .filter((t) => idSet.has(t.id) && !t.locked)
        .map((t) => {
          const b = getTextBoundingBox(t)
          return { kind: 'text' as const, id: t.id, x: b.x, y: b.y, width: b.width, height: b.height }
        }),
    ]
    if (targets.length < 3) return
    recordHistory(get)

    const imagePatches: { id: string; patch: Partial<CanvasImage> }[] = []
    const textPatches: { id: string; patch: Partial<CanvasText> }[] = []

    if (type === 'horizontal') {
      const sorted = [...targets].sort((a, b) => a.x - b.x)
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      const totalSpan = last.x + last.width - first.x
      const totalWidths = sorted.reduce((sum, item) => sum + item.width, 0)
      const gap = (totalSpan - totalWidths) / (sorted.length - 1)

      let currentX = first.x
      for (const item of sorted) {
        const patch = { x: Math.round(currentX) }
        if (item.kind === 'image') imagePatches.push({ id: item.id, patch })
        else textPatches.push({ id: item.id, patch })
        currentX += item.width + gap
      }
    } else {
      const sorted = [...targets].sort((a, b) => a.y - b.y)
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      const totalSpan = last.y + last.height - first.y
      const totalHeights = sorted.reduce((sum, item) => sum + item.height, 0)
      const gap = (totalSpan - totalHeights) / (sorted.length - 1)

      let currentY = first.y
      for (const item of sorted) {
        const patch = { y: Math.round(currentY) }
        if (item.kind === 'image') imagePatches.push({ id: item.id, patch })
        else textPatches.push({ id: item.id, patch })
        currentY += item.height + gap
      }
    }

    get().updateSelectionItems(imagePatches, textPatches)
    if (imagePatches.length > 0) get().recalcFrameAttachment('image', imagePatches.map((p) => p.id))
    if (textPatches.length > 0) get().recalcFrameAttachment('text', textPatches.map((p) => p.id))
  },

  tidyUpSelected: (mode, gap = 24) => {
    const { selectedIds, images, texts } = get()
    if (selectedIds.length < 2) return

    const idSet = new Set(selectedIds)
    const targets: Array<{ kind: 'image' | 'text'; id: string; x: number; y: number; width: number; height: number }> = [
      ...images
        .filter((im) => idSet.has(im.id) && !im.locked)
        .map((im) => ({ kind: 'image' as const, id: im.id, x: im.x, y: im.y, width: im.width, height: im.height })),
      ...(texts || [])
        .filter((t) => idSet.has(t.id) && !t.locked)
        .map((t) => {
          const b = getTextBoundingBox(t)
          return { kind: 'text' as const, id: t.id, x: b.x, y: b.y, width: b.width, height: b.height }
        }),
    ]
    if (targets.length < 2) return
    recordHistory(get)

    const minX = Math.min(...targets.map((t) => t.x))
    const minY = Math.min(...targets.map((t) => t.y))
    const imagePatches: { id: string; patch: Partial<CanvasImage> }[] = []
    const textPatches: { id: string; patch: Partial<CanvasText> }[] = []

    if (mode === 'horizontal') {
      // 从左到右次序排列，顶端对齐，统一固定间距
      const sorted = [...targets].sort((a, b) => a.x + a.width / 2 - (b.x + b.width / 2))
      let currentX = minX
      for (const item of sorted) {
        const patch = { x: Math.round(currentX), y: Math.round(minY) }
        if (item.kind === 'image') imagePatches.push({ id: item.id, patch })
        else textPatches.push({ id: item.id, patch })
        currentX += item.width + gap
      }
    } else if (mode === 'vertical') {
      // 从上到下次序排列，左侧对齐，统一固定间距
      const sorted = [...targets].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2))
      let currentY = minY
      for (const item of sorted) {
        const patch = { x: Math.round(minX), y: Math.round(currentY) }
        if (item.kind === 'image') imagePatches.push({ id: item.id, patch })
        else textPatches.push({ id: item.id, patch })
        currentY += item.height + gap
      }
    } else if (mode === 'grid') {
      // 类似 Figma / Photoshop Tidy Up：网格矩阵排列
      const count = targets.length
      const cols = count === 4 ? 2 : Math.max(2, Math.ceil(Math.sqrt(count)))
      const sorted = [...targets].sort((a, b) => {
        const rowDiff = a.y - b.y
        if (Math.abs(rowDiff) > 80) return rowDiff
        return a.x - b.x
      })

      let currentX = minX
      let currentY = minY

      for (let r = 0; r < Math.ceil(count / cols); r++) {
        const rowItems = sorted.slice(r * cols, (r + 1) * cols)
        const maxRowH = Math.max(...rowItems.map((it) => it.height))
        currentX = minX

        for (const item of rowItems) {
          const patch = { x: Math.round(currentX), y: Math.round(currentY) }
          if (item.kind === 'image') imagePatches.push({ id: item.id, patch })
          else textPatches.push({ id: item.id, patch })
          currentX += item.width + gap
        }
        currentY += maxRowH + gap
      }
    }

    get().updateSelectionItems(imagePatches, textPatches)
    if (imagePatches.length > 0) get().recalcFrameAttachment('image', imagePatches.map((p) => p.id))
    if (textPatches.length > 0) get().recalcFrameAttachment('text', textPatches.map((p) => p.id))
  },

  toggleLockSelected: () => {
    const { selectedIds, images, texts } = get()
    if (selectedIds.length === 0) return
    recordHistory(get)
    const idSet = new Set(selectedIds)
    const targetImages = images.filter((im) => idSet.has(im.id))
    const targetTexts = (texts || []).filter((t) => idSet.has(t.id))
    const anyUnlocked = targetImages.some((im) => !im.locked) || targetTexts.some((t) => !t.locked)
    get().updateSelectionItems(
      targetImages.map((im) => ({ id: im.id, patch: { locked: anyUnlocked } })),
      targetTexts.map((t) => ({ id: t.id, patch: { locked: anyUnlocked } })),
    )
  },

  selectAll: () => {
    const { activePageId, images, texts, frames } = get()
    const pageImages = images.filter((im) => im.pageId === activePageId)
    const pageTexts = texts.filter((t) => t.pageId === activePageId)
    if (pageImages.length > 0 && pageTexts.length > 0) {
      set({
        selectedIds: [...pageImages.map((im) => im.id), ...pageTexts.map((t) => t.id)],
        selectedType: 'mixed',
      })
    } else if (pageImages.length > 0) {
      set({
        selectedIds: pageImages.map((im) => im.id),
        selectedType: 'image',
      })
    } else if (pageTexts.length > 0) {
      set({
        selectedIds: pageTexts.map((t) => t.id),
        selectedType: 'text',
      })
    } else {
      const pageFrames = frames.filter((f) => f.pageId === activePageId)
      if (pageFrames.length > 0) {
        set({
          selectedIds: pageFrames.map((f) => f.id),
          selectedType: 'frame',
        })
      }
    }
  },

  // ─── 选区与工具 ───────────────────────────────────────────
  setSelected: (ids, type) =>
    set({
      selectedIds: ids,
      selectedType: type,
    }),

  toggleSelected: (id, type) =>
    set((s) => {
      if (type === 'frame' || s.selectedType === 'frame') {
        const exists = s.selectedType === type && s.selectedIds.includes(id)
        const nextIds = exists ? s.selectedIds.filter((i) => i !== id) : [id]
        return {
          selectedIds: nextIds,
          selectedType: nextIds.length > 0 ? type : null,
        }
      }
      const exists = s.selectedIds.includes(id)
      const nextIds = exists ? s.selectedIds.filter((i) => i !== id) : [...s.selectedIds, id]
      if (nextIds.length === 0) {
        return { selectedIds: [], selectedType: null }
      }
      const hasImage = nextIds.some((selId) => s.images.some((im) => im.id === selId))
      const hasText = nextIds.some((selId) => s.texts.some((t) => t.id === selId))
      const nextType = hasImage && hasText ? 'mixed' : hasImage ? 'image' : hasText ? 'text' : type
      return {
        selectedIds: nextIds,
        selectedType: nextType,
      }
    }),

  clearSelection: () =>
    set({
      selectedIds: [],
      selectedType: null,
    }),

  setActiveTool: (tool) => set({ activeTool: tool }),

  // ─── 画板容器归属计算（类似 Figma Frame 放入与脱离） ───────
  recalcFrameAttachment: (type, ids) => {
    const { frames, activePageId } = get()
    const pageFrames = frames.filter((f) => f.pageId === activePageId)
    const idSet = new Set(ids)

    if (type === 'image') {
      let changed = false
      const nextImages = get().images.map((im) => {
        if (!idSet.has(im.id)) return im
        const cx = im.x + im.width / 2
        const cy = im.y + im.height / 2
        let matchedFrameId: string | null = null
        for (let i = pageFrames.length - 1; i >= 0; i--) {
          const f = pageFrames[i]
          if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) {
            matchedFrameId = f.id
            break
          }
        }
        if (im.frameId !== matchedFrameId) changed = true
        return im.frameId !== matchedFrameId ? { ...im, frameId: matchedFrameId } : im
      })
      if (changed) {
        set((s) => withMutation(s, { images: nextImages }))
      }
    } else if (type === 'text') {
      let changed = false
      const nextTexts = get().texts.map((t) => {
        if (!idSet.has(t.id)) return t
        const cx = t.x + t.width / 2
        const cy = t.y + t.height / 2
        let matchedFrameId: string | null = null
        for (let i = pageFrames.length - 1; i >= 0; i--) {
          const f = pageFrames[i]
          if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) {
            matchedFrameId = f.id
            break
          }
        }
        if (t.frameId !== matchedFrameId) changed = true
        return t.frameId !== matchedFrameId ? { ...t, frameId: matchedFrameId } : t
      })
      if (changed) {
        set((s) => withMutation(s, { texts: nextTexts }))
      }
    }
  },

  // ─── 4列流式网格自动排版引擎（对齐旧版 Tldraw 规格） ────────────
  reflowSequentialImages: (pageId, order = 'stored') => {
    const targetPageId = pageId || get().activePageId
    const { images, frames } = get()
    const ordered = getSortedSequentialImages(images, targetPageId, order)
    if (ordered.length === 0) return

    // 手动整理以当前摆放为准，记录一次撤销；自动追加仍沿用已保存的顺序。
    if (order === 'visual') recordHistory(get)
    const context = getSequentialLayoutContext(images, frames, targetPageId, order)
    const itemsPerBlock = DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_ROWS_PER_BLOCK
    const blockWidth = DESIGNFLOW_GRID_COLUMNS * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)

    const updatedImagesMap = new Map<string, Partial<CanvasImage>>()

    ordered.forEach((img, index) => {
      const meta = img.meta || {}
      const rawW = Math.max(1, Number(img.naturalWidth || meta.designflowOriginalWidth || img.width || 1))
      const rawH = Math.max(1, Number(img.naturalHeight || meta.designflowOriginalHeight || img.height || 1))

      const scale = Math.min(1, DESIGNFLOW_GRID_CELL_WIDTH / rawW, DESIGNFLOW_GRID_CELL_HEIGHT / rawH)
      const width = Math.max(1, Math.round(rawW * scale))
      const height = Math.max(1, Math.round(rawH * scale))

      const block = Math.floor(index / itemsPerBlock)
      const indexInBlock = index % itemsPerBlock
      const col = indexInBlock % DESIGNFLOW_GRID_COLUMNS
      const row = Math.floor(indexInBlock / DESIGNFLOW_GRID_COLUMNS)

      const cellX = context.anchorX + block * blockWidth + col * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
      const cellY = context.anchorY + row * (DESIGNFLOW_GRID_CELL_HEIGHT + DESIGNFLOW_GRID_GAP)

      // 420px 单元格内严格水平居中
      const x = cellX + Math.round((DESIGNFLOW_GRID_CELL_WIDTH - width) / 2)
      const y = cellY

      updatedImagesMap.set(img.id, {
        x,
        y,
        width,
        height,
        meta: {
          ...meta,
          designflowLayoutOrder: index + 1,
          designflowLayoutAnchorX: context.anchorX,
          designflowLayoutAnchorY: context.anchorY,
          designflowOriginalWidth: rawW,
          designflowOriginalHeight: rawH,
        },
      })
    })

    set((s) =>
      withMutation(s, {
        images: s.images.map((im) => {
          const patch = updatedImagesMap.get(im.id)
          return patch ? { ...im, ...patch } : im
        }),
      })
    )
  },

  insertImagesAuto: (items, mode, name, select = true) => {
    const { activePageId, frames, images, reflowSequentialImages } = get()
    const context = getSequentialLayoutContext(images, frames, activePageId)

    const createdImages: CanvasImage[] = []

    items.forEach((item, idx) => {
      const isObj = typeof item === 'object' && item !== null
      const url = isObj ? item.url : item
      if (!url) return
      const itemName = (isObj && item.name) || name
      let meta: any = undefined
      if (isObj) {
        meta = item.meta && typeof item.meta === 'object' ? { ...item.meta, ...item } : { ...item }
        delete meta.url
        delete meta.name
        delete meta.index
        delete meta.meta
      }

      const order = context.nextOrder + idx
      const imgId = 'img-' + Math.random().toString(36).slice(2, 10)

      // 提取初始真实宽高（若已有）
      const rawW = Number(isObj && (item.naturalWidth || item.naturalW || item.width)) || DESIGNFLOW_GRID_CELL_WIDTH
      const rawH = Number(isObj && (item.naturalHeight || item.naturalH || item.height)) || DESIGNFLOW_GRID_CELL_HEIGHT
      const scale = Math.min(1, DESIGNFLOW_GRID_CELL_WIDTH / rawW, DESIGNFLOW_GRID_CELL_HEIGHT / rawH)
      const w = Math.max(1, Math.round(rawW * scale))
      const h = Math.max(1, Math.round(rawH * scale))

      // 初始占位坐标（由紧接着的 reflow 统一定位）
      const itemsPerBlock = DESIGNFLOW_GRID_COLUMNS * DESIGNFLOW_GRID_ROWS_PER_BLOCK
      const blockWidth = DESIGNFLOW_GRID_COLUMNS * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
      const index = order - 1
      const block = Math.floor(index / itemsPerBlock)
      const indexInBlock = index % itemsPerBlock
      const col = indexInBlock % DESIGNFLOW_GRID_COLUMNS
      const row = Math.floor(indexInBlock / DESIGNFLOW_GRID_COLUMNS)
      const cellX = context.anchorX + block * blockWidth + col * (DESIGNFLOW_GRID_CELL_WIDTH + DESIGNFLOW_GRID_GAP)
      const cellY = context.anchorY + row * (DESIGNFLOW_GRID_CELL_HEIGHT + DESIGNFLOW_GRID_GAP)
      const x = cellX + Math.round((DESIGNFLOW_GRID_CELL_WIDTH - w) / 2)
      const y = cellY

      const img: CanvasImage = {
        id: imgId,
        pageId: activePageId,
        frameId: null, // 自由流式排版
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        url,
        name: itemName || `图片 ${order}`,
        locked: false,
        opacity: 1,
        naturalWidth: rawW !== DESIGNFLOW_GRID_CELL_WIDTH ? rawW : undefined,
        naturalHeight: rawH !== DESIGNFLOW_GRID_CELL_HEIGHT ? rawH : undefined,
        meta: {
          ...(meta || {}),
          designflowLayoutOrder: order,
          designflowLayoutAnchorX: context.anchorX,
          designflowLayoutAnchorY: context.anchorY,
          designflowOriginalWidth: rawW,
          designflowOriginalHeight: rawH,
        },
      }
      createdImages.push(img)

      // 异步探测图片天然尺寸，自适应保持真实比例并触发防抖重排
      if (typeof window !== 'undefined') {
        const probe = new Image()
        probe.crossOrigin = 'anonymous'
        probe.onload = () => {
          const nw = probe.naturalWidth || probe.width
          const nh = probe.naturalHeight || probe.height
          if (nw > 0 && nh > 0) {
            const currentImg = get().images.find((im) => im.id === imgId)
            if (currentImg) {
              get().updateImage(imgId, {
                naturalWidth: nw,
                naturalHeight: nh,
                meta: {
                  ...(currentImg.meta || {}),
                  designflowOriginalWidth: nw,
                  designflowOriginalHeight: nh,
                },
              })
              if (autoReflowTimer !== null) {
                window.clearTimeout(autoReflowTimer)
              }
              autoReflowTimer = window.setTimeout(() => {
                autoReflowTimer = null
                get().reflowSequentialImages(get().activePageId)
              }, 60)
            }
          }
        }
        probe.src = url
      }
    })

    if (createdImages.length === 0) return []

    recordHistory(get)
    set((s) =>
      withMutation(s, {
        images: [...s.images, ...createdImages],
        // 选中会同步成输入框的参考图；Agent 放图时不选中，避免每轮自动带上上一批图
        selectedIds: select ? createdImages.map((im) => im.id) : [],
        selectedType: select ? 'image' : null,
      })
    )

    // 立即执行一次全量网格重排，确保顺序和居中严丝合缝
    reflowSequentialImages(activePageId)

    // 自动平移视口并适度缩放，确保新插入的图片完整居中展示在可视区域内
    if (typeof window !== 'undefined') {
      try {
        const latestImages = get().images.filter((im) => createdImages.some((c) => c.id === im.id))
        const boxes = latestImages.length > 0 ? latestImages : createdImages
        const minX = Math.min(...boxes.map((im) => im.x))
        const minY = Math.min(...boxes.map((im) => im.y))
        const maxX = Math.max(...boxes.map((im) => im.x + im.width))
        const maxY = Math.max(...boxes.map((im) => im.y + im.height))
        const vp = useViewportStore.getState()
        const vpWidth = window.innerWidth || 1000
        const vpHeight = window.innerHeight || 800

        const sMinX = minX * vp.zoom + vp.panX
        const sMinY = minY * vp.zoom + vp.panY
        const sMaxX = maxX * vp.zoom + vp.panX
        const sMaxY = maxY * vp.zoom + vp.panY

        const isVisible =
          sMinX >= 80 &&
          sMinY >= 80 &&
          sMaxX <= vpWidth - 80 &&
          sMaxY <= vpHeight - 80

        if (!isVisible) {
          const boxW = Math.max(100, maxX - minX)
          const boxH = Math.max(100, maxY - minY)
          const availW = Math.max(200, vpWidth - 220)
          const availH = Math.max(200, vpHeight - 200)

          let targetZoom = vp.zoom
          if (boxW * targetZoom > availW || boxH * targetZoom > availH) {
            targetZoom = Math.max(0.12, Math.min(1.0, Math.min(availW / boxW, availH / boxH)))
          }

          const centerX = (minX + maxX) / 2
          const centerY = (minY + maxY) / 2
          const targetPanX = Math.round(vpWidth / 2 - centerX * targetZoom)
          const targetPanY = Math.round(vpHeight / 2 - centerY * targetZoom)

          vp.setZoom(targetZoom)
          vp.setPan(targetPanX, targetPanY)
        }
      } catch (err) {
        console.warn('Auto focus viewport failed:', err)
      }
    }

    return createdImages
  },

  // ─── 快照水合与持久化 ─────────────────────────────────────
  loadDocument: (doc, rev = 1, preferredPageId) => {
    if (!doc || typeof doc !== 'object') return

    // 页面水合与兼容
    let pages: CanvasPage[] = Array.isArray(doc.pages) && doc.pages.length ? doc.pages : []
    if (pages.length === 0) {
      pages = [DEFAULT_PAGE]
    }
    const groups: CanvasPageGroup[] = Array.isArray(doc.groups) ? doc.groups : []
    if (preferredPageId && pages.some((p) => p.id === preferredPageId && !p.archived)) {
      persistActivePageId(preferredPageId)
    }
    const storedPageId = getStoredActivePageId()
    let activePageId =
      storedPageId && pages.some((p) => p.id === storedPageId && !p.archived)
        ? storedPageId
        : (doc.activePageId && pages.some((p) => p.id === doc.activePageId && !p.archived)
          ? doc.activePageId
          : (pages.find((p) => !p.archived)?.id || pages[0].id))

    // 仅在旧版本未迁移快照（!doc.version || doc.version < 2）加载时执行一次性冗余空页面迁移
    const isLegacySnapshot = !doc.version || doc.version < 2
    if (isLegacySnapshot) {
      const pageHasContent = (pageId: string) =>
        (Array.isArray(doc.frames) && doc.frames.some((f: any) => f.pageId === pageId)) ||
        (Array.isArray(doc.images) && doc.images.some((im: any) => im.pageId === pageId)) ||
        (Array.isArray(doc.texts) && doc.texts.some((t: any) => t.pageId === pageId))

      // 旧快照智能画板纠正：若 activePageId 无内容但历史页面有内容，优先激活最近有内容的画板
      if (!pageHasContent(activePageId) && storedPageId !== activePageId) {
        const lastContentPage = [...pages].reverse().find((p) => pageHasContent(p.id))
        if (lastContentPage) {
          activePageId = lastContentPage.id
        }
      }

      // 清理历史累积的无内容且未分组的空页面，保留当前页、归档页、分组内页面以及有内容(frames/images/texts)的页面
      const migratedPages = pages.filter((p) => {
        if (p.id === activePageId) return true
        if (p.archived) return true
        if (p.groupId) return true
        return pageHasContent(p.id)
      })
      if (migratedPages.length > 0) {
        pages = migratedPages
      }
    }

    // 确保 activePageId 处于有效页面中
    if (!pages.some((p) => p.id === activePageId)) {
      activePageId = pages[0].id
    }

    const pageIdSet = new Set(pages.map((p) => p.id))
    const fallbackPageId = pages[0].id

    // 画板水合（支持为空 []，孤立 pageId 自动对齐到有效页面）
    const frames: CanvasFrame[] = (Array.isArray(doc.frames) ? doc.frames : []).map((f: any) => ({
      ...f,
      pageId: f.pageId && pageIdSet.has(f.pageId) ? f.pageId : fallbackPageId,
    }))

    // 图片水合（孤立 pageId 自动对齐到有效页面）
    const images: CanvasImage[] = (Array.isArray(doc.images) ? doc.images : []).map((im: any) => ({
      ...im,
      pageId: im.pageId && pageIdSet.has(im.pageId) ? im.pageId : fallbackPageId,
    }))

    // 文本水合（孤立 pageId 自动对齐到有效页面）
    const texts: CanvasText[] = (Array.isArray(doc.texts) ? doc.texts : []).map((t: any) => ({
      ...t,
      pageId: t.pageId && pageIdSet.has(t.pageId) ? t.pageId : fallbackPageId,
    }))

    setActivePageForViewport(activePageId)
    // 视口水合恢复：只有当前画板的本地视口有效时才优先使用它。
    const savedViewport = getStoredPageViewport(activePageId)
    const viewport = useViewportStore.getState()
    if (savedViewport) {
      viewport.setViewport(savedViewport.zoom, savedViewport.panX, savedViewport.panY)
    } else if ((!storedPageId || storedPageId === activePageId) && hasLocalStoredViewport()) {
      // 兼容旧版只存全局视口的记录。
      viewport.setViewport(viewport.zoom, viewport.panX, viewport.panY)
    } else if (doc.viewport && Number.isFinite(doc.viewport.zoom) && Number.isFinite(doc.viewport.panX) && Number.isFinite(doc.viewport.panY)) {
      viewport.setViewport(doc.viewport.zoom, doc.viewport.panX, doc.viewport.panY)
    }

    set({
      pages,
      groups,
      activePageId,
      frames,
      images,
      texts,
      selectedIds: [],
      selectedType: null,
      revision: rev,
      isDirty: false,
      editSequence: 0,
      lastSavedSequence: 0,
      lastSaveIntent: 'update',
      baseDocument: {
        version: 2,
        pages: JSON.parse(JSON.stringify(pages)),
        groups: JSON.parse(JSON.stringify(groups)),
        activePageId,
        frames: JSON.parse(JSON.stringify(frames)),
        images: JSON.parse(JSON.stringify(images)),
        texts: JSON.parse(JSON.stringify(texts)),
        viewport: doc.viewport,
      },
    })
  },

  recordHistory: (snapshot) => {
    if (snapshot) {
      useHistoryStore.getState().record(snapshot)
    } else {
      recordHistory(get)
    }
  },

  restoreHistoryDocument: (doc) => {
    if (!doc || typeof doc !== 'object') return
    const current = get()
    const { revision, editSequence } = current

    let pages: CanvasPage[] = Array.isArray(doc.pages) && doc.pages.length ? doc.pages : []
    if (pages.length === 0) {
      pages = [DEFAULT_PAGE]
    }
    const groups: CanvasPageGroup[] = Array.isArray(doc.groups) ? doc.groups : (current.groups || [])
    const activePageId = doc.activePageId || pages[0].id

    const frames: CanvasFrame[] = (Array.isArray(doc.frames) ? doc.frames : []).map((f: any) => ({
      ...f,
      pageId: f.pageId || pages[0].id,
    }))

    const images: CanvasImage[] = (Array.isArray(doc.images) ? doc.images : []).map((im: any) => ({
      ...im,
      pageId: im.pageId || pages[0].id,
    }))

    const texts: CanvasText[] = (Array.isArray(doc.texts) ? doc.texts : []).map((t: any) => ({
      ...t,
      pageId: t.pageId || pages[0].id,
    }))

    // 仅在跨页面撤销或明确需要时恢复视口；同一页面内撤销保持用户当前视口缩放与平移稳定
    if (activePageId !== current.activePageId && doc.viewport && typeof doc.viewport.zoom === 'number') {
      useViewportStore.getState().setZoom(doc.viewport.zoom)
      useViewportStore.getState().setPan(doc.viewport.panX, doc.viewport.panY)
    }

    // 判断是否为减少/清空内容的撤销/重做
    const currentShapes = current.images.length + current.texts.length + current.frames.length
    const restoredShapes = images.length + texts.length + frames.length
    const currentPages = current.pages.length
    const restoredPages = pages.length

    const isContentDeleted =
      restoredShapes < currentShapes ||
      restoredPages < currentPages ||
      restoredShapes === 0 ||
      images.length === 0

    const intent: 'update' | 'user_delete' = isContentDeleted ? 'user_delete' : 'update'

    set({
      pages,
      groups,
      activePageId,
      frames,
      images,
      texts,
      selectedIds: [],
      selectedType: null,
      revision, // 保留当前服务器版本号
      isDirty: true,
      editSequence: (editSequence || 0) + 1,
      lastSaveIntent: intent,
    })
  },

  mergeConflictDocument: (serverDoc, serverRev) => {
    if (!serverDoc || typeof serverDoc !== 'object') return
    const current = get()
    const baseDoc = current.baseDocument || {
      version: 2,
      pages: [DEFAULT_PAGE],
      activePageId: 'page-1',
      frames: [],
      images: [],
      texts: [],
    }

    // 1. 基于基线、本地和远端进行 3-Way Merge
    let mergedPages = threeWayMergeList(baseDoc.pages || [], current.pages, serverDoc.pages || [])
    const mergedGroups = threeWayMergeList(baseDoc.groups || [], current.groups || [], serverDoc.groups || [])
    // Relationship repair must not mutate objects still held by the live store or history.
    const mergedFrames = threeWayMergeList(baseDoc.frames || [], current.frames, serverDoc.frames || []).map((f) => ({ ...f }))
    const mergedImages = threeWayMergeList(baseDoc.images || [], current.images, serverDoc.images || []).map((im) => ({ ...im }))
    const mergedTexts = threeWayMergeList(baseDoc.texts || [], current.texts || [], serverDoc.texts || []).map((t) => ({ ...t }))

    // 修复可能失效的 groupId
    const validGroupIds = new Set(mergedGroups.map((g) => g.id))
    mergedPages = mergedPages.map((p) => {
      if (p.groupId && !validGroupIds.has(p.groupId)) {
        return { ...p, groupId: null }
      }
      return p
    })

    // 2. 检查并修复页面容器关联完整性：如果保留的图元所属的 pageId 在 mergedPages 中不存在，恢复该页面（优先从 base/local/server 查找）
    const allKnownPages = new Map<string, CanvasPage>()
    for (const p of [...(baseDoc.pages || []), ...current.pages, ...(serverDoc.pages || [])]) {
      if (p && p.id && !allKnownPages.has(p.id)) {
        allKnownPages.set(p.id, p)
      }
    }

    let validPageIds = new Set(mergedPages.map((p) => p.id))
    const checkAndRestorePage = (pageId: string | undefined) => {
      if (!pageId) return
      if (!validPageIds.has(pageId)) {
        const pageToRestore = allKnownPages.get(pageId)
        if (pageToRestore) {
          mergedPages.push(pageToRestore)
          validPageIds.add(pageId)
        }
      }
    }

    for (const f of mergedFrames) checkAndRestorePage(f.pageId)
    for (const im of mergedImages) checkAndRestorePage(im.pageId)
    for (const t of mergedTexts) checkAndRestorePage(t.pageId)

    if (mergedPages.length === 0) {
      mergedPages = [DEFAULT_PAGE]
      validPageIds = new Set([DEFAULT_PAGE.id])
    }

    const fallbackPageId = mergedPages[0].id
    for (const f of mergedFrames) {
      if (!validPageIds.has(f.pageId)) f.pageId = fallbackPageId
    }
    for (const im of mergedImages) {
      if (!validPageIds.has(im.pageId)) im.pageId = fallbackPageId
    }
    for (const t of mergedTexts) {
      if (!validPageIds.has(t.pageId)) t.pageId = fallbackPageId
    }

    // 3. 检查并修复画板容器关联完整性：非空 frameId 必须指向当前有效的 mergedFrames
    const validFrameIds = new Set(mergedFrames.map((f) => f.id))
    for (const im of mergedImages) {
      if (im.frameId && !validFrameIds.has(im.frameId)) {
        im.frameId = null
      }
    }
    for (const t of mergedTexts) {
      if (t.frameId && !validFrameIds.has(t.frameId)) {
        t.frameId = null
      }
    }

    let activePageId = current.activePageId
    if (!mergedPages.some((p) => p.id === activePageId)) {
      activePageId = serverDoc.activePageId && mergedPages.some((p) => p.id === serverDoc.activePageId)
        ? serverDoc.activePageId
        : (mergedPages[0]?.id || 'page-1')
    }

    const mergedDoc: CanvasDocument = {
      version: 2,
      pages: mergedPages,
      groups: mergedGroups,
      activePageId,
      frames: mergedFrames,
      images: mergedImages,
      texts: mergedTexts,
      viewport: current.getDocument().viewport,
    }

    const isDirty = !isEntityEqual(mergedDoc.images, serverDoc.images)
      || !isEntityEqual(mergedDoc.frames, serverDoc.frames)
      || !isEntityEqual(mergedDoc.texts, serverDoc.texts)
      || !isEntityEqual(mergedDoc.pages, serverDoc.pages)
      || !isEntityEqual(mergedDoc.groups, serverDoc.groups)

    const serverShapes = (serverDoc.images?.length || 0) + (serverDoc.texts?.length || 0) + (serverDoc.frames?.length || 0)
    const mergedShapes = (mergedDoc.images?.length || 0) + (mergedDoc.texts?.length || 0) + (mergedDoc.frames?.length || 0)
    const serverPages = serverDoc.pages?.length || 0
    const mergedPagesCount = mergedDoc.pages.length

    const isDeletingServerContent =
      current.lastSaveIntent === 'user_delete' ||
      (serverShapes >= 3 && mergedShapes === 0) ||
      ((serverDoc.images?.length || 0) > 0 && (mergedDoc.images?.length || 0) === 0) ||
      mergedShapes < serverShapes ||
      (serverPages > 1 && mergedPagesCount < serverPages)

    const nextIntent: 'update' | 'user_delete' = isDeletingServerContent ? 'user_delete' : 'update'

    set({
      pages: mergedDoc.pages,
      groups: mergedDoc.groups || [],
      activePageId,
      frames: mergedDoc.frames,
      images: mergedDoc.images,
      texts: mergedDoc.texts,
      baseDocument: JSON.parse(JSON.stringify(serverDoc)),
      revision: serverRev,
      isDirty,
      editSequence: (current.editSequence || 0) + 1,
      lastSaveIntent: nextIntent,
    })
  },

  // 把已删除的元素按原样放回当前页面（团队画布动态里的“恢复”），已存在的不会重复添加
  restoreRecords: (records) => {
    const { activePageId, frames, images, texts } = get()
    const pick = <T extends { id: string; pageId: string }>(items: T[] | undefined, existing: T[]) => {
      const ids = new Set(existing.map((x) => x.id))
      return (items || []).filter((x) => x && x.id && !ids.has(x.id)).map((x) => ({ ...x, pageId: activePageId }))
    }
    const nextFrames = pick(records.frames, frames)
    const nextImages = pick(records.images, images)
    const nextTexts = pick(records.texts, texts)
    const total = nextFrames.length + nextImages.length + nextTexts.length
    if (!total) return 0
    recordHistory(get)
    const frameIds = new Set([...frames, ...nextFrames].map((f) => f.id))
    const detach = <T extends { frameId?: string | null }>(x: T) => (x.frameId && !frameIds.has(x.frameId) ? { ...x, frameId: null } : x)
    set((s) => withMutation(s, {
      frames: [...s.frames, ...nextFrames],
      images: [...s.images, ...nextImages.map(detach)],
      texts: [...s.texts, ...nextTexts.map(detach)],
      selectedIds: nextImages.map((im) => im.id),
      selectedType: nextImages.length ? 'image' : null,
    }))
    return total
  },

  // 服务端把图片复制到了自己的目录：同步改写当前文档、保存基线和撤销记录里的地址，不产生新的修改
  replaceImageUrls: (mapping) => {
    const swap = <T extends { url: string }>(im: T): T => (mapping[im.url] ? { ...im, url: mapping[im.url] } : im)
    const swapDoc = (doc: CanvasDocument) => ({ ...doc, images: (doc.images || []).map(swap) })
    set((s) => ({
      images: s.images.map(swap),
      baseDocument: s.baseDocument ? swapDoc(s.baseDocument) : s.baseDocument,
    }))
    useHistoryStore.setState((h) => ({ past: h.past.map(swapDoc), future: h.future.map(swapDoc) }))
  },

  getDocument: () => {
    const { pages, groups, activePageId, frames, images, texts } = get()
    const { zoom, panX, panY } = useViewportStore.getState()
    return {
      version: 2,
      pages,
      groups: groups || [],
      activePageId,
      frames,
      images,
      texts,
      viewport: {
        zoom: Number(zoom.toFixed(4)),
        panX: Math.round(panX),
        panY: Math.round(panY),
      },
    }
  },

  markSaved: (rev, savedSequence, savedDoc) => {
    const { editSequence } = get()
    const currentDoc = get().getDocument()
    const nextBase = savedDoc
      ? JSON.parse(JSON.stringify(savedDoc))
      : JSON.parse(JSON.stringify(currentDoc))

    if (savedSequence !== undefined && editSequence > savedSequence) {
      set({
        revision: rev,
        lastSavedSequence: savedSequence,
        baseDocument: nextBase,
      })
    } else {
      set({
        isDirty: false,
        revision: rev,
        lastSavedSequence: editSequence,
        lastSaveIntent: 'update',
        baseDocument: nextBase,
      })
    }
  },
}))
