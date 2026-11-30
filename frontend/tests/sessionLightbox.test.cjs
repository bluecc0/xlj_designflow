const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { test } = require('node:test')

const chatSrc = fs.readFileSync(require.resolve('../src/Chat.jsx'), 'utf8')
const overlaysSrc = fs.readFileSync(require.resolve('../src/Overlays.jsx'), 'utf8')

const helperMatch = chatSrc.match(
  /const AGENT2_STEP_TOOLS = [\s\S]*?function collectSessionLightboxItems[\s\S]*?\n\}/
)
assert.ok(helperMatch, 'Chat.jsx should define groupAgentSteps and collectSessionLightboxItems')

const context = {
  AGENT2_TOOL_LABELS: {
    generate_image: '生成图片',
    outfit_change: 'AI 换装',
    outpaint_image: '扩图',
    find_product_images: '素材库取图',
  },
  window: { API_BASE: 'http://localhost:8000', location: { origin: 'http://localhost:8000' } },
}
vm.runInNewContext(
  helperMatch[0] + '\nthis._exports = { groupAgentSteps, collectSessionLightboxItems };',
  context
)
const { groupAgentSteps, collectSessionLightboxItems } = context._exports

test('收集整个会话中跨轮次的单图、批量图与 Agent 出图并保持会话顺序', () => {
  const messages = [
    { who: 'user', text: '第一轮' },
    {
      who: 'ai',
      type: 'ai-image-generating',
      status: 'done',
      prompt: '海报一',
      imageUrl: '/ai-images/u1/1.png',
      previewUrl: '/ai-images/u1/1_thumb.jpg',
    },
    { who: 'user', text: '第二轮批量' },
    {
      who: 'ai',
      type: 'ai-image-generating',
      status: 'done',
      prompt: '批量海报',
      images: [
        { status: 'done', url: '/ai-images/u1/2a.png', previewUrl: '/ai-images/u1/2a_thumb.jpg' },
        { status: 'failed', error: 'timeout' },
        { status: 'done', url: '/ai-images/u1/2c.png' },
      ],
    },
    {
      who: 'ai',
      type: 'agent2-tool',
      tool: 'load_skill',
      args: { name: 'demo' },
      status: 'done',
    },
    {
      who: 'ai',
      type: 'agent2-tool',
      tool: 'find_product_images',
      args: { sku: 'A001', show: false },
      status: 'done',
      images: [{ url: '/ai-images/u1/hidden.png', label: '隐藏参考' }],
    },
    {
      who: 'ai',
      type: 'agent2-tool',
      tool: 'generate_image',
      status: 'done',
      images: [
        { id: 'img-b', url: '/ai-images/u1/3b.png', label: '第二张', position: 1 },
        { id: 'img-a', url: '/ai-images/u1/3a.png', label: '第一张', position: 0 },
      ],
    },
    {
      who: 'ai',
      type: 'agent2-tool',
      tool: 'outpaint_image',
      status: 'done',
      images: [{ id: 'img-c', url: 'https://cdn.example.com/4.png' }],
    },
  ]

  const grouped = groupAgentSteps(messages)
  const items = collectSessionLightboxItems(grouped, 'http://localhost:8000')

  assert.equal(items.length, 6)
  assert.deepEqual(
    Array.from(items, (x) => ({
      key: x.key,
      src: x.src,
      downloadUrl: x.downloadUrl,
      title: x.title,
    })),
    [
      {
        key: '1:single',
        src: 'http://localhost:8000/ai-images/u1/1_thumb.jpg',
        downloadUrl: 'http://localhost:8000/ai-images/u1/1.png',
        title: '海报一',
      },
      {
        key: '3:batch:0',
        src: 'http://localhost:8000/ai-images/u1/2a_thumb.jpg',
        downloadUrl: 'http://localhost:8000/ai-images/u1/2a.png',
        title: '批量海报',
      },
      {
        key: '3:batch:2',
        src: 'http://localhost:8000/ai-images/u1/2c.png',
        downloadUrl: 'http://localhost:8000/ai-images/u1/2c.png',
        title: '批量海报',
      },
      {
        key: '5:tool:1',
        src: 'http://localhost:8000/ai-images/u1/3a.png',
        downloadUrl: 'http://localhost:8000/ai-images/u1/3a.png',
        title: '第一张',
      },
      {
        key: '5:tool:0',
        src: 'http://localhost:8000/ai-images/u1/3b.png',
        downloadUrl: 'http://localhost:8000/ai-images/u1/3b.png',
        title: '第二张',
      },
      {
        key: '6:tool:0',
        src: 'https://cdn.example.com/4.png',
        downloadUrl: 'https://cdn.example.com/4.png',
        title: '扩图',
      },
    ]
  )
})

test('未完成或失败的生图卡不混入会话图集，重复 URL 仍可通过 entryKey 精确定位', () => {
  const messages = [
    { who: 'ai', type: 'ai-image-generating', status: 'running', prompt: '生成中', imageUrl: '/ai-images/u1/pending.png' },
    { who: 'ai', type: 'ai-image-generating', status: 'done', prompt: '第一版', imageUrl: '/ai-images/u1/same.png' },
    { who: 'ai', type: 'ai-image-generating', status: 'done', prompt: '第二版', imageUrl: '/ai-images/u1/same.png' },
  ]
  const items = collectSessionLightboxItems(groupAgentSteps(messages), 'http://localhost:8000')
  assert.equal(items.length, 2)
  assert.equal(items[0].key, '1:single')
  assert.equal(items[1].key, '2:single')
  assert.equal(items.findIndex((it) => it.key === '2:single'), 1)
})

test('Overlays 支持会话图集增量更新并在打开时记录 openId', () => {
  assert.match(overlaysSrc, /window\.dfUpdateLightboxItems\s*=\s*function/)
  assert.match(overlaysSrc, /openId:\s*\+\+lightboxOpenSeq/)
  assert.match(chatSrc, /window\.dfUpdateLightboxItems\('chat-session',\s*sessionLightboxItems\)/)
})
