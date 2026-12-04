const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { test } = require('node:test')

const chatSrc = fs.readFileSync(require.resolve('../src/Chat.jsx'), 'utf8')

const resolverMatch = chatSrc.match(
  /const createAgentConfigResolver = function\(fetchConfig\) \{[\s\S]*?\n\};/
)
assert.ok(resolverMatch, 'Chat.jsx should define createAgentConfigResolver')

const prepareMatch = chatSrc.match(
  /const prepareAgentSendTarget = async function\(opts\) \{[\s\S]*?\n\};/
)
assert.ok(prepareMatch, 'Chat.jsx should define prepareAgentSendTarget')

const ctx = {
  Promise,
  Error,
  Boolean,
  Object,
}
vm.runInNewContext(
  resolverMatch[0] + '\n' + prepareMatch[0] + '\nthis._exports = { createAgentConfigResolver, prepareAgentSendTarget };',
  ctx
)
const { createAgentConfigResolver, prepareAgentSendTarget } = ctx._exports

test('legacy read-only send: first createAgent3Session timeout preserves legacy state and retry creates fresh v3 session instead of sending old v2 id', async () => {
  const resolver = createAgentConfigResolver(async () => ({ enabled: true, is_admin: false }))

  // Simulated React UI state on a legacy v2 read-only session
  let currentSessionId = 'v2_old_session_123'
  let isLegacyReadonly = true
  let visibleMessages = [{ who: 'user', text: '旧会话历史消息' }]
  let persistedV3Key = ''
  let promotedToasts = 0

  let createAttempts = 0
  const sentToV3 = []
  const createV3Session = async () => {
    createAttempts += 1
    if (createAttempts === 1) {
      throw new Error('Request timeout')
    }
    return { id: 'v3_fresh_session_999' }
  }

  const runSend = async (promptText) => {
    const target = await prepareAgentSendTarget({
      configResolver: resolver,
      currentSessionId,
      isLegacyReadonly,
      waitingTurnId: 'v2_old_waiting_turn',
      createV3Session,
      createV2Session: async () => ({ id: 'v2_should_not_be_called' }),
      onPromoteFromLegacy: (newId) => {
        isLegacyReadonly = false
        currentSessionId = newId
        persistedV3Key = newId
        visibleMessages = []
        promotedToasts += 1
      },
      onNewSessionCreated: (newId) => {
        currentSessionId = newId
        persistedV3Key = newId
      },
    })
    assert.equal(target.mode, 'message')
    assert.equal(target.useV3, true)
    sentToV3.push({ sessionId: target.sessionId, promptText })
    return target
  }

  // Attempt 1: createAgent3Session times out -> must reject AND preserve legacy state untouched
  await assert.rejects(() => runSend('帮我做张新海报'), /timeout/i)
  assert.equal(isLegacyReadonly, true, 'must stay in legacy read-only mode after failed creation')
  assert.equal(currentSessionId, 'v2_old_session_123', 'must keep old session id on screen')
  assert.equal(visibleMessages.length, 1, 'must NOT clear legacy conversation messages on creation failure')
  assert.equal(persistedV3Key, '', 'must NEVER write old v2 id into AGENT3_SESSION_KEY')
  assert.equal(promotedToasts, 0, 'must NOT toast promoted before creation succeeds')
  assert.equal(sentToV3.length, 0)

  // Attempt 2: network recovers -> retry on same page MUST create new v3 session, NEVER reuse old v2 id
  const okTarget = await runSend('帮我做张新海报')
  assert.equal(okTarget.sessionId, 'v3_fresh_session_999')
  assert.equal(okTarget.promotedFromLegacy, true)
  assert.equal(isLegacyReadonly, false)
  assert.equal(currentSessionId, 'v3_fresh_session_999')
  assert.equal(persistedV3Key, 'v3_fresh_session_999')
  assert.equal(promotedToasts, 1)
  assert.deepEqual(sentToV3, [{ sessionId: 'v3_fresh_session_999', promptText: '帮我做张新海报' }])
})

test('config gate awaits in-flight config, never assumes v3 on transient failure, and routes to v2 when enabled=false', async () => {
  let calls = 0
  let releasePending = null
  const resolver = createAgentConfigResolver(() => {
    calls += 1
    if (calls === 1) {
      return Promise.reject(new Error('network blip'))
    }
    return new Promise((resolve) => {
      releasePending = () => resolve({ enabled: false, is_admin: false })
    })
  })

  // 1. Transient config failure must abort send and NOT assume v3 is enabled
  await assert.rejects(
    () => prepareAgentSendTarget({
      configResolver: resolver,
      currentSessionId: '',
      isLegacyReadonly: false,
      waitingTurnId: '',
      createV3Session: async () => { throw new Error('must not create v3 when config failed') },
      createV2Session: async () => ({ id: 'v2_new_1' }),
    }),
    /network blip/
  )
  assert.equal(resolver.getState().status, 'failed')
  assert.equal(resolver.getState().enabled, false)

  // 2. Retry while config is still in-flight: waits for backend confirmation, then downgrades cleanly to v2
  let v3Called = false
  let v2Created = 0
  const sendPromise = prepareAgentSendTarget({
    configResolver: resolver,
    currentSessionId: 'stale_v3_id_from_storage',
    isLegacyReadonly: false,
    waitingTurnId: '',
    getActiveSessionId: (useV3) => (useV3 ? 'stale_v3_id_from_storage' : ''),
    createV3Session: async () => { v3Called = true; return { id: 'v3_bad' } },
    createV2Session: async () => { v2Created += 1; return { id: 'v2_new_1' } },
  })
  // Wait a microtask so fetchConfig is invoked and in-flight
  await Promise.resolve()
  assert.equal(typeof releasePending, 'function')
  assert.equal(v3Called, false)
  assert.equal(v2Created, 0)

  releasePending()
  const target = await sendPromise
  assert.equal(v3Called, false)
  assert.equal(v2Created, 1)
  assert.equal(target.useV3, false)
  assert.equal(target.sessionId, 'v2_new_1')
})
