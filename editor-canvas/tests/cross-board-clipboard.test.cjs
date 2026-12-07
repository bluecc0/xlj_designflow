const assert = require('node:assert/strict')
const fs = require('node:fs')
const { beforeEach, test } = require('node:test')
const ts = require('typescript')

const previousLoader = require.extensions['.ts']
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  })
  module._compile(outputText, filename)
}
const { useCanvasStore } = require('../src/store/canvasStore.ts')
const { useHistoryStore } = require('../src/store/historyStore.ts')
const {
  serializeClipboardPayload,
  parseClipboardPayload,
} = require('../src/utils/canvasClipboard.ts')
if (previousLoader) require.extensions['.ts'] = previousLoader
else delete require.extensions['.ts']

const initialState = useCanvasStore.getInitialState()
const state = () => useCanvasStore.getState()

const makeImage = (id, pageId, x, y, patch = {}) => ({
  id,
  pageId,
  frameId: null,
  x,
  y,
  width: 300,
  height: 400,
  rotation: 0,
  url: `/ai-images/u1/${id}.png`,
  name: `图-${id}`,
  meta: { prompt: `prompt-${id}`, tags: ['a'] },
  ...patch,
})

beforeEach(() => {
  useHistoryStore.getState().clear()
  useCanvasStore.setState({
    ...initialState,
    pages: [
      { id: 'page-1', name: '画板 1', order: 0 },
      { id: 'page-2', name: '画板 2', order: 1 },
      { id: 'page-3', name: '已归档画板', order: 2, archived: true },
    ],
    activePageId: 'page-1',
    frames: [
      { id: 'frame-1', pageId: 'page-1', name: '框架 1', x: 0, y: 0, width: 1080, height: 1080 },
    ],
    images: [
      makeImage('img-1', 'page-1', 100, 120, { frameId: 'frame-1' }),
      makeImage('img-2', 'page-1', 460, 120),
    ],
    texts: [
      {
        id: 'txt-1',
        pageId: 'page-1',
        frameId: 'frame-1',
        x: 120,
        y: 560,
        width: 200,
        height: 40,
        text: '标题文案',
        fontSize: 24,
        color: '#111111',
      },
    ],
    selectedIds: [],
    selectedType: null,
    clipboard: null,
    clipboardPasteCount: 0,
    clipboardLastTargetKey: null,
  })
})

test('跨画板复制粘贴图片：生成新 ID、清空旧 frameId、深拷贝 meta 并支持撤销', () => {
  state().setSelected(['img-1', 'img-2'], 'image')
  const payload = state().copySelected('personal')
  assert.ok(payload)
  assert.equal(payload.images.length, 2)

  state().switchPage('page-2')
  assert.equal(state().activePageId, 'page-2')

  const result = state().pasteClipboard({
    targetCanvasKey: 'personal',
    targetCenter: { x: 500, y: 500 },
  })
  assert.deepEqual(result, { count: 2, imageCount: 2, textCount: 0, frameCount: 0 })

  const page2Images = state().images.filter((im) => im.pageId === 'page-2')
  assert.equal(page2Images.length, 2)
  assert.notEqual(page2Images[0].id, 'img-1')
  assert.notEqual(page2Images[1].id, 'img-2')
  assert.equal(page2Images[0].frameId, null)
  assert.equal(page2Images[0].url, '/ai-images/u1/img-1.png')
  assert.deepEqual(state().selectedIds, page2Images.map((im) => im.id))
  assert.equal(state().selectedType, 'image')

  // 深拷贝校验：修改新图 meta 不影响原图
  page2Images[0].meta.tags.push('mutated')
  const origImg1 = state().images.find((im) => im.id === 'img-1')
  assert.deepEqual(origImg1.meta.tags, ['a'])

  // 撤销应移除刚粘贴的 2 张图
  const prev = useHistoryStore.getState().undo(state().getDocument())
  assert.ok(prev)
  state().restoreHistoryDocument(prev)
  assert.equal(state().images.filter((im) => im.pageId === 'page-2').length, 0)
})

