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

const restoreMatch = chatSrc.match(
  /const restoreUnacceptedAnswerWaiting = function\(turnRef, target, accepted\) \{[\s\S]*?\n\};/
)
assert.ok(restoreMatch, 'Chat.jsx should define restoreUnacceptedAnswerWaiting')

const ctx = {
  Promise,
  Error,
  Boolean,
  Object,
}
vm.runInNewContext(
  resolverMatch[0] + '\n' + prepareMatch[0] + '\n' + restoreMatch[0] +
    '\nthis._exports = { createAgentConfigResolver, prepareAgentSendTarget, restoreUnacceptedAnswerWaiting };',
  ctx
)
const { createAgentConfigResolver, prepareAgentSendTarget, restoreUnacceptedAnswerWaiting } = ctx._exports

test('answer POST failing before first server event restores waiting turn so retry answers the original turn, not a new message', async () => {
  assert.match(chatSrc, /restoreUnacceptedAnswerWaiting\(agentTurnRef\.current, target, draftCleared\)/)

  const resolver = createAgentConfigResolver(async () => ({ enabled: true, is_admin: false }))
  const turnRef = { turnId: '', waitingTurnId: 'turn_waiting_7' }
  const calls = []
  let attempt = 0

  const runSend = async () => {
    const target = await prepareAgentSendTarget({
      configResolver: resolver,
      currentSessionId: 'v3_sess',
      isLegacyReadonly: false,
      waitingTurnId: turnRef.waitingTurnId,
      createV3Session: async () => ({ id: 'must_not_create' }),
    })
    let accepted = false
    try {
      if (target.mode === 'answer') {
        turnRef.waitingTurnId = ''
        calls.push('answerAgent3:' + target.waitingTurnId)
        attempt += 1
        if (attempt === 1) throw new Error('HTTP 503')
        accepted = true // first server event received
      } else {
        calls.push('sendAgent3Message:' + target.sessionId)
        accepted = true
      }
    } catch (e) {
      restoreUnacceptedAnswerWaiting(turnRef, target, accepted)
      throw e
    }
  }

  await assert.rejects(() => runSend(), /503/)
  assert.equal(turnRef.waitingTurnId, 'turn_waiting_7', 'waiting turn id restored after unaccepted answer')
  await runSend()
  assert.deepEqual(calls, ['answerAgent3:turn_waiting_7', 'answerAgent3:turn_waiting_7'])
  assert.equal(turnRef.waitingTurnId, '', 'accepted answer consumes the waiting id')

  // After the server has accepted (first event seen) a later failure must NOT restore the id
  const ref2 = { turnId: 't', waitingTurnId: '' }
  assert.equal(restoreUnacceptedAnswerWaiting(ref2, { mode: 'answer', waitingTurnId: 'turn_x' }, true), false)
  assert.equal(ref2.waitingTurnId, '')
})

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

test('config gate awaits in-flight config, refuses to fall back to v2 when enabled=false, and never assumes v3 on failure', async () => {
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
    }),
    /network blip/
  )
  assert.equal(resolver.getState().status, 'failed')
  assert.equal(resolver.getState().enabled, false)

  // 2. When backend reports enabled=false, new frontend pauses cleanly instead of writing to v2
  let v3Called = false
  const sendPromise = prepareAgentSendTarget({
    configResolver: resolver,
    currentSessionId: 'stale_v3_id_from_storage',
    isLegacyReadonly: false,
    waitingTurnId: '',
    createV3Session: async () => { v3Called = true; return { id: 'v3_bad' } },
  })
  await Promise.resolve()
  assert.equal(typeof releasePending, 'function')
  assert.equal(v3Called, false)

  releasePending()
  await assert.rejects(() => sendPromise, /暂时不可用/)
  assert.equal(v3Called, false)
})

