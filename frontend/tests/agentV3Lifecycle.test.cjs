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

const reconcileMatch = chatSrc.match(
  /const reconcileAgentSubmission = async function\(opts\) \{[\s\S]*?\n\};/
)
assert.ok(reconcileMatch)
const ctx = { Promise, Error, Boolean, Object, Number }
vm.runInNewContext(
  resolverMatch[0] + '\n' + prepareMatch[0] + '\n' + reconcileMatch[0] +
    '\nthis._exports = { createAgentConfigResolver, prepareAgentSendTarget, reconcileAgentSubmission };', ctx
)
const { createAgentConfigResolver, prepareAgentSendTarget, reconcileAgentSubmission } = ctx._exports
const draftMatch = chatSrc.match(/const createDraftAcceptance = function\(draftRef, clear\) \{[\s\S]*?\n\};/)
vm.runInNewContext(draftMatch[0] + '\nthis.createDraftAcceptance = createDraftAcceptance;', ctx)
const { createDraftAcceptance } = ctx
const receipt = { request_id: 'request_a' }

test('lost answer confirmation consults persisted events and never resubmits an accepted answer', async () => {
  const turnRef = { waitingTurnId: '', uncertainSubmission: { sessionId: 's', mode: 'answer', waitingTurnId: 't', afterSeq: 8, requestId: 'request_a' } }
  let clears = 0
  const applied = []
  const opts = {
    turnRef,
    onEvent: ev => applied.push(ev.type),
    onAccepted: () => { clears++ },
    fetchSession: async () => ({ events: [
      { seq: 8, type: 'input.answered', turn_id: 't' }, // previous answer, before this POST
    ], active_turn: { id: 't', status: 'waiting_user' } }),
  }
  assert.equal(await reconcileAgentSubmission(opts), false)
  assert.equal(turnRef.waitingTurnId, 't')
  assert.equal(clears, 0)

  turnRef.uncertainSubmission = { sessionId: 's', mode: 'answer', waitingTurnId: 't', afterSeq: 8, requestId: 'request_a' }
  opts.fetchSession = async () => ({ events: [
    { seq: 9, type: 'input.answered', turn_id: 't', payload: receipt },
    { seq: 10, type: 'turn.finished', turn_id: 't' },
  ], active_turn: null })
  assert.equal(await reconcileAgentSubmission(opts), true)
  assert.equal(turnRef.waitingTurnId, '')
  assert.equal(turnRef.uncertainSubmission, null)
  assert.equal(clears, 1)
})

test('unavailable status or claim without confirmation keeps submission uncertain and blocks another POST', async () => {
  const turnRef = { uncertainSubmission: { sessionId: 's', mode: 'message', afterSeq: 4, requestId: 'request_a' } }
  const pending = turnRef.uncertainSubmission
  const opts = { turnRef, onEvent: () => {}, fetchSession: async () => { throw new Error('offline') } }
  await assert.rejects(() => reconcileAgentSubmission(opts), /offline/)
  assert.equal(turnRef.uncertainSubmission, pending)
  opts.fetchSession = async () => ({ events: [], active_turn: { id: 't', status: 'running' } })
  await assert.rejects(() => reconcileAgentSubmission(opts), /\u65e0\u6cd5\u786e\u8ba4/)
  assert.equal(turnRef.uncertainSubmission, pending)
  opts.fetchSession = async () => ({ events: [{ seq: 5, type: 'turn.started', turn_id: 't', payload: receipt }], active_turn: { id: 't', status: 'running' } })
  assert.equal(await reconcileAgentSubmission(opts), true)
  assert.equal(turnRef.turnId, 't')
})

test('real config API failure stays retryable instead of caching a disabled response', async () => {
  const apiSrc = fs.readFileSync(require.resolve('../src/api.js'), 'utf8')
  let calls = 0
  const window = { location: { origin: 'http://test' } }
  vm.runInNewContext(apiSrc, {
    window,
    fetch: async () => {
      calls++
      if (calls === 1) throw new Error('offline')
      return { ok: true, json: async () => ({ enabled: true, is_admin: false }) }
    },
  })
  const resolver = createAgentConfigResolver(() => window.API.getAgent3Config())
  await assert.rejects(() => resolver.resolve(), /offline/)
  assert.equal(resolver.getState().status, 'failed')
  assert.equal((await resolver.resolve()).enabled, true)
  assert.equal(calls, 2)
})

