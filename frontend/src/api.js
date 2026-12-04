// API client — non-module version of src/api.js
(function() {
  const BASE = window.API_BASE || window.location.origin;

  function request(path, init) {
    var nextInit = Object.assign({ credentials: 'include' }, init || {});
    return fetch(BASE + path, nextInit).then(function(resp) {
      if (!resp.ok) {
        if (resp.status === 401 && !path.startsWith('/auth/') && !window.DesignflowConnection) {
          try {
            window.dispatchEvent(new CustomEvent('designflow-auth-required'));
          } catch (e) {}
        }
        return resp.text().then(function(text) {
          throw window.DesignflowFeedback.responseError(resp.status, text);
        });
      }
      return resp.json();
    });
  }

  function characterCardForm(payload) {
    var form = new FormData();
    form.append('name', payload.name || '');
    form.append('description', payload.description || '');
    form.append('gender', payload.gender || '');
    if (payload.avatar) form.append('avatar', payload.avatar);
    if (payload.remove_avatar) form.append('remove_avatar', 'true');
    form.append('is_shared', payload.is_shared ? 'true' : 'false');
    (payload.files || []).forEach(function(file) { form.append('images', file); });
    return form;
  }

  function getTemplateThumbnailUrl(templateId, pageId, fileId, refresh) {
    var qs = 'page_id=' + encodeURIComponent(pageId);
    if (fileId) qs += '&file_id=' + encodeURIComponent(fileId);
    if (refresh) qs += '&refresh=1';
    return BASE + '/templates/' + templateId + '/thumbnail?' + qs;
  }

  function parseTable(file, requiredFields, imageType) {
    var form = new FormData();
    form.append('file', file);
    if (requiredFields && requiredFields.length > 0) {
      form.append('required_fields', requiredFields.join(','));
    }
    if (imageType) form.append('image_type', imageType);
    return fetch(BASE + '/parse-table', { method: 'POST', body: form, credentials: 'include' }).then(function(resp) {
      if (!resp.ok) {
        return resp.text().then(function(text) {
          throw window.DesignflowFeedback.responseError(resp.status, text);
        });
      }
      return resp.json();
    });
  }

  function smartDistribute(file, options) {
    options = options || {};
    var form = new FormData();
    form.append('file', file);
    form.append('mode', options.mode || 'full');
    return fetch(BASE + '/smart-distribute', { method: 'POST', body: form, credentials: 'include' }).then(function(resp) {
      if (!resp.ok) {
        return resp.text().then(function(text) {
          throw window.DesignflowFeedback.responseError(resp.status, text);
        });
      }
      return resp.json();
    });
  }

  window.API = {
    BASE: BASE,
    getCurrentUser: function() {
      return request('/auth/session').then(function(res) { return res.user || null; });
    },
    getMyQuota: function() {
      return request('/auth/quota');
    },
    getLoginUsers: function() {
      return request('/auth/options').then(function(res) { return res.users || []; });
    },
    loginLite: function(username, password) {
      return request('/auth/login-lite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password }),
      }).then(function(res) { return res.user; });
    },
    logout: function() {
      return request('/auth/logout', { method: 'POST' });
    },
    savePreferences: function(patch) {
      return request('/auth/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }).then(function(res) { return res.preferences; });
    },
    saveProfile: function(profile) {
      return request('/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      }).then(function(res) { return res.user; });
    },
    changePassword: function(oldPassword, newPassword) {
      return request('/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
      });
    },
    uploadAvatar: function(file) {
      var form = new FormData();
      form.append('image', file);
      return request('/auth/avatar', { method: 'POST', body: form }).then(function(res) { return res.url; });
    },
    deleteAvatar: function() {
      return request('/auth/avatar', { method: 'DELETE' });
    },
    fetchHealth: function() { return request('/health'); },
    fetchDeepHealth: function() { return request('/health/deep'); },
    fetchTemplates: function(fileId) {
      var qs = fileId ? '?file_id=' + encodeURIComponent(fileId) : '';
      return request('/templates' + qs);
    },
    getTemplateThumbnailUrl: getTemplateThumbnailUrl,
    parseTable: parseTable,
    smartDistribute: smartDistribute,
    createCompose: function(req) {
      return request('/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
    },
    getCompose: function(jobId) { return request('/compose/' + jobId); },
    listComposes: function(limit) { return request('/compose?limit=' + (limit || 20)); },
    listSpecialComposes: function(limit) { return request('/special-compose/history?limit=' + (limit || 20)); },
    detectSpecialMaterials: function(sku) { return request('/special-compose/detect?sku=' + encodeURIComponent(sku || '')); },
    listAiImages: function(limit) { return request('/history/ai-images?limit=' + (limit || 20)); },
    listAiChats: function(limit) { return request('/history/ai-chats?limit=' + (limit || 20)).then(function(res) { return res.sessions || []; }); },
    getAiChat: function(sessionId) { return request('/history/ai-chats/' + encodeURIComponent(sessionId)); },
    retryAiImage: function(jobId, sessionId) {
      return request('/ai-image/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, session_id: sessionId }),
      });
    },
    upscaleImage: function(imageUrl, scale) {
      return request('/ai-image/upscale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: imageUrl, scale: scale || 2 }),
      });
    },
    getAiImageJob: function(jobId) {
      return request('/ai-image/' + encodeURIComponent(jobId));
    },
    publishInspiration: function(payload) {
      // payload: { job_id } 或 { image_url }（用于从历史消息中发布时拿不到 job_id）
      var body = {};
      if (payload && payload.job_id) body.job_id = payload.job_id;
      if (payload && payload.image_url) body.image_url = payload.image_url;
      if (payload && payload.category) body.category = payload.category;
      if (payload && payload.tags) body.tags = payload.tags;
      return request('/inspiration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    },
    unpublishInspiration: function(postId) {
      return request('/inspiration/' + encodeURIComponent(postId), { method: 'DELETE' });
    },
    listInspiration: function(limit, offset, options) {
      var qs = '?limit=' + (limit || 20) + '&offset=' + (offset || 0);
      if (options === true) options = { mine: true };
      options = options || {};
      if (options.mine) qs += '&mine=1';
      if (options.favorite) qs += '&favorite=1';
      if (options.category) qs += '&category=' + encodeURIComponent(options.category);
      if (options.search) qs += '&search=' + encodeURIComponent(options.search);
      return request('/inspiration' + qs).then(function(res) { return res.posts || []; });
    },
    getInspiration: function(postId) {
      return request('/inspiration/' + encodeURIComponent(postId)).then(function(res) { return res.post; });
    },
    favoriteInspiration: function(postId) {
      return request('/inspiration/' + encodeURIComponent(postId) + '/favorite', { method: 'POST' });
    },
    unfavoriteInspiration: function(postId) {
      return request('/inspiration/' + encodeURIComponent(postId) + '/favorite', { method: 'DELETE' });
    },
    describeInspiration: function(postId) {
      return request('/inspiration/' + encodeURIComponent(postId) + '/describe', { method: 'POST' });
    },
    deleteAiChat: function(sessionId) { return request('/history/ai-chats/' + encodeURIComponent(sessionId), { method: 'DELETE' }); },
    listCharacterCards: function() { return request('/character-cards'); },
    createCharacterCard: function(payload) {
      return request('/character-cards', { method: 'POST', body: characterCardForm(payload) }).then(function(res) { return res.card; });
    },
    updateCharacterCard: function(id, payload) {
      var form = characterCardForm(payload);
      form.append('keep_image_ids', JSON.stringify(payload.keep_image_ids || []));
      form.append('version', payload.version);
      return request('/character-cards/' + encodeURIComponent(id), { method: 'PUT', body: form }).then(function(res) { return res.card; });
    },
    deleteCharacterCard: function(id, version) {
      return request('/character-cards/' + encodeURIComponent(id) + '?version=' + encodeURIComponent(version), { method: 'DELETE' });
    },
    listAgentSkills: function() {
      return request('/agent-skills').then(function(res) { return res.skills || []; });
    },
    uploadAgentSkill: function(file, overwrite) {
      var form = new FormData();
      form.append('file', file);
      form.append('overwrite', overwrite ? 'true' : 'false');
      return fetch(BASE + '/agent-skills', { method: 'POST', credentials: 'include', body: form }).then(function(resp) {
        return resp.json().catch(function() { return {}; }).then(function(data) {
          if (resp.ok) return data;
          var err = new Error((data && data.detail) || ('HTTP ' + resp.status));
          err.status = resp.status;
          throw err;
        });
      });
    },
    deleteAgentSkill: function(name) {
      return request('/agent-skills/' + encodeURIComponent(name), { method: 'DELETE' });
    },
    streamSkillPlan: function(skillName, prompt, refImages, handlers) {
      handlers = handlers || {};
      var form = new FormData();
      form.append('prompt', prompt || '');
      if (handlers.characterIds && handlers.characterIds.length) form.append('character_ids', JSON.stringify(handlers.characterIds));
      (refImages || []).slice(0, 3).forEach(function(f) { form.append('image', f); });
      return fetch(BASE + '/agent-skills/' + encodeURIComponent(skillName) + '/plan/stream', {
        method: 'POST',
        credentials: 'include',
        body: form,
      }).then(function(resp) {
        if (!resp.ok) {
          return resp.text().then(function(text) {
            throw window.DesignflowFeedback.responseError(resp.status, text);
          });
        }
        if (!resp.body) throw new Error('SSE body not available');
        var reader = resp.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';

        function dispatchBlock(block) {
          var eventName = 'message';
          var dataLines = [];
          block.split('\n').forEach(function(line) {
            if (!line) return;
            if (line.indexOf('event:') === 0) eventName = line.slice(6).trim();
            if (line.indexOf('data:') === 0) dataLines.push(line.slice(5).trim());
          });
          if (!dataLines.length) return;
          var payloadText = dataLines.join('\n');
          var payload = null;
          try { payload = JSON.parse(payloadText); } catch (e) { payload = { raw: payloadText }; }
          if (handlers.onEvent) handlers.onEvent(eventName, payload);
          if (eventName === 'delta' && handlers.onDelta) handlers.onDelta(payload);
          if (eventName === 'done' && handlers.onDone) handlers.onDone(payload);
          if (eventName === 'error' && handlers.onError) handlers.onError(payload);
        }

        function pump() {
          return reader.read().then(function(result) {
            if (result.done) {
              if (buffer.trim()) dispatchBlock(buffer.trim());
              if (handlers.onClose) handlers.onClose();
              return;
            }
            buffer += decoder.decode(result.value, { stream: true });
            var parts = buffer.split('\n\n');
            buffer = parts.pop() || '';
            parts.forEach(function(part) { dispatchBlock(part.trim()); });
            return pump();
          });
        }

        return pump();
      });
    },
    getImageUrl: function(jobId) { return BASE + '/compose/' + jobId + '/image'; },
    exportGrid: function(jobId, rows, cols) {
      return request('/export/grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, rows: rows, cols: cols }),
      });
    },
    getGridCellUrl: function(jobId, index) {
      return BASE + '/export/grid/' + jobId + '/' + String(index).padStart(2, '0');
    },
    chatWithAI: function(messages, context) {
      return fetch(BASE + '/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messages, context: context || {} }),
      }).then(function(resp) {
        if (!resp.ok) {
          return resp.text().then(function(text) {
            throw window.DesignflowFeedback.responseError(resp.status, text);
          });
        }
        return resp.json();
      }).then(function(data) { return data.reply; });
    },
    clearTemplateCache: function() {
      return fetch(BASE + '/templates/cache', { method: 'DELETE' }).then(r => r.json());
    },
    fetchProducts: function() { return request('/products'); },
    proxyDownloadInspect: function(url) {
      return request('/proxy-download/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url }),
      });
    },
    proxyDownload: function(url, format) {
      return request('/proxy-download/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url, format: format || null }),
      });
    },
    // 新版 Agent（/agent2）。事件流统一交给 onEvent(event)，event = {type, payload, seq, turn_id}
    listAgent2Sessions: function() {
      return request('/agent2/sessions').then(function(res) { return res.sessions || []; });
    },
    createAgent2Session: function() {
      return request('/agent2/sessions', { method: 'POST' });
    },
    getAgent2Session: function(sessionId, afterSeq) {
      return request('/agent2/sessions/' + encodeURIComponent(sessionId) + (afterSeq ? '?after_seq=' + afterSeq : ''));
    },
    deleteAgent2Session: function(sessionId) {
      return request('/agent2/sessions/' + encodeURIComponent(sessionId), { method: 'DELETE' });
    },
    cancelAgent2Turn: function(turnId) {
      return request('/agent2/turns/' + encodeURIComponent(turnId) + '/cancel', { method: 'POST' });
    },
    streamAgent2: function(path, form, onEvent) {
      return fetch(BASE + path, { method: 'POST', credentials: 'include', body: form }).then(function(resp) {
        if (!resp.ok) {
          return resp.text().then(function(text) {
            throw window.DesignflowFeedback.responseError(resp.status, text);
          });
        }
        var reader = resp.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';
        function pump() {
          return reader.read().then(function(r) {
            if (r.done) return;
            buffer += decoder.decode(r.value, { stream: true });
            var blocks = buffer.split('\n\n');
            buffer = blocks.pop();
            blocks.forEach(function(block) {
              var line = block.split('\n').find(function(l) { return l.indexOf('data: ') === 0; });
              if (line) {
                try { onEvent(JSON.parse(line.slice(6))); } catch (e) { console.warn('agent2 event parse failed', e); }
              }
            });
            return pump();
          });
        }
        return pump();
      });
    },
    sendAgent2Message: function(sessionId, message, refImages, onEvent, skill, characterIds, tables) {
      var form = new FormData();
      form.append('message', message || '');
      if (skill) form.append('skill', skill);
      if (characterIds && characterIds.length) form.append('character_ids', JSON.stringify(characterIds));
      (refImages || []).forEach(function(item) { if (item && item.file) form.append('images', item.file); });
      (tables || []).forEach(function(file) { if (file) form.append('files', file); });
      return this.streamAgent2('/agent2/sessions/' + encodeURIComponent(sessionId) + '/messages', form, onEvent);
    },
    answerAgent2: function(turnId, answer, onEvent, refImages, tables) {
      var form = new FormData();
      form.append('answer', answer || '');
      // 回答提问时也可以带图片和表格（例如 Agent 问"请提供铺品表"）
      (refImages || []).forEach(function(item) { if (item && item.file) form.append('images', item.file); });
      (tables || []).forEach(function(file) { if (file) form.append('files', file); });
      return this.streamAgent2('/agent2/turns/' + encodeURIComponent(turnId) + '/answer', form, onEvent);
    },
    // Agent v3（全量使用；v2 仅兼容历史）
    getAgent3Config: function() {
      return request('/agent3/config');
    },
    listAgent3Sessions: function() {
      return request('/agent3/sessions').then(function(res) { return res.sessions || []; });
    },
    createAgent3Session: function() {
      return request('/agent3/sessions', { method: 'POST' });
    },
    getAgent3Session: function(sessionId, afterSeq) {
      return request('/agent3/sessions/' + encodeURIComponent(sessionId) + (afterSeq ? '?after_seq=' + afterSeq : ''));
    },
    deleteAgent3Session: function(sessionId) {
      return request('/agent3/sessions/' + encodeURIComponent(sessionId), { method: 'DELETE' });
    },
    cancelAgent3Turn: function(turnId) {
      return request('/agent3/turns/' + encodeURIComponent(turnId) + '/cancel', { method: 'POST' });
    },
    getAgent3Traces: function(sessionId) {
      return request('/agent3/sessions/' + encodeURIComponent(sessionId) + '/traces');
    },
    sendAgent3Message: function(sessionId, message, refImages, onEvent, skill, characterIds, tables, requestId) {
      var form = new FormData();
      form.append('message', message || '');
      if (requestId) form.append('request_id', requestId);
      if (skill) form.append('skill', skill);
      if (characterIds && characterIds.length) form.append('character_ids', JSON.stringify(characterIds));
      (refImages || []).forEach(function(item) { if (item && item.file) form.append('images', item.file); });
      (tables || []).forEach(function(file) { if (file) form.append('files', file); });
      return this.streamAgent2('/agent3/sessions/' + encodeURIComponent(sessionId) + '/messages', form, onEvent);
    },
    answerAgent3: function(turnId, answer, onEvent, refImages, tables, choicePayload, requestId) {
      var form = new FormData();
      form.append('answer', answer || '');
      if (requestId) form.append('request_id', requestId);
      if (choicePayload) form.append('choice_payload', JSON.stringify(choicePayload));
      (refImages || []).forEach(function(item) { if (item && item.file) form.append('images', item.file); });
      (tables || []).forEach(function(file) { if (file) form.append('files', file); });
      return this.streamAgent2('/agent3/turns/' + encodeURIComponent(turnId) + '/answer', form, onEvent);
    },
    fetchImageTypes: function() {
      return request('/image-types').then(function(res) { return res.types; });
    },
    getAdminStats: function() {
      return request('/admin/stats');
    },
    getAdminOverview: function(hours) {
      var rangeHours = hours == null ? 24 : hours;
      return request('/admin/overview?hours=' + encodeURIComponent(rangeHours));
    },
    getAdminCostCenter: function(options) {
      options = options || {};
      var params = [];
      if (options.hours != null) params.push('hours=' + encodeURIComponent(options.hours));
      if (options.startDate) params.push('start_date=' + encodeURIComponent(options.startDate));
      if (options.endDate) params.push('end_date=' + encodeURIComponent(options.endDate));
      if (options.userId) params.push('user_id=' + encodeURIComponent(options.userId));
      if (options.model) params.push('model=' + encodeURIComponent(options.model));
      if (options.category && options.category !== 'all') params.push('category=' + encodeURIComponent(options.category));
      if (options.granularity) params.push('granularity=' + encodeURIComponent(options.granularity));
      if (options.includeTest) params.push('include_test=true');
      if (options.costMode) params.push('cost_mode=' + encodeURIComponent(options.costMode));
      return request('/admin/cost-center' + (params.length ? '?' + params.join('&') : ''));
    },
    getAdminCostPricing: function() {
      return request('/admin/cost-center/pricing');
    },
    saveAdminCostPricing: function(payload) {
      return request('/admin/cost-center/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
      });
    },
    getAdminServiceProbes: function(service, limit) {
      return request('/admin/service-probes?service=' + encodeURIComponent(service || 'sub2api')
        + '&limit=' + encodeURIComponent(limit || 48));
    },
    acknowledgeAdminStaleAlert: function(fingerprint) {
      return request('/admin/alerts/stale/acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fingerprint: fingerprint }),
      });
    },
    getAdminTasks: function(options) {
      options = options || {};
      var qs = '?limit=' + encodeURIComponent(options.limit || 50)
        + '&offset=' + encodeURIComponent(options.offset || 0);
      if (options.status) qs += '&status=' + encodeURIComponent(options.status);
      if (options.taskType) qs += '&task_type=' + encodeURIComponent(options.taskType);
      if (options.userId) qs += '&user_id=' + encodeURIComponent(options.userId);
      if (options.search) qs += '&search=' + encodeURIComponent(options.search);
      if (options.provider) qs += '&provider=' + encodeURIComponent(options.provider);
      if (options.reference) qs += '&reference=' + encodeURIComponent(options.reference);
      if (options.skill) qs += '&skill=' + encodeURIComponent(options.skill);
      if (options.source) qs += '&source=' + encodeURIComponent(options.source);
      return request('/admin/tasks' + qs);
    },
    getAdminSkills: function() {
      return request('/admin/skills');
    },
    getAdminMemories: function() {
      return request('/admin/memories');
    },
    getAdminSkillDetail: function(userId, name) {
      return request('/admin/skills/' + encodeURIComponent(userId) + '/' + encodeURIComponent(name));
    },
    getAdminTaskDetail: function(taskType, taskId) {
      return request('/admin/tasks/' + encodeURIComponent(taskType) + '/' + encodeURIComponent(taskId));
    },
    getAdminUsers: function(includeTest) {
      return request('/admin/users' + (includeTest ? '?include_test=true' : ''));
    },
    createAdminUser: function(username, role, password, displayName, isTest, dailyCostLimitCny) {
      var payload = {
        username: username,
        role: role,
        password: password,
        display_name: displayName || '',
        is_test: !!isTest,
      };
      if (dailyCostLimitCny !== undefined && dailyCostLimitCny !== null && dailyCostLimitCny !== '') {
        payload.daily_cost_limit_cny = dailyCostLimitCny;
      }
      return request('/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    updateAdminUser: function(userId, updates) {
      return request('/admin/users/' + encodeURIComponent(userId), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    },
    deleteAdminUser: function(userId) {
      return request('/admin/users/' + encodeURIComponent(userId), {
        method: 'DELETE',
      });
    },
    resetAdminUserPassword: function(userId) {
      return request('/admin/users/' + encodeURIComponent(userId) + '/reset-password', {
        method: 'POST',
      });
    },
    getAdminOperations: function(limit, offset, action, userId) {
      var qs = '?limit=' + (limit || 50) + '&offset=' + (offset || 0);
      if (action) qs += '&action=' + encodeURIComponent(action);
      if (userId) qs += '&user_id=' + encodeURIComponent(userId);
      return request('/admin/operations' + qs);
    },
    listQuickPrompts: function() {
      return request('/quick-prompts').then(function(res) { return res.prompts || []; });
    },
    createQuickPrompt: function(data) {
      return request('/quick-prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(function(res) { return res.prompt; });
    },
    updateQuickPrompt: function(id, data) {
      return request('/quick-prompts/' + encodeURIComponent(id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(function(res) { return res.prompt; });
    },
    deleteQuickPrompt: function(id) {
      return request('/quick-prompts/' + encodeURIComponent(id), {
        method: 'DELETE',
      });
    },
    seedDefaultQuickPrompts: function() {
      return request('/quick-prompts/seed-defaults', {
        method: 'POST',
      }).then(function(res) { return res.prompts || []; });
    },
  };
})();