test('deferred draft clearing waits for first server-confirmed event so 503/409 before acceptance never drops attachments', async () => {
  // Verify Chat.jsx has zero v2 write calls and clears draft only inside onAgentEvent (first confirmed server event)
  assert.doesNotMatch(chatSrc, /createAgent2Session|sendAgent2Message|answerAgent2|cancelAgent2Turn/)
  assert.match(chatSrc, /const deferClearDraft = Boolean\(agentEnabled && selectedWorkflowMode !== 'ai-image'\);/)
  assert.match(chatSrc, /onDraftAccepted: deferClearDraft \? clearDraft : null/)
  assert.match(chatSrc, /var onAgentEvent = function\(ev\) \{[\s\S]*?clearDraftOnce\(\);/)

  // Case A: table-only (empty text) + POST /messages returns 503 before first event -> table stays intact until retry gets turn.started
  const resolverA = createAgentConfigResolver(async () => ({ enabled: true, is_admin: false }))
  let draftA = { text: '', tables: [{ name: '双12铺品.xlsx' }], refImages: [] }
  const clearDraftA = () => { draftA = { text: '', tables: [], refImages: [] } }
  let postAttempts = 0

  const submitDraftA = async () => {
    const target = await prepareAgentSendTarget({
      configResolver: resolverA,
      currentSessionId: 'v3_tbl_1',
      isLegacyReadonly: false,
      waitingTurnId: '',
      createV3Session: async () => ({ id: 'v3_tbl_1' }),
    })
    let cleared = false
    const onEvent = () => {
      if (!cleared) { cleared = true; clearDraftA() }
    }
    postAttempts += 1
    if (postAttempts === 1) {
      throw new Error('HTTP 503 Service Unavailable')
    }
    onEvent({ type: 'turn.started', turn_id: 't1' })
    return target
  }

  await assert.rejects(() => submitDraftA(), /503/)
  assert.equal(draftA.tables.length, 1, 'table-only attachment must remain intact when POST fails before first event')
  assert.equal(draftA.tables[0].name, '双12铺品.xlsx')

  const okA = await submitDraftA()
  assert.equal(okA.sessionId, 'v3_tbl_1')
  assert.equal(draftA.tables.length, 0, 'table draft clears once server emits first event')

  // Case B: image + text + table in legacy read-only chat + createAgent3Session timeout -> all attachments preserved for retry
  const resolverB = createAgentConfigResolver(async () => ({ enabled: true, is_admin: false }))
  let draftB = { text: '帮我核对并出图', tables: [{ name: '价表.xlsx' }], refImages: [{ name: '鞋.png' }] }
  const clearDraftB = () => { draftB = { text: '', tables: [], refImages: [] } }
  let createCalls = 0
  let legacyReadonly = true
  let sessionId = 'v2_legacy_88'
  const submitDraftB = async () => {
    const target = await prepareAgentSendTarget({
      configResolver: resolverB,
      currentSessionId: sessionId,
      isLegacyReadonly: legacyReadonly,
      waitingTurnId: '',
      createV3Session: async () => {
        createCalls += 1
        if (createCalls === 1) throw new Error('create timeout')
        return { id: 'v3_media_2' }
      },
      onPromoteFromLegacy: (newId) => {
        legacyReadonly = false
        sessionId = newId
      },
    })
    clearDraftB()
    return target
  }

  await assert.rejects(() => submitDraftB(), /create timeout/)
  assert.equal(legacyReadonly, true)
  assert.equal(sessionId, 'v2_legacy_88')
  assert.equal(draftB.text, '帮我核对并出图')
  assert.equal(draftB.tables.length, 1)
  assert.equal(draftB.refImages.length, 1)

  const okB = await submitDraftB()
  assert.equal(okB.sessionId, 'v3_media_2')
  assert.equal(legacyReadonly, false)
  assert.equal(draftB.text, '')
  assert.equal(draftB.tables.length, 0)
  assert.equal(draftB.refImages.length, 0)
})