test('another tab receipt never acknowledges this submission; old receipt never clears an edited draft', async () => {
  const draftRef = { current: ['old answer', { name: 'old.xlsx' }] }
  let clears = 0, currentClears = 0
  const oldClear = createDraftAcceptance(draftRef, () => { clears++ })
  const turnRef = { uncertainSubmission: {
    sessionId: 's', mode: 'message', afterSeq: 7, requestId: 'ours', onAccepted: oldClear,
  } }
  const opts = {
    turnRef, onEvent: () => {}, onAccepted: () => { currentClears++ },
    fetchSession: async () => ({ events: [
      { seq: 8, type: 'turn.started', turn_id: 'other_turn', payload: { text: 'different message', request_id: 'other_tab' } },
    ], active_turn: null }),
  }
  assert.equal(await reconcileAgentSubmission(opts), false)
  assert.equal(clears, 0)
  assert.equal(currentClears, 0)

  turnRef.uncertainSubmission = { sessionId: 's', mode: 'answer', waitingTurnId: 't', afterSeq: 7, requestId: 'ours', onAccepted: oldClear }
  draftRef.current = ['new unsent answer', { name: 'replacement.xlsx' }]
  opts.fetchSession = async () => ({ events: [
    { seq: 8, type: 'input.answered', turn_id: 't', payload: { request_id: 'ours' } },
  ], active_turn: null })
  assert.equal(await reconcileAgentSubmission(opts), true)
  assert.equal(clears, 0, 'original callback is guarded by its draft version')
  assert.equal(currentClears, 0, 'current click callback must not process an old receipt')
  assert.equal(draftRef.current[0], 'new unsent answer')
  assert.equal(draftRef.current[1].name, 'replacement.xlsx')
})

test('actual Chat branch keeps a 409-rejected draft even when another tab starts a turn', async () => {
  const start = chatSrc.indexOf("    if (agentEnabled && aiOptions.workflow !== 'ai-image') {")
  const end = chatSrc.indexOf('    // ── 设为头像', start)
  let clears = 0, reads = 0, posts = 0
  const turnRef = { turnId: '', waitingTurnId: '' }
  const sandbox = {
    Promise, Error, Boolean, Object, Number,
    agentEnabled: true, aiOptions: { onDraftAccepted: () => { clears++ } },
    agentSessionId: 's', agentLegacyReadonly: false, agentV3ConfigLoaded: true,
    agentConfigResolverRef: { current: createAgentConfigResolver(async () => ({ enabled: true })) },
    agentTurnRef: { current: turnRef },
    agentStreamRef: { current: { followToken: 0, cursor: { sessionId: 's', floor: 7 } } },
    refImages: [], text: 'our unsent draft', executionText: 'our unsent draft', activeSkill: '',
    setIsLoading: () => {}, setMessages: () => {}, setAgentV3Available: () => {},
    setAgentV3IsAdmin: () => {}, setAgentV3ConfigLoaded: () => {},
    resetAgentCursor: () => {}, applyAgentEvent: () => false, followAgentTurn: () => {},
    agent2Reduce: () => {}, prepareAgentSendTarget, reconcileAgentSubmission,
    window: { dfError: () => {}, API: {
      sendAgent3Message: async () => { posts++; const err = new Error('busy'); err.httpStatus = 409; throw err },
      getAgent3Session: async () => { reads++; return { events: [{ seq: 8, type: 'turn.started', payload: { request_id: 'other', text: 'other tab message' } }], active_turn: { id: 'other', status: 'running' } } },
    } },
  }
  vm.runInNewContext('this.send = async function() {\n' + chatSrc.slice(start, end) + '\n};', sandbox)
  await sandbox.send()
  assert.equal(posts, 1)
  assert.equal(reads, 0, 'definite rejection skips uncertain-acceptance cleanup')
  assert.equal(clears, 0)
  assert.equal(turnRef.uncertainSubmission, undefined)
})

test('actual Chat send branch reconciles a lost answer response before any second POST', async () => {
  const start = chatSrc.indexOf("    if (agentEnabled && aiOptions.workflow !== 'ai-image') {")
  const end = chatSrc.indexOf('    // ── 设为头像', start)
  assert.ok(start > 0 && end > start)
  let posts = 0, reads = 0, clears = 0
  let online = false, requestId = '', currentClears = 0
  const turnRef = { turnId: '', waitingTurnId: 't' }
  const floor = 7
  const sandbox = {
    Promise, Error, Boolean, Object, Number,
    agentEnabled: true, aiOptions: { onDraftAccepted: () => { clears++ } },
    agentSessionId: 's', agentLegacyReadonly: false, agentV3ConfigLoaded: true,
    agentConfigResolverRef: { current: createAgentConfigResolver(async () => ({ enabled: true })) },
    agentTurnRef: { current: turnRef },
    agentStreamRef: { current: { followToken: 0, cursor: { sessionId: 's', floor } } },
    refImages: [], text: 'yes', executionText: 'yes', activeSkill: '',
    setIsLoading: () => {}, setMessages: () => {}, setAgentV3Available: () => {},
    setAgentV3IsAdmin: () => {}, setAgentV3ConfigLoaded: () => {},
    resetAgentCursor: () => {}, applyAgentEvent: () => false, followAgentTurn: () => {},
    agent2Reduce: () => {},
    prepareAgentSendTarget, reconcileAgentSubmission,
    window: {
      dfError: () => {},
      API: {
        answerAgent3: async (...args) => { requestId = args[6]; posts++; throw new Error('lost response') },
        sendAgent3Message: async () => { posts++; throw new Error('must not start another turn') },
        getAgent3Session: async () => {
          reads++
          if (!online) throw new Error('offline')
          return { events: [{ seq: 8, type: 'input.answered', turn_id: 't', payload: { request_id: requestId } }], active_turn: { id: 't', status: 'running' } }
        },
      },
    },
  }
  vm.runInNewContext('this.send = async function() {\n' + chatSrc.slice(start, end) + '\n};', sandbox)
  await sandbox.send()
  assert.equal(posts, 1)
  assert.equal(clears, 0, 'draft remains until acceptance is proven')
  assert.ok(turnRef.uncertainSubmission)
  sandbox.aiOptions = { onDraftAccepted: () => { currentClears++ } }
  await sandbox.send()
  assert.equal(posts, 1, 'offline lookup blocks another POST')
  online = true
  await sandbox.send()
  assert.equal(posts, 1, 'recovered acceptance follows the original turn without replaying')
  assert.equal(clears, 1)
  assert.equal(currentClears, 0, 'recovering the old receipt must use the original acceptance callback')
  assert.equal(turnRef.waitingTurnId, '')
  assert.equal(turnRef.turnId, 't')
  assert.equal(reads, 3)
})

