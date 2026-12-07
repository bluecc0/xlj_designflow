const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

const chatSrc = fs.readFileSync(require.resolve('../src/Chat.jsx'), 'utf8');

const startMarker = 'const MAX_REFERENCE_IMAGES = 9;';
const endMarker = 'const CHAT_INSPIRATION_CATEGORIES = [';
const startIdx = chatSrc.indexOf(startMarker);
const endIdx = chatSrc.indexOf(endMarker, startIdx);
assert.ok(startIdx >= 0 && endIdx > startIdx, 'Chat.jsx should contain reference image helper block');

const helperSource = chatSrc.slice(startIdx, endIdx);
const ctx = {
  Map,
  Set,
  Array,
  Object,
  Number,
  Math,
  String,
  Boolean,
  RegExp,
};
vm.createContext(ctx);
vm.runInContext(
  helperSource + '\n' +
  'globalThis.exports = { MAX_REFERENCE_IMAGES, buildReferenceFileFromBlob, computeRefReorderInsertIndex, reorderRefImages, reconcileCanvasReferenceImages };',
  ctx
);

const {
  MAX_REFERENCE_IMAGES,
  computeRefReorderInsertIndex,
  reorderRefImages,
  reconcileCanvasReferenceImages,
} = ctx.exports;

const makeIdFactory = () => {
  let seq = 0;
  return () => `ref_${++seq}`;
};

test('computeRefReorderInsertIndex: 前移、后移、相邻无操作与越界校验', () => {
  // [0, 1, 2]
  assert.equal(computeRefReorderInsertIndex(0, 2, 'after', 3), 2);
  assert.equal(computeRefReorderInsertIndex(0, 1, 'after', 3), 1);
  assert.equal(computeRefReorderInsertIndex(2, 0, 'before', 3), 0);
  assert.equal(computeRefReorderInsertIndex(2, 0, 'after', 3), 1);

  // 相邻无效插入位（松手后不会改变顺序，应返回 -1 避免高亮误导蓝线）
  assert.equal(computeRefReorderInsertIndex(0, 1, 'before', 3), -1);
  assert.equal(computeRefReorderInsertIndex(1, 0, 'after', 3), -1);
  assert.equal(computeRefReorderInsertIndex(1, 1, 'before', 3), -1);
  assert.equal(computeRefReorderInsertIndex(1, 1, 'after', 3), -1);

  // 边界与非法参数
  assert.equal(computeRefReorderInsertIndex(0, 0, 'before', 1), -1);
  assert.equal(computeRefReorderInsertIndex(-1, 1, 'before', 3), -1);
  assert.equal(computeRefReorderInsertIndex(0, 3, 'after', 3), -1);
  assert.equal(computeRefReorderInsertIndex(0, 2, 'middle', 3), -1);
});

test('reorderRefImages: 支持前移、后移与跨来源混排，无效移动保持原引用', () => {
  const list = [
    { id: 'c1', origin: 'canvas' },
    { id: 'm1', origin: 'manual' },
    { id: 'c2', origin: 'canvas' },
    { id: 'm2', origin: 'manual' },
  ];

  // 手动图 m2 拖到最前面（c1 之前）
  const movedFirst = reorderRefImages(list, 'm2', { index: 0, position: 'before' });
  assert.deepEqual(Array.from(movedFirst.map(i => i.id)), ['m2', 'c1', 'm1', 'c2']);

  // 画布图 c1 拖到 c2 之后
  const movedAfter = reorderRefImages(list, 'c1', { index: 2, position: 'after' });
  assert.deepEqual(Array.from(movedAfter.map(i => i.id)), ['m1', 'c2', 'c1', 'm2']);

  // 相邻无操作：c1 拖到 m1 之前 -> 原引用返回
  const noOp = reorderRefImages(list, 'c1', { index: 1, position: 'before' });
  assert.strictEqual(noOp, list);

  // 未知 id -> 原引用返回
  assert.strictEqual(reorderRefImages(list, 'unknown', { index: 0, position: 'before' }), list);
});