test('同画板连续粘贴：每次按 30px 递增偏移，不完全重叠', () => {
  state().setSelected(['img-2'], 'image')
  state().copySelected('personal')

  state().pasteClipboard({ targetCanvasKey: 'personal' })
  state().pasteClipboard({ targetCanvasKey: 'personal' })

  const pasted = state().images.filter((im) => im.pageId === 'page-1' && im.id !== 'img-1' && im.id !== 'img-2')
  assert.equal(pasted.length, 2)
  assert.equal(pasted[0].x, 490)
  assert.equal(pasted[0].y, 150)
  assert.equal(pasted[1].x, 520)
  assert.equal(pasted[1].y, 180)
})

test('切换文档（个人画布 ↔ 团队画布 loadDocument）后剪贴板不丢失', () => {
  state().setSelected(['img-1'], 'image')
  state().copySelected('personal')

  state().loadDocument(
    {
      version: 2,
      pages: [{ id: 'team-page-1', name: '团队画布', order: 0 }],
      activePageId: 'team-page-1',
      frames: [],
      images: [],
      texts: [],
    },
    3,
  )

  assert.ok(state().clipboard)
  const result = state().pasteClipboard({
    targetCanvasKey: 'team:tc-1',
    targetCenter: { x: 200, y: 200 },
  })
  assert.equal(result.imageCount, 1)
  assert.equal(state().images.length, 1)
  assert.equal(state().images[0].pageId, 'team-page-1')
  assert.equal(state().images[0].url, '/ai-images/u1/img-1.png')
})

test('复制画板框架时连同内部图片与文本一起跨页粘贴，并重映射 frameId', () => {
  state().setSelected(['frame-1'], 'frame')
  const payload = state().copySelected('personal')
  assert.equal(payload.frames.length, 1)
  assert.equal(payload.images.length, 1)
  assert.equal(payload.texts.length, 1)

  state().switchPage('page-2')
  state().pasteClipboard({ targetCanvasKey: 'personal', targetCenter: { x: 600, y: 600 } })

  const page2Frames = state().frames.filter((f) => f.pageId === 'page-2')
  const page2Images = state().images.filter((im) => im.pageId === 'page-2')
  const page2Texts = state().texts.filter((t) => t.pageId === 'page-2')
  assert.equal(page2Frames.length, 1)
  assert.equal(page2Images.length, 1)
  assert.equal(page2Texts.length, 1)
  assert.notEqual(page2Frames[0].id, 'frame-1')
  assert.equal(page2Images[0].frameId, page2Frames[0].id)
  assert.equal(page2Texts[0].frameId, page2Frames[0].id)
})

test('右键「复制到画板」直接写入目标画板且不打断当前画板，忽略归档页和当前页', () => {
  state().setSelected(['img-1'], 'image')

  assert.equal(state().copySelectedToPage('page-1'), null)
  assert.equal(state().copySelectedToPage('page-3'), null)

  const res = state().copySelectedToPage('page-2')
  assert.ok(res)
  assert.equal(res.targetPageName, '画板 2')
  assert.equal(res.imageCount, 1)
  assert.equal(state().activePageId, 'page-1')
  assert.deepEqual(state().selectedIds, ['img-1'])
  assert.equal(state().images.filter((im) => im.pageId === 'page-2').length, 1)
})

test('剪贴板序列化与反序列化校验', () => {
  state().setSelected(['img-2'], 'image')
  const payload = state().copySelected('personal')
  const raw = serializeClipboardPayload(payload)
  const parsed = parseClipboardPayload(raw)
  assert.deepEqual(parsed, payload)

  assert.equal(parseClipboardPayload('not-json'), null)
  assert.equal(parseClipboardPayload(JSON.stringify({ kind: 'other', version: 1 })), null)
  assert.equal(
    parseClipboardPayload(
      JSON.stringify({ kind: 'designflow-canvas-clipboard', version: 1, frames: [], images: [], texts: [] }),
    ),
    null,
  )
})

