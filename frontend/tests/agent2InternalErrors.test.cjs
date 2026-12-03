const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { test } = require('node:test')

const chatSrc = fs.readFileSync(require.resolve('../src/Chat.jsx'), 'utf8')

const helperMatch = chatSrc.match(
  /const AGENT2_INTERNAL_TOOL_CODES = [\s\S]*?const AGENT2_STEP_TOOLS = \{[\s\S]*?\};/
)
assert.ok(helperMatch, 'Chat.jsx should define isInternalAgentToolError and AGENT2_STEP_TOOLS')

const reduceMatch = chatSrc.match(
  /const agent2Reduce = function\(msgs, ev\) \{[\s\S]*?\n\};/
)
assert.ok(reduceMatch, 'Chat.jsx should define agent2Reduce')

const ctx = {
  Date,
  Object,
  Array,
  Boolean,
  String,
  window: { API_BASE: 'http://localhost:8000', location: { origin: 'http://localhost:8000' } },
  agent2StripNext: (t) => t || '',
  agent2UploadDisplay: () => ({ refPreviews: [], attachments: [] }),
}
vm.runInNewContext(
  helperMatch[0] + '\n' + reduceMatch[0] + '\nthis._exports = { isInternalAgentToolError, sanitizeAgentToolError, agent2Reduce };',
  ctx
)
const { isInternalAgentToolError, sanitizeAgentToolError, agent2Reduce } = ctx._exports

test('discarding an unpublished draft never deletes an accepted explanation', () => {
  let msgs = agent2Reduce([], { type: 'message.delta', payload: { text: '之前没有按逐图流程执行。' } })
  msgs = agent2Reduce(msgs, { type: 'message.reset', payload: { draft_only: true } })
  assert.equal(msgs[0].text, '之前没有按逐图流程执行。')
  msgs = agent2Reduce(msgs, { type: 'turn.failed', payload: { message: '后续连接中断' } })
  assert.equal(msgs[0].text, '之前没有按逐图流程执行。')
  assert.equal(msgs.length, 2)
})

test('legacy reset and differing final summary never retract a visible reply', () => {
  const events = [
    { type: 'turn.started', payload: { text: '为什么生成了3张？' } },
    { type: 'message.delta', payload: { text: '其中一张是头像返修版，实际是两个镜头。' } },
    { type: 'message.reset', payload: {} },
    { type: 'turn.finished', payload: { text: '其余五个镜头尚未生成。' } },
  ]
  const messages = events.reduce(agent2Reduce, [])
  assert.ok(messages.some(m => m.text === '其中一张是头像返修版，实际是两个镜头。'))
  assert.ok(messages.some(m => m.text === '其余五个镜头尚未生成。'))
  assert.equal(messages.filter(m => m.a2Text).length, 2)
})

test('same final summary closes a reply without duplicating it', () => {
  let messages = agent2Reduce([], { type: 'message.delta', payload: { text: '已保留原图，未返修。' } })
  messages = agent2Reduce(messages, { type: 'turn.finished', payload: { text: '已保留原图，未返修。' } })
  assert.equal(messages.length, 1)
  assert.equal(messages[0].a2Closed, true)
})

test('questions and answers survive hidden preparation errors and terminal failure during replay', () => {
  const events = [{ type: 'turn.started', turn_id: 't', payload: { text: '生成6张', uploads: [] } }]
  for (let i = 0; i < 3; i++) {
    events.push(
      { type: 'tool.started', payload: { call_id: 'prep' + i, tool: 'run_skill_script', args: {} } },
      { type: 'tool.finished', payload: { call_id: 'prep' + i, tool: 'run_skill_script', ok: false, hidden: true, result: { hidden: true } } },
      { type: 'input.required', turn_id: 't', payload: { question: '问题' + i, options: ['继续', '暂停'] } },
      { type: 'input.answered', turn_id: 't', payload: { answer: '回答' + i } },
      { type: 'message.reset', payload: {} },
    )
  }
  events.push({ type: 'turn.failed', payload: { message: '未能执行' } })
  const messages = events.reduce(agent2Reduce, [])
  assert.equal(messages.filter(m => m.a2Ask).length, 3)
  assert.equal(messages.filter(m => m.who === 'user' && /^回答/.test(m.text)).length, 3)
  assert.equal(messages.filter(m => m.a2Ask && m.choices.length).length, 0)
  assert.match(messages[messages.length - 1].text, /未能执行/)
})