test('review regressions: empty SSE retries the waiting answer; completed answer clears the old target before the next message', async (t) => {
  const start = chatSrc.indexOf("    if (agentEnabled && aiOptions.workflow !== 'ai-image') {")
  const end = chatSrc.indexOf('    // ── 设为头像', start)
  const apiSrc = fs.readFileSync(require.resolve('../src/api.js'), 'utf8')
  for (const completed of [false, true]) {
    await t.test(completed ? 'server completes before the first frame reaches the client' : 'empty successful SSE ends while server still awaits the answer', async () => {
      const calls = [], applied = []
      let clears = 0, followed = 0
      const turnRef = { turnId: '', waitingTurnId: 'original_turn' }
      const window = { location: { origin: 'http://test' }, dfError: () => {} }
      let postCount = 0, requestId = ''
      const sandbox = {
        Promise, Error, Boolean, Object, Number, FormData, TextDecoder,
        window,
        fetch: async (url, init) => {
          if (init.method === 'POST') {
            requestId = init.body.get('request_id')
            calls.push(url.replace('http://test', ''))
            postCount++
            if (postCount === 1) {
              if (completed) throw new Error('lost first frame')
              // Run the actual API stream reader: a 200 response with no events resolves.
              return new Response('', { status: 200 })
            }
            const event = { seq: 12, type: completed ? 'turn.started' : 'input.answered', turn_id: completed ? 'new_turn' : 'original_turn', payload: { request_id: requestId } }
            return new Response('data: ' + JSON.stringify(event) + '\n\n')
          }
          calls.push('snapshot')
          return { ok: true, json: async () => completed ? {
            events: [
              { seq: 8, type: 'input.answered', turn_id: 'original_turn', payload: { request_id: requestId } },
              { seq: 9, type: 'turn.finished', turn_id: 'original_turn' },
            ], active_turn: null,
          } : { events: [], active_turn: { id: 'original_turn', status: 'waiting_user' } } }
        },
        agentEnabled: true, aiOptions: { onDraftAccepted: () => { clears++ } },
        agentSessionId: 's', agentLegacyReadonly: false, agentV3ConfigLoaded: true,
        agentConfigResolverRef: { current: createAgentConfigResolver(async () => ({ enabled: true })) },
        agentTurnRef: { current: turnRef },
        agentStreamRef: { current: { followToken: 0, cursor: { sessionId: 's', floor: 7 } } },
        refImages: [], text: 'yes', executionText: 'yes', activeSkill: '',
        setIsLoading: () => {}, setMessages: () => {}, setAgentV3Available: () => {},
        setAgentV3IsAdmin: () => {}, setAgentV3ConfigLoaded: () => {},
        resetAgentCursor: () => {}, followAgentTurn: () => { followed++ },
        applyAgentEvent: ev => { applied.push(ev.type); return ev.type === 'turn.finished' },
        agent2Reduce: () => {}, prepareAgentSendTarget, reconcileAgentSubmission,
      }
      vm.runInNewContext(apiSrc + '\nthis.send = async function() {\n' + chatSrc.slice(start, end) + '\n};', sandbox)
      await sandbox.send()
      assert.deepEqual(calls, ['/agent3/turns/original_turn/answer', 'snapshot'], 'one POST followed by a read, never automatic replay')
      assert.equal(turnRef.waitingTurnId, completed ? '' : 'original_turn')
      assert.equal(clears, completed ? 1 : 0)
      assert.equal(turnRef.uncertainSubmission, null)
      if (completed) assert.deepEqual(applied, ['input.answered', 'turn.finished'])
      await sandbox.send()
      assert.equal(calls[2], completed ? '/agent3/sessions/s/messages' : '/agent3/turns/original_turn/answer')
      assert.equal(clears, completed ? 2 : 1)
      assert.equal(postCount, 2, 'only explicit user sends issue POST requests')
      assert.ok(followed > 0)
    })
  }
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
  assert.match(chatSrc, /onDraftAccepted: deferClearDraft \? createDraftAcceptance\(draftVersionRef, clearDraft\) : null/)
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