test('经 JSON 反序列化后的新对象连续粘贴：同画板与跨画板均按 30px 递增偏移', () => {
  state().setSelected(['img-2'], 'image')
  const payload = state().copySelected('personal')
  const raw = serializeClipboardPayload(payload)

  // 同画板：每次传入全新反序列化对象（模拟真实 Ctrl+V）
  state().pasteClipboard({ payload: parseClipboardPayload(raw), targetCanvasKey: 'personal' })
  state().pasteClipboard({ payload: parseClipboardPayload(raw), targetCanvasKey: 'personal' })

  const sameBoardPasted = state().images.filter(
    (im) => im.pageId === 'page-1' && im.id !== 'img-1' && im.id !== 'img-2',
  )
  assert.equal(sameBoardPasted.length, 2)
  assert.equal(sameBoardPasted[0].x, 490)
  assert.equal(sameBoardPasted[0].y, 150)
  assert.equal(sameBoardPasted[1].x, 520)
  assert.equal(sameBoardPasted[1].y, 180)

  // 跨画板：每次传入全新反序列化对象，围绕视口中心按 30px 递增级联偏移
  state().switchPage('page-2')
  state().pasteClipboard({
    payload: parseClipboardPayload(raw),
    targetCanvasKey: 'personal',
    targetCenter: { x: 500, y: 500 },
  })
  state().pasteClipboard({
    payload: parseClipboardPayload(raw),
    targetCanvasKey: 'personal',
    targetCenter: { x: 500, y: 500 },
  })

  const crossBoardPasted = state().images.filter((im) => im.pageId === 'page-2')
  assert.equal(crossBoardPasted.length, 2)
  assert.equal(crossBoardPasted[0].x, 350)
  assert.equal(crossBoardPasted[0].y, 300)
  assert.equal(crossBoardPasted[1].x, 380)
  assert.equal(crossBoardPasted[1].y, 330)
})

test('copySelectedToPage 不覆写已有剪贴板内容和粘贴计数', () => {
  state().setSelected(['img-1'], 'image')
  const originalClipboard = state().copySelected('personal')
  state().pasteClipboard({ targetCanvasKey: 'personal' })
  assert.equal(state().clipboardPasteCount, 1)

  state().setSelected(['img-2'], 'image')
  const res = state().copySelectedToPage('page-2')
  assert.ok(res)
  assert.equal(state().clipboard.copyId, originalClipboard.copyId)
  assert.equal(state().clipboard.images[0].id, 'img-1')
  assert.equal(state().clipboardPasteCount, 1)
})

test('粘贴图片时清理源画板的流式排版锚点与序号，保留其他元数据', () => {
  useCanvasStore.setState((s) => ({
    images: s.images.map((im) =>
      im.id === 'img-1'
        ? {
            ...im,
            meta: {
              ...im.meta,
              model: 'gpt-image-2.6',
              designflowLayoutOrder: 7,
              designflowLayoutAnchorX: 5000,
              designflowLayoutAnchorY: 3200,
              designflowOriginalWidth: 1024,
              designflowOriginalHeight: 1536,
            },
          }
        : im,
    ),
  }))

  state().setSelected(['img-1'], 'image')
  state().copySelected('personal')
  state().switchPage('page-2')
  state().pasteClipboard({ targetCanvasKey: 'personal', targetCenter: { x: 500, y: 500 } })

  const pasted = state().images.find((im) => im.pageId === 'page-2')
  assert.ok(pasted)
  assert.equal(pasted.meta.prompt, 'prompt-img-1')
  assert.equal(pasted.meta.model, 'gpt-image-2.6')
  assert.equal(pasted.meta.designflowOriginalWidth, 1024)
  assert.equal(pasted.meta.designflowOriginalHeight, 1536)
  assert.equal('designflowLayoutOrder' in pasted.meta, false)
  assert.equal('designflowLayoutAnchorX' in pasted.meta, false)
  assert.equal('designflowLayoutAnchorY' in pasted.meta, false)
})