test('reconcileCanvasReferenceImages: 画布选区变更时保留用户混排的相对顺序', () => {
  const fileA = { name: 'a.png', type: 'image/png', size: 100 };
  const fileB = { name: 'b.png', type: 'image/png', size: 200 };
  const fileM = { name: 'manual.png', type: 'image/png', size: 300 };

  // 用户已经把 manual 拖到了 canvasA 和 canvasB 中间
  const prev = [
    { id: 'c_a', origin: 'canvas', sourceUrl: '/a.png', previewUrl: '/a.png', name: 'a.png', file: fileA, pending: false },
    { id: 'm_1', origin: 'manual', sourceUrl: '', previewUrl: 'blob:m1', name: 'manual.png', file: fileM, pending: false },
    { id: 'c_b', origin: 'canvas', sourceUrl: '/b.png', previewUrl: '/b.png', name: 'b.png', file: fileB, pending: false },
  ];

  // 画布取消选中 A，新增选中 C，保留 B
  const res = reconcileCanvasReferenceImages(
    prev,
    [
      { sourceUrl: '/b.png', name: 'b.png' },
      { sourceUrl: '/c.png', name: 'c.png' },
    ],
    MAX_REFERENCE_IMAGES,
    makeIdFactory()
  );

  assert.equal(res.droppedCount, 0);
  assert.deepEqual(Array.from(res.removed, i => i.id), ['c_a']);
  assert.deepEqual(Array.from(res.next, i => i.sourceUrl || i.id), ['m_1', '/b.png', '/c.png']);
  // 已加载的 B 保持原 id 且不重新 pending
  assert.equal(res.next[1].id, 'c_b');
  assert.equal(res.next[1].pending, false);
  // 新增的 C 标记为 pending 等待独立 fetch effect 拉取
  assert.equal(res.next[2].pending, true);
  assert.equal(res.next[2].file, null);
});

test('reconcileCanvasReferenceImages: 同一 sourceUrl 复制多选时直接复用已加载文件，不卡在 pending', () => {
  const fileA = { name: 'a.png', type: 'image/png', size: 128 };
  const prev = [
    { id: 'c_a1', origin: 'canvas', sourceUrl: '/a.png', previewUrl: '/a.png', name: 'a.png', file: fileA, pending: false },
  ];

  // 画布上复制同图并同时选中两张相同 sourceUrl
  const res = reconcileCanvasReferenceImages(
    prev,
    [
      { sourceUrl: '/a.png', name: 'a.png' },
      { sourceUrl: '/a.png', name: 'a-copy.png' },
    ],
    MAX_REFERENCE_IMAGES,
    makeIdFactory()
  );

  assert.equal(res.droppedCount, 0);
  assert.equal(res.next.length, 2);
  assert.equal(res.next[0].id, 'c_a1');
  assert.equal(res.next[0].pending, false);
  // 第二张同 URL 复用已加载文件，直接 pending: false
  assert.equal(res.next[1].pending, false);
  assert.ok(res.next[1].file);
  assert.equal(res.next[1].file.name, 'a-copy.png');
});

test('reconcileCanvasReferenceImages: 清空后从 blobCache 命中直接复用，未命中则 pending 等待拉取', () => {
  const blobCache = new Map([['/cached.png', { type: 'image/png', size: 64 }]]);
  const res = reconcileCanvasReferenceImages(
    [],
    [
      { sourceUrl: '/cached.png', name: 'cached.png' },
      { sourceUrl: '/fresh.png', name: 'fresh.png' },
    ],
    MAX_REFERENCE_IMAGES,
    makeIdFactory(),
    blobCache
  );

  assert.equal(res.next.length, 2);
  assert.equal(res.next[0].pending, false);
  assert.ok(res.next[0].file);
  assert.equal(res.next[1].pending, true);
  assert.equal(res.next[1].file, null);
});

test('reconcileCanvasReferenceImages: 遵守 MAX_REFERENCE_IMAGES 上限并返回被截断数量', () => {
  const manualFull = Array.from({ length: MAX_REFERENCE_IMAGES }, (_, idx) => ({
    id: `m_${idx}`,
    origin: 'manual',
    sourceUrl: '',
    previewUrl: `blob:m${idx}`,
    name: `m${idx}.png`,
    file: { name: `m${idx}.png`, type: 'image/png', size: 10 },
    pending: false,
  }));

  // 手动图已满 9 张时，画布新选 2 张 -> 全部截断，droppedCount = 2，next 不含新画布图（不会触发多余 fetch）
  const resFull = reconcileCanvasReferenceImages(
    manualFull,
    [
      { sourceUrl: '/x.png', name: 'x.png' },
      { sourceUrl: '/y.png', name: 'y.png' },
    ],
    MAX_REFERENCE_IMAGES,
    makeIdFactory()
  );
  assert.equal(resFull.next.length, MAX_REFERENCE_IMAGES);
  assert.equal(resFull.droppedCount, 2);
  assert.ok(resFull.next.every(i => i.origin === 'manual'));

  // 手动图 7 张，画布新选 4 张 -> 仅加入 2 张，droppedCount = 2
  const resPartial = reconcileCanvasReferenceImages(
    manualFull.slice(0, 7),
    [
      { sourceUrl: '/1.png', name: '1.png' },
      { sourceUrl: '/2.png', name: '2.png' },
      { sourceUrl: '/3.png', name: '3.png' },
      { sourceUrl: '/4.png', name: '4.png' },
    ],
    MAX_REFERENCE_IMAGES,
    makeIdFactory()
  );
  assert.equal(resPartial.next.length, MAX_REFERENCE_IMAGES);
  assert.equal(resPartial.droppedCount, 2);
  assert.deepEqual(Array.from(resPartial.next.slice(7), i => i.sourceUrl), ['/1.png', '/2.png']);
});
