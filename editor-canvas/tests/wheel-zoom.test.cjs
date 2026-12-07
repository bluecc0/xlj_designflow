const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

const source = ts.transpileModule(fs.readFileSync(require.resolve('../src/utils/wheelZoom.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const context = { exports: {}, require: () => ({}) }
vm.runInNewContext(source, context)
const { getWheelZoomFactor, isTrackpadPinchWheel } = context.exports

test('Windows Chrome/Edge 按住 Ctrl 滚动鼠标滚轮一格缩放柔和（约 12%-16%）', () => {
  const zoomIn = getWheelZoomFactor({ ctrlKey: true, deltaMode: 0, deltaY: -100, wheelDeltaY: 120 })
  const zoomOut = getWheelZoomFactor({ ctrlKey: true, deltaMode: 0, deltaY: 100, wheelDeltaY: -120 })

  assert.equal(isTrackpadPinchWheel({ ctrlKey: true, deltaMode: 0, deltaY: -100, wheelDeltaY: 120 }), false)
  assert.ok(zoomIn > 1.1 && zoomIn < 1.16, `expected gentle zoom-in, got ${zoomIn}`)
  assert.ok(zoomOut > 0.85 && zoomOut < 0.91, `expected gentle zoom-out, got ${zoomOut}`)
  assert.ok(Math.abs(zoomIn * zoomOut - 1) < 1e-9, 'zoom in and zoom out should be symmetric')
})

test('Windows 低滚动行数设置（1 行 / 33.3px）但 wheelDeltaY 为 ±120 时仍按鼠标滚轮处理', () => {
  const evt = { ctrlKey: true, deltaMode: 0, deltaY: -33.3333, wheelDeltaY: 120 }
  assert.equal(isTrackpadPinchWheel(evt), false)
  const factor = getWheelZoomFactor(evt)
  assert.ok(factor > 1.03 && factor < 1.06, `expected gentle fine step, got ${factor}`)
})

test('Firefox 行模式（deltaMode=1）按住 Ctrl 滚动一格与 Chrome 手感一致', () => {
  const factor = getWheelZoomFactor({ ctrlKey: true, deltaMode: 1, deltaY: -3 })
  assert.equal(isTrackpadPinchWheel({ ctrlKey: true, deltaMode: 1, deltaY: -3 }), false)
  assert.ok(factor > 1.1 && factor < 1.15, `expected ~1.12x, got ${factor}`)
})

test('大步长滚轮单次事件受上限保护，不会一下跳变过大', () => {
  const hugeIn = getWheelZoomFactor({ ctrlKey: true, deltaMode: 0, deltaY: -500, wheelDeltaY: 600 })
  const hugeOut = getWheelZoomFactor({ ctrlKey: true, deltaMode: 0, deltaY: 500, wheelDeltaY: -600 })
  assert.ok(hugeIn <= 1.26, `zoom-in cap exceeded: ${hugeIn}`)
  assert.ok(hugeOut >= 0.79, `zoom-out cap exceeded: ${hugeOut}`)
})

test('触控板双指捏合保持顺滑灵敏响应', () => {
  const pinch = { ctrlKey: true, metaKey: false, deltaMode: 0, deltaY: -6, wheelDeltaY: 18 }
  assert.equal(isTrackpadPinchWheel(pinch), true)
  const factor = getWheelZoomFactor(pinch)
  assert.ok(factor > 1.04 && factor < 1.07, `expected smooth pinch factor, got ${factor}`)
})

test('macOS Cmd + 滚轮识别为滚轮而非触控板捏合', () => {
  const cmdWheel = { ctrlKey: false, metaKey: true, deltaMode: 0, deltaY: -100 }
  assert.equal(isTrackpadPinchWheel(cmdWheel), false)
  const factor = getWheelZoomFactor(cmdWheel)
  assert.ok(factor > 1.1 && factor < 1.16)
})

test('deltaY 为 0 或非有限数时返回 1', () => {
  assert.equal(getWheelZoomFactor({ ctrlKey: true, deltaY: 0 }), 1)
  assert.equal(getWheelZoomFactor({ ctrlKey: true, deltaY: Number.NaN }), 1)
})

test('自定义缩放速度倍率（0.5x ~ 10.0x）按比例调节灵敏度并放宽上限', () => {
  const evt = { ctrlKey: true, deltaMode: 0, deltaY: -100, wheelDeltaY: 120 }
  const slow = getWheelZoomFactor(evt, 0.5)
  const normal = getWheelZoomFactor(evt, 1.0)
  const fast = getWheelZoomFactor(evt, 2.0)
  const fastest = getWheelZoomFactor(evt, 10.0)

  assert.equal(normal, getWheelZoomFactor(evt), '1.0x should match default behavior exactly')
  assert.ok(slow > 1.05 && slow < normal, `expected slow < normal, got slow=${slow}, normal=${normal}`)
  assert.ok(fast > 1.25 && fast < 1.30, `expected ~1.27x at 2.0x speed, got ${fast}`)
  assert.ok(fastest > 3.25 && fastest < 3.40, `expected ~3.32x at 10.0x speed, got ${fastest}`)
  assert.equal(getWheelZoomFactor(evt, 99), fastest, 'speed above 10.0 should clamp to 10.0')
  assert.equal(getWheelZoomFactor(evt, 0.01), slow, 'speed below 0.5 should clamp to 0.5')
})
