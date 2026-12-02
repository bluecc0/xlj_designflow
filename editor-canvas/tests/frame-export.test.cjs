const assert = require('node:assert/strict')
const fs = require('node:fs')
const { test } = require('node:test')
const ts = require('typescript')

const filename = require.resolve('../src/utils/frameExportLayout.ts')
const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const loaded = { exports: {} }
new Function('module', 'exports', source)(loaded, loaded.exports)

const {
  collectFrameElements,
  computeContainRect,
  getRotatedBoundingBox,
  sanitizeFrameFilename,
} = loaded.exports

const frame = {
  id: 'frame-1',
  pageId: 'page-1',
  name: '主图画板 1',
  x: 100,
  y: 100,
  width: 800,
  height: 1000,
  background: '#ffffff',
}

test('collectFrameElements includes attached and overlapping items in layer order and ignores other pages', () => {
  const images = [
    { id: 'img-attached', pageId: 'page-1', frameId: 'frame-1', x: 120, y: 120, width: 200, height: 200, rotation: 0, url: '/a.png' },
    { id: 'img-overlap', pageId: 'page-1', frameId: null, x: 850, y: 500, width: 200, height: 200, rotation: 0, url: '/b.png' },
    { id: 'img-outside', pageId: 'page-1', frameId: null, x: 1200, y: 120, width: 200, height: 200, rotation: 0, url: '/c.png' },
    { id: 'img-other-page', pageId: 'page-2', frameId: 'frame-1', x: 120, y: 120, width: 200, height: 200, rotation: 0, url: '/d.png' },
  ]
  const texts = [
    { id: 'txt-inside', pageId: 'page-1', frameId: 'frame-1', x: 150, y: 200, width: 120, height: 40, text: '标题', fontSize: 28, color: '#000' },
    { id: 'txt-overlap', pageId: 'page-1', frameId: null, x: 880, y: 200, width: 120, height: 40, text: '角标', fontSize: 24, color: '#000' },
    { id: 'txt-outside', pageId: 'page-1', frameId: null, x: 1500, y: 200, width: 120, height: 40, text: '外部文字', fontSize: 24, color: '#000' },
  ]

  const result = collectFrameElements(frame, images, texts)
  assert.deepEqual(result.images.map((i) => i.id), ['img-attached', 'img-overlap'])
  assert.deepEqual(result.texts.map((t) => t.id), ['txt-inside', 'txt-overlap'])
})

test('getRotatedBoundingBox detects rotated image intersecting frame', () => {
  const box = getRotatedBoundingBox({ x: 0, y: 0, width: 200, height: 100 }, 90)
  assert.ok(Math.abs(box.width - 100) < 1e-6)
  assert.ok(Math.abs(box.height - 200) < 1e-6)
  assert.ok(Math.abs(box.x - 50) < 1e-6)
  assert.ok(Math.abs(box.y - -50) < 1e-6)
})

test('computeContainRect preserves aspect ratio inside container', () => {
  const wide = computeContainRect(400, 400, 1000, 500)
  assert.deepEqual(wide, { offsetX: 0, offsetY: 100, drawWidth: 400, drawHeight: 200 })

  const tall = computeContainRect(400, 400, 500, 1000)
  assert.deepEqual(tall, { offsetX: 100, offsetY: 0, drawWidth: 200, drawHeight: 400 })
})

test('sanitizeFrameFilename cleans illegal chars and avoids duplicate extension', () => {
  assert.equal(sanitizeFrameFilename('画板 1/测试:图'), '画板 1_测试_图.png')
  assert.equal(sanitizeFrameFilename('poster.png'), 'poster.png')
  assert.equal(sanitizeFrameFilename('   '), '画板.png')
})