test('waiting question remains actionable and a pause acknowledgment appears as ordinary text', () => {
  let messages = agent2Reduce([], { type: 'input.required', turn_id: 't', payload: { question: '继续还是暂停？', options: ['继续', '暂停'] } })
  assert.equal(messages[0].choices.length, 2)
  messages = agent2Reduce(messages, { type: 'input.answered', payload: { answer: '暂停' } })
  messages = agent2Reduce(messages, { type: 'message.delta', payload: { text: '已暂停，原有素材和要求已保留。' } })
  messages = agent2Reduce(messages, { type: 'turn.finished', payload: { text: '已暂停，原有素材和要求已保留。' } })
  assert.equal(messages.filter(m => m.a2Ask).length, 1)
  assert.match(messages[messages.length - 1].text, /^已暂停/)
  assert.equal(messages.some(m => /^出错了/.test(m.text || '')), false)
})

test('后端标记 hidden 的内部预检失败会直接移除该工具卡片并保持思考态', () => {
  let msgs = []
  msgs = agent2Reduce(msgs, { type: 'turn.started', payload: { text: '生成 4 张套图', uploads: [] } })
  msgs = agent2Reduce(msgs, {
    type: 'tool.started',
    payload: { call_id: 'c1', tool: 'generate_image', args: { aspect_ratio: '3:4', group_type: 'set', images: [{}, {}, {}, {}] } },
  })
  assert.equal(msgs.some((m) => m.type === 'agent2-tool' && m.callId === 'c1'), true)

  msgs = agent2Reduce(msgs, {
    type: 'tool.finished',
    payload: { call_id: 'c1', tool: 'generate_image', ok: false, hidden: true, result: { hidden: true }, duration_ms: 14000 },
  })
  assert.equal(msgs.some((m) => m.type === 'agent2-tool' && m.callId === 'c1'), false)
  assert.equal(msgs[msgs.length - 1].type, 'thinking')
})

test('即使收到未脱敏的旧内部报错事件，前端兜底也会隐藏并移除卡片', () => {
  let msgs = []
  msgs = agent2Reduce(msgs, { type: 'tool.started', payload: { call_id: 'c_old', tool: 'generate_image', args: {} } })
  msgs = agent2Reduce(msgs, {
    type: 'tool.finished',
    payload: {
      call_id: 'c_old',
      tool: 'generate_image',
      ok: false,
      result: { error: '提交内容与用户要求不一致，尚未付费提交。只修正明确偏差，不要追问已明确要求。' },
      duration_ms: 14000,
    },
  })
  assert.equal(msgs.some((m) => m.type === 'agent2-tool' && m.callId === 'c_old'), false)
  assert.equal(
    isInternalAgentToolError('load_skill', {
      error: '用户未授权本轮使用该技能。不要加载技能、读取技能文件或脚本',
      code: 'skill_not_authorized',
    }),
    true
  )
})

test('真实上游运行失败仍正常保留给用户查看', () => {
  let msgs = []
  msgs = agent2Reduce(msgs, { type: 'tool.started', payload: { call_id: 'c_real', tool: 'remove_background', args: {} } })
  msgs = agent2Reduce(msgs, {
    type: 'tool.finished',
    payload: {
      call_id: 'c_real',
      tool: 'remove_background',
      ok: false,
      result: { error: '抠图失败：模型未加载' },
      duration_ms: 2100,
    },
  })
  const card = msgs.find((m) => m.type === 'agent2-tool' && m.callId === 'c_real')
  assert.ok(card, 'genuine failure card should remain visible')
  assert.equal(card.status, 'failed')
  assert.equal(card.result.error, '抠图失败：模型未加载')
})

test('带 RuntimeError/OSError 前缀的真实运行异常不会误删卡片，且去掉技术前缀', () => {
  let msgs = []
  msgs = agent2Reduce(msgs, { type: 'tool.started', payload: { call_id: 'c_rt', tool: 'remove_background', args: {} } })
  msgs = agent2Reduce(msgs, {
    type: 'tool.finished',
    payload: {
      call_id: 'c_rt',
      tool: 'remove_background',
      ok: false,
      result: { error: 'RuntimeError: 抠图模型未就绪: 模型文件缺失' },
      duration_ms: 800,
    },
  })
  const card = msgs.find((m) => m.type === 'agent2-tool' && m.callId === 'c_rt')
  assert.ok(card, 'runtime failure card must stay visible to user')
  assert.equal(card.status, 'failed')
  assert.equal(card.result.error, '抠图模型未就绪: 模型文件缺失')
  assert.equal(sanitizeAgentToolError("KeyError: 'foo'"), '处理失败，请稍后重试。')
})
