// AI chat column: message list (ChatReturned) + composer.
// Rich message types: text, option chips, file cards, action buttons, thinking trace, image results.

// ---------- Sub-components ----------

// 生图失败：用户可读原因
function formatAiImageError(raw, jobId, extras) {
  return window.DesignflowFeedback.message(raw, '图片未能生成，服务暂未提供具体原因，请稍后再试。');
}

// 更新消息补丁：目标带 batchImageIndex 时落到批量卡对应那张图上，否则落到消息本身
function patchMessageOrImage(msgs, target, patch) {
  return msgs.map(function(m) {
    if (m.startedAt !== target.startedAt) return m;
    if (target.batchImageIndex == null || !Array.isArray(m.images)) return Object.assign({}, m, patch);
    return Object.assign({}, m, {
      images: m.images.map(function(im, i) {
        return i === target.batchImageIndex ? Object.assign({}, im, patch) : im;
      }),
    });
  });
}

// 判断是否是「请求根本没到后端应用」类错误（浏览器网络层 / 连接被掐）
function isLikelyUnreachedServerError(err) {
  var name = (err && err.name) || '';
  var msg = String((err && err.message) || err || '');
  if (name === 'AbortError') return true;
  if (err && err.phase === 'network') return true;
  if (err && err.unreached) return true;
  return /Failed to fetch|NetworkError|Load failed|network connection was lost|Internet connection appears to be offline|Could not connect|ECONNREFUSED|ENOTFOUND|ERR_CONNECTION|ERR_NETWORK|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|The request timed out|NS_ERROR_FAILURE|Network request failed/i.test(msg);
}

function isTerminalAiImagePollStatus(status) {
  return [400, 401, 403, 404].includes(Number(status));
}

// 把 fetch/提交异常翻译成用户可读中文（技术细节进反馈包，不堆在主文案）
function classifyAiImageSubmitError(err, meta) {
  return window.DesignflowFeedback.message(err, '暂时无法确认任务是否已提交，请先查看任务记录，避免重复提交。');
}

function newClientRequestId() {
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

var AI_IMAGE_CLIENT_EVENT_KEY = 'designflow.aiImageClientEvents';
var AI_IMAGE_CLIENT_EVENT_MAX = 30;

function readAiImageClientEvents() {
  try {
    var raw = sessionStorage.getItem(AI_IMAGE_CLIENT_EVENT_KEY);
    var list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (_e) {
    return [];
  }
}

function pushAiImageClientEvent(event) {
  var entry = Object.assign({
    ts: new Date().toISOString(),
    online: typeof navigator !== 'undefined' ? navigator.onLine : null,
    href: typeof location !== 'undefined' ? location.href : '',
    apiBase: typeof window !== 'undefined' ? (window.API_BASE || window.location.origin) : '',
    ua: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 160) : '',
  }, event || {});
  try {
    var list = readAiImageClientEvents();
    list.push(entry);
    while (list.length > AI_IMAGE_CLIENT_EVENT_MAX) list.shift();
    sessionStorage.setItem(AI_IMAGE_CLIENT_EVENT_KEY, JSON.stringify(list));
  } catch (_e) {}
  try {
    console.info('[ai-image-event]', entry);
  } catch (_e2) {}
  return entry;
}

// 主请求失败时尽力上报一条轻量事件（主 POST 没到时，这条小 JSON 可能仍能到）
function reportAiImageClientEvent(event) {
  var entry = pushAiImageClientEvent(event);
  var apiBase = (typeof window !== 'undefined' ? (window.API_BASE || window.location.origin) : '') || '';
  var url = String(apiBase).replace(/\/$/, '') + '/ai-image/client-event';
  var body = JSON.stringify(entry);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      var blob = new Blob([body], { type: 'application/json' });
      var ok = navigator.sendBeacon(url, blob);
      if (ok) return entry;
    }
  } catch (_e) {}
  try {
    fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Request-Id': entry.clientRequestId || entry.client || '',
      },
      body: body,
      keepalive: true,
    }).catch(function() {});
  } catch (_e2) {}
  return entry;
}

// POST /ai-image：带 client 请求号、超时、网络失败自动重试 1 次
function postAiImageForm(apiBase, formData, options) {
  options = options || {};
  var maxAttempts = options.maxAttempts == null ? 2 : options.maxAttempts;
  var timeoutMs = options.timeoutMs || 120000;
  var clientRequestId = options.clientRequestId || newClientRequestId();
  var url = String(apiBase || '').replace(/\/$/, '') + '/ai-image';

  var attemptOnce = function(attempt) {
    var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function() {
        try { controller.abort(); } catch (_e) {}
      }, timeoutMs);
    }
    var headers = { 'X-Client-Request-Id': clientRequestId };
    if (attempt > 1) headers['X-Client-Retry'] = String(attempt - 1);

    return fetch(url, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      signal: controller ? controller.signal : undefined,
      headers: headers,
    }).then(function(res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return res.json().catch(function() { return {}; }).then(function(errBody) {
          var detail = errBody && (errBody.detail || errBody.message || errBody.error);
          if (detail && typeof detail === 'object') {
            detail = detail.message || detail.error || JSON.stringify(detail);
          }
          var e = new Error(detail || ('HTTP ' + res.status));
          e.httpStatus = res.status;
          e.phase = 'http';
          e.clientRequestId = clientRequestId;
          e.body = errBody;
          throw e;
        });
      }
      return res.json().then(function(data) {
        if (data && typeof data === 'object') {
          data._clientRequestId = clientRequestId;
        }
        return data;
      }).catch(function(parseErr) {
        var e = new Error((parseErr && parseErr.message) || '响应 JSON 解析失败');
        e.phase = 'parse';
        e.clientRequestId = clientRequestId;
        e.httpStatus = res.status;
        throw e;
      });
    }).catch(function(err) {
      if (timer) clearTimeout(timer);
      // 已经是我们包装过的 HTTP/解析错误：补中文分类后抛出（不重试业务错误）
      if (err && (err.httpStatus || err.phase === 'parse' || err.phase === 'http')) {
        err.clientRequestId = err.clientRequestId || clientRequestId;
        err.attempt = attempt;
        // 502/503/504 可视为瞬时故障，重试 1 次
        if (attempt < maxAttempts && err.httpStatus && [502, 503, 504].indexOf(err.httpStatus) >= 0) {
          console.warn('[ai-image] submit gateway fail, retry', {
            clientRequestId: clientRequestId, attempt: attempt, status: err.httpStatus,
          });
          return new Promise(function(r) { setTimeout(r, 700 + Math.floor(Math.random() * 500)); })
            .then(function() { return attemptOnce(attempt + 1); });
        }
        err.message = classifyAiImageSubmitError(err, {
          apiBase: apiBase,
          clientRequestId: clientRequestId,
          attempt: attempt,
        });
        throw err;
      }
      var wrapped = err instanceof Error ? err : new Error(String(err || '网络错误'));
      if (wrapped.name === 'AbortError') {
        wrapped.phase = 'timeout';
        wrapped.unreached = true;
      } else if (!wrapped.phase) {
        wrapped.phase = 'network';
        wrapped.unreached = isLikelyUnreachedServerError(wrapped);
      }
      wrapped.clientRequestId = clientRequestId;
      wrapped.attempt = attempt;

      // 纯网络失败 / 超时：自动再试 1 次（FormData 可被多次序列化发送）
      if (attempt < maxAttempts && isLikelyUnreachedServerError(wrapped)) {
        console.warn('[ai-image] submit network fail, retry', {
          clientRequestId: clientRequestId,
          attempt: attempt,
          error: wrapped.message,
          apiBase: apiBase,
          online: typeof navigator !== 'undefined' ? navigator.onLine : null,
        });
        return new Promise(function(r) { setTimeout(r, 600 + Math.floor(Math.random() * 400)); })
          .then(function() { return attemptOnce(attempt + 1); });
      }

      wrapped.message = classifyAiImageSubmitError(wrapped, {
        apiBase: apiBase,
        clientRequestId: clientRequestId,
        attempt: attempt,
      });
      throw wrapped;
    });
  };

  return attemptOnce(1);
}

// 生成耗时计时器，支持 0.1s 精度（对齐 beautifului.dev Loading State）
const ChatTimer = ({ startedAt, precise }) => {
  const [elapsedMs, setElapsedMs] = React.useState(Math.max(0, Date.now() - startedAt));
  React.useEffect(() => {
    const interval = precise ? 100 : 1000;
    const id = setInterval(() => setElapsedMs(Math.max(0, Date.now() - startedAt)), interval);
    return () => clearInterval(id);
  }, [startedAt, precise]);
  const totalSec = elapsedMs / 1000;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const text = precise
    ? (m > 0 ? m + 'm ' + s.toFixed(1).padStart(4, '0') + 's' : s.toFixed(1) + 's')
    : (m > 0 ? m + 'm ' + String(Math.floor(s)).padStart(2, '0') + 's' : Math.floor(s) + 's');
  return React.createElement('span', {
    className: 'mono',
    style: { fontSize: 11, color: 'var(--ink-3)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 },
  }, text);
};

// 3×3 Pixel-grid loader（参考 beautifului.dev Loading State）
const PixelGridLoader = ({ large }) => (
  React.createElement('span', {
    className: large ? 'df-pixel-grid is-lg' : 'df-pixel-grid',
    'aria-hidden': 'true',
  }, Array.from({ length: 9 }).map(function(_, idx) {
    return React.createElement('span', { key: idx });
  }))
);

function parseAspectRatioCss(raw) {
  var s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'auto') return '1 / 1';
  var m = s.match(/^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/);
  if (!m) return '1 / 1';
  var w = parseFloat(m[1]), h = parseFloat(m[2]);
  if (!(w > 0 && h > 0)) return '1 / 1';
  // 防止极端细长比例撑爆对话气泡
  var ratio = Math.max(0.56, Math.min(1.85, w / h));
  return ratio.toFixed(3) + ' / 1';
}

// 数学曲线动力学加载图标（10 · 透镜焦散 Lens Caustic / Nephroid）
const MathCurveLoader = ({ size, seed, color }) => {
  var svgRef = React.useRef(null);
  var groupRef = React.useRef(null);
  var pathRef = React.useRef(null);
  var circlesRef = React.useRef([]);
  var numericSeed = Number(seed) || 0;
  var pxSize = Number(size) || 36;
  var TRAILS = 2;
  var PARTICLES_PER_TRAIL = 28;
  var TOTAL_PARTICLES = TRAILS * PARTICLES_PER_TRAIL;

  React.useEffect(function() {
    var svg = svgRef.current;
    var group = groupRef.current;
    var path = pathRef.current;
    if (!svg || !group || !path) return;

    var reduceMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var PATH_STEPS = 160;
    var TRAIL_SPAN = 0.28;
    var DURATION_MS = 4600;
    var PULSE_DURATION_MS = 4600;
    var ROTATION_DURATION_MS = 34000;
    var phaseOffset = (numericSeed * 0.23) % 1;
    var startTime = performance.now();
    var visible = true;
    var raf = 0;

    var samplePoint = function(progress, pulse) {
      var t = progress * Math.PI * 2;
      var k = 0.22 + pulse * 0.14;
      var x = (Math.cos(t) * (1 - k) + k * Math.cos(3 * t)) * 35;
      var y = (Math.sin(t) * (1 + k * 0.5) - k * Math.sin(3 * t)) * 32;
      return { x: 50 + x, y: 50 + y };
    };

    var buildPath = function(pulse) {
      var parts = new Array(PATH_STEPS + 1);
      for (var i = 0; i <= PATH_STEPS; i++) {
        var pt = samplePoint(i / PATH_STEPS, pulse);
        parts[i] = (i === 0 ? 'M ' : 'L ') + pt.x.toFixed(2) + ' ' + pt.y.toFixed(2);
      }
      return parts.join(' ');
    };

    var io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(function(entries) { visible = !entries[0] || entries[0].isIntersecting; }, { rootMargin: '64px' })
      : null;
    if (io) io.observe(svg);

    var renderFrame = function(now) {
      var time = reduceMotion ? 0 : (now - startTime);
      var progress = ((time + phaseOffset * DURATION_MS) % DURATION_MS) / DURATION_MS;
      var pulseProgress = ((time + phaseOffset * PULSE_DURATION_MS) % PULSE_DURATION_MS) / PULSE_DURATION_MS;
      var pulse = (Math.sin(pulseProgress * Math.PI * 2) + 1) / 2;
      var rotation = -(((time + phaseOffset * ROTATION_DURATION_MS) % ROTATION_DURATION_MS) / ROTATION_DURATION_MS) * 360;

      group.setAttribute('transform', 'rotate(' + rotation.toFixed(2) + ' 50 50)');
      path.setAttribute('d', buildPath(pulse));

      for (var tr = 0; tr < TRAILS; tr++) {
        var offset = tr / TRAILS;
        for (var i = 0; i < PARTICLES_PER_TRAIL; i++) {
          var node = circlesRef.current[tr * PARTICLES_PER_TRAIL + i];
          if (!node) continue;
          var tail = i / (PARTICLES_PER_TRAIL - 1);
          var p = (((progress + offset - tail * TRAIL_SPAN) % 1) + 1) % 1;
          var pt = samplePoint(p, pulse);
          var fade = Math.pow(1 - tail, 0.58);
          node.setAttribute('cx', pt.x.toFixed(2));
          node.setAttribute('cy', pt.y.toFixed(2));
          node.setAttribute('r', (0.65 + fade * 1.95).toFixed(2));
          node.setAttribute('opacity', (0.03 + fade * 0.78).toFixed(3));
        }
      }
    };

    renderFrame(startTime);
    if (reduceMotion) {
      return function() { if (io) io.disconnect(); };
    }

    var tick = function(now) {
      raf = window.requestAnimationFrame(tick);
      if (!visible) return;
      renderFrame(now);
    };
    raf = window.requestAnimationFrame(tick);
    return function() {
      window.cancelAnimationFrame(raf);
      if (io) io.disconnect();
    };
  }, [numericSeed]);

  return React.createElement('svg', {
    ref: svgRef,
    width: pxSize,
    height: pxSize,
    viewBox: '0 0 100 100',
    fill: 'none',
    'aria-hidden': 'true',
    style: { color: color || '#94a3b8', display: 'block', flexShrink: 0 },
  },
    React.createElement('g', { ref: groupRef },
      React.createElement('path', {
        ref: pathRef,
        stroke: 'currentColor',
        strokeWidth: 3.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        opacity: 0.09,
      }),
      Array.from({ length: TOTAL_PARTICLES }).map(function(_, i) {
        return React.createElement('circle', {
          key: i,
          ref: function(el) { circlesRef.current[i] = el; },
          fill: 'currentColor',
        });
      })
    )
  );
};

// 动态创意图片占位符（克制柔光 + 数学曲线动力学加载）
const CreativeImagePlaceholder = ({ aspectRatio, compact, seed }) => {
  var cssRatio = parseAspectRatioCss(aspectRatio);
  var idx = Number(seed) || 0;
  var phaseDelay = (-((idx % 5) * 1.65)).toFixed(2) + 's';
  var sweepDelay = (-((idx % 5) * 0.85)).toFixed(2) + 's';
  return React.createElement('div', {
    className: 'df-gen-canvas',
    style: compact
      ? { aspectRatio: cssRatio, minHeight: 104 }
      : { aspectRatio: cssRatio, minHeight: 168, maxHeight: 270 },
  },
    React.createElement('div', { className: 'df-gen-aurora', 'aria-hidden': 'true' },
      React.createElement('span', { className: 'df-gen-orb is-a', style: { animationDelay: phaseDelay } }),
      React.createElement('span', { className: 'df-gen-orb is-b', style: { animationDelay: phaseDelay } }),
      React.createElement('span', { className: 'df-gen-sweep', style: { animationDelay: sweepDelay } })
    ),
    React.createElement('div', { className: 'df-gen-center' },
      React.createElement(MathCurveLoader, { size: compact ? 28 : 34, seed: idx }),
      React.createElement('span', { className: compact ? 'df-gen-label is-compact' : 'df-gen-label' },
        '正在生成',
        React.createElement('span', { className: 'df-pending-dots', 'aria-hidden': 'true' },
          React.createElement('span', null, '.'),
          React.createElement('span', null, '.'),
          React.createElement('span', null, '.')
        )
      )
    )
  );
};

const REVEAL_RETRY_DELAYS = [1000, 3000, 8000];
const REVEAL_LOAD_TIMEOUT = 25000;

function buildRevealRetryUrl(source, attempt, retryNonce) {
  var raw = String(source || '');
  if (!raw || (!attempt && !retryNonce)) return raw;
  if (raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  try {
    var origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost';
    var url = new URL(raw, origin);
    if (url.origin !== origin && !raw.startsWith('/')) return raw;
    url.searchParams.set('_imgRetry', String(attempt) + '-' + String(retryNonce || 0));
    return raw.startsWith('/') && !raw.startsWith('//')
      ? (url.pathname + url.search + url.hash)
      : url.toString();
  } catch (e) {
    return raw;
  }
}

// 真实图片柔焦显影组件：加载前为柔光流光底，onLoad 后平滑清晰显影；失败时有界重试 + 网络恢复自愈 + 可点击重试
const RevealImage = ({ src, alt, aspectRatio, onClick, dragProps, style }) => {
  var _s = React.useState('loading');
  var status = _s[0], setStatus = _s[1];
  var _a = React.useState(0);
  var attempt = _a[0], setAttempt = _a[1];
  var _n = React.useState(0);
  var retryNonce = _n[0], setRetryNonce = _n[1];
  var _v = React.useState(true);
  var showVeil = _v[0], setShowVeil = _v[1];
  var imgRef = React.useRef(null);
  var failRef = React.useRef(function() {});

  React.useEffect(function() {
    setAttempt(0);
    setRetryNonce(0);
    setStatus('loading');
    setShowVeil(true);
  }, [src]);

  React.useEffect(function() {
    var active = true;
    var settled = false;
    var retryTimer = null;
    var img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setStatus('loaded');
      setShowVeil(false);
      return;
    }
    setStatus('loading');
    setShowVeil(true);

    var triggerFail = function() {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (attempt < REVEAL_RETRY_DELAYS.length) {
        retryTimer = setTimeout(function() {
          if (active) setAttempt(function(prev) { return prev + 1; });
        }, REVEAL_RETRY_DELAYS[attempt]);
      } else {
        setShowVeil(false);
        setStatus('failed');
      }
    };

    var timeoutId = setTimeout(triggerFail, REVEAL_LOAD_TIMEOUT);
    failRef.current = triggerFail;

    var handleLoad = function() {
      if (!active || !img || !img.naturalWidth) return;
      settled = true;
      clearTimeout(timeoutId);
      if (retryTimer) clearTimeout(retryTimer);
      setStatus('loaded');
    };

    if (img) {
      img.addEventListener('load', handleLoad);
      img.addEventListener('error', triggerFail);
      if (img.complete) {
        if (img.naturalWidth > 0) handleLoad();
        else triggerFail();
      }
    }

    return function() {
      active = false;
      clearTimeout(timeoutId);
      if (retryTimer) clearTimeout(retryTimer);
      if (img) {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', triggerFail);
      }
    };
  }, [src, attempt, retryNonce]);

  React.useEffect(function() {
    if (status !== 'loaded' || !showVeil) return;
    var timer = setTimeout(function() { setShowVeil(false); }, 560);
    return function() { clearTimeout(timer); };
  }, [status, showVeil]);

  React.useEffect(function() {
    if (typeof window === 'undefined') return;
    var onOnline = function() {
      if (status === 'failed') {
        setAttempt(0);
        setRetryNonce(function(n) { return n + 1; });
      }
    };
    window.addEventListener('online', onOnline);
    return function() { window.removeEventListener('online', onOnline); };
  }, [status]);

  var loaded = status === 'loaded';
  var failed = status === 'failed';
  var effectiveSrc = buildRevealRetryUrl(src, attempt, retryNonce);

  return React.createElement(React.Fragment, null,
    React.createElement('img', Object.assign({}, dragProps || {}, {
      key: String(src || '') + ':' + attempt + ':' + retryNonce,
      ref: imgRef,
      src: effectiveSrc,
      alt: alt,
      className: 'df-reveal-img ' + (loaded ? 'is-loaded' : 'is-loading'),
      onError: function() { failRef.current(); },
      onClick: loaded ? onClick : undefined,
      style: Object.assign({
        display: failed ? 'none' : 'block',
        width: '100%',
        cursor: loaded ? 'zoom-in' : 'default',
        minHeight: loaded ? undefined : 100,
        aspectRatio: loaded ? undefined : parseAspectRatioCss(aspectRatio),
      }, style || {}),
    })),
    !failed && showVeil ? React.createElement('div', {
      className: 'df-gen-aurora' + (loaded ? ' is-fading' : ''),
      'aria-hidden': 'true',
      style: {
        zIndex: 1,
        background: 'linear-gradient(155deg, #f9fafc 0%, #f4f6fa 100%)',
      },
    },
      React.createElement('span', { className: 'df-gen-orb is-a' }),
      React.createElement('span', { className: 'df-gen-orb is-b' })
    ) : null,
    failed ? React.createElement('button', {
      type: 'button',
      title: '图片加载失败，点击重试',
      'aria-label': '图片加载失败，点击重试',
      onClick: function(e) {
        e.stopPropagation();
        setAttempt(0);
        setRetryNonce(function(n) { return n + 1; });
      },
      style: {
        width: '100%',
        minHeight: 108,
        aspectRatio: parseAspectRatioCss(aspectRatio),
        border: '1px solid rgba(15, 23, 42, 0.08)',
        borderRadius: 10,
        background: 'linear-gradient(155deg, #f9fafc 0%, #f3f5f9 100%)',
        color: '#64748b',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        cursor: 'pointer',
        padding: '10px 8px',
      },
    },
      React.createElement(I.refresh, { size: 15, style: { color: '#64748b' } }),
      React.createElement('span', { style: { fontSize: 11, color: '#64748b' } }, '加载失败，点击重试')
    ) : null
  );
};

const Avatar = ({ who, user }) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const username = user ? (user.nickname || user.username || '') : '';
  // 头像地址带版本号，个人设置里换头像后立即生效
  const avatarUrl = user && user.avatar_url ? user.avatar_url : '';
  React.useEffect(function() { setImgFailed(false); }, [avatarUrl]);

  if (who === 'ai') {
    return (
      <div style={{
        width: 22, height: 22, borderRadius: 6, flexShrink: 0,
        background: 'linear-gradient(135deg, var(--ink), oklch(0.3 0.08 275))',
        color: 'white', display: 'grid', placeItems: 'center',
      }}>
        <I.sparkles size={11} stroke={2}/>
      </div>
    );
  }
  return (
    <div style={{
      width: 22, height: 22, borderRadius: 6, flexShrink: 0,
      background: 'oklch(0.82 0.07 200)', color: 'oklch(0.3 0.05 200)',
      fontSize: 10.5, fontWeight: 600,
      display: 'grid', placeItems: 'center',
      overflow: 'hidden',
    }}>
      {avatarUrl && !imgFailed ? (
        <img
          src={avatarUrl}
          alt={username}
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        username ? username[0].toUpperCase() : '我'
      )}
    </div>
  );
};

// continued：紧跟在同一发送者后面的消息，不再重复头像和名字，并收紧上方间距
const Bubble = ({ who, children, meta, user, continued }) => (
  <div className="df-msg-in" style={{
    display: 'flex', gap: 8, alignItems: 'flex-start',
    flexDirection: who === 'user' ? 'row-reverse' : 'row',
    marginTop: continued ? -4 : 0,
  }}>
    {continued ? <div style={{ width: 22, flexShrink: 0 }}/> : <Avatar who={who} user={user}/>}
    <div style={{
      flex: who === 'ai' ? 1 : undefined,
      maxWidth: 'calc(100% - 30px)',
      minWidth: 0,
      display: 'flex', flexDirection: 'column', gap: 4,
      alignItems: who === 'user' ? 'flex-end' : 'flex-start',
    }}>
      {/* 发送者名字和顶部模式名同一写法（例如 Agent），不再用等宽全大写 */}
      {meta && !continued && <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', lineHeight: 1.3 }}>{meta}</div>}
      {children}
    </div>
  </div>
);

// 简易 Markdown → HTML 渲染（支持代码块、引用、分割线、粗体、斜体、行内代码、列表、标题、链接）
const renderMarkdown = (text) => {
  if (!text) return '';
  let html = String(text);
  // 1. 提取 fenced code blocks，避免内部被行内规则误伤
  const codeBlocks = [];
  html = html.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, function(_, lang, code) {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const idx = codeBlocks.push('<pre><code>' + escaped.replace(/\n$/, '') + '</code></pre>') - 1;
    return '\u0000CODEBLOCK' + idx + '\u0000';
  });
  // 2. 行内代码
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  // 3. 粗体与斜体
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // 4. 链接
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  // 5. 块级元素
  html = html.replace(/^---+\s*$/gm, '<hr/>');
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
  html = html.replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>');
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  // 6. 列表包裹
  html = html.replace(/(?:^- .+(?:\n|$))+/gm, function(block) {
    const items = block.trim().split('\n').map(function(line) { return '<li>' + line.replace(/^- /, '') + '</li>'; }).join('');
    return '<ul>' + items + '</ul>';
  });
  html = html.replace(/(?:^\d+\. .+(?:\n|$))+/gm, function(block) {
    const items = block.trim().split('\n').map(function(line) { return '<li>' + line.replace(/^\d+\. /, '') + '</li>'; }).join('');
    return '<ol>' + items + '</ol>';
  });
  // 7. 换行（避免在块级标签紧邻处插多余 <br/>）
  html = html.replace(/\n/g, '<br/>');
  html = html.replace(/(<\/(?:h1|h2|h3|ul|ol|blockquote|pre)>|<hr\/>)<br\/>/g, '$1');
  html = html.replace(/<br\/>(<(?:h1|h2|h3|ul|ol|blockquote|pre|hr))/g, '$1');
  // 8. 还原代码块
  html = html.replace(/\u0000CODEBLOCK(\d+)\u0000/g, function(_, idx) { return codeBlocks[Number(idx)] || ''; });
  return html;
};

const TextBubble = ({ who, children, markdown }) => {
  const content = markdown && who === 'ai' ? renderMarkdown(children) : children;
  const renderUserSkillText = function(value) {
    const raw = String(value || '');
    const match = raw.match(/^(\$[A-Za-z0-9_-]+)(\s+)([\s\S]*)$/);
    if (!match) return raw;
    return React.createElement(React.Fragment, null,
      React.createElement('span', { style: { color: 'oklch(0.76 0.14 265)', fontWeight: 700 } }, match[1]),
      match[2],
      React.createElement('span', null, match[3])
    );
  };
  if (who === 'user') {
    return (
      <div style={{
        fontSize: 13, lineHeight: 1.55,
        padding: '9px 13px', borderRadius: '14px 14px 4px 14px',
        background: 'var(--ink)',
        color: 'white',
        boxShadow: '0 2px 8px rgba(20, 22, 40, 0.10)',
        maxWidth: '100%',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}>
        {renderUserSkillText(content)}
      </div>
    );
  }
  return (
    <div style={{
      fontSize: 13, lineHeight: 1.68,
      padding: '2px 0',
      color: 'var(--ink)',
      maxWidth: '100%',
      wordBreak: 'break-word',
    }}>
      {markdown ? (
        <div className="df-md" dangerouslySetInnerHTML={{ __html: content }}/>
      ) : content}
    </div>
  );
};

const copyTextToClipboard = async (text) => {
  const value = String(text || '');
  if (!value) return false;
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return true;
  }
  const el = document.createElement('textarea');
  el.value = value;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.left = '-9999px';
  document.body.appendChild(el);
  el.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(el);
  return ok;
};

const CopyableTextBubble = ({ who, text, markdown }) => {
  const [hovered, setHovered] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const copyValue = String(text || '');
  const onCopy = React.useCallback(async function(e) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const ok = await copyTextToClipboard(copyValue);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1100);
      }
    } catch (err) {
      console.warn('copy message failed', err);
        window.dfError(err, '浏览器暂时无法复制，请手动选择文字后复制。');
    }
  }, [copyValue]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ maxWidth: '100%', display: 'flex', flexDirection: 'column', alignItems: who === 'user' ? 'flex-end' : 'flex-start', gap: 4 }}
    >
      <TextBubble who={who} markdown={markdown}>{copyValue}</TextBubble>
      {copyValue && (
        <button
          type="button"
          title={copied ? '已复制' : '复制消息'}
          aria-label={copied ? '已复制' : '复制消息'}
          onClick={onCopy}
          style={{
            height: 22,
            width: 22,
            padding: 0,
            borderRadius: 7,
            border: '1px solid var(--line-2)',
            background: who === 'user' ? 'var(--panel)' : 'transparent',
            color: copied ? 'var(--ok-ink)' : 'var(--ink-2)',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
            opacity: hovered || copied ? 1 : 0,
            transform: hovered || copied ? 'translateY(0)' : 'translateY(-2px)',
            pointerEvents: hovered || copied ? 'auto' : 'none',
            boxShadow: 'none',
            transition: 'opacity 120ms ease, transform 120ms ease, color 120ms ease',
            fontSize: 11,
            lineHeight: 1,
          }}
        >
          {copied ? <I.check size={11}/> : <I.copy size={11}/>}
        </button>
      )}
    </div>
  );
};

// 带反馈的复制按钮组件
var CopyButton2 = function(props) {
  var _useState = React.useState(false);
  var copied = _useState[0];
  var setCopied = _useState[1];
  var _errorState = React.useState(false);
  var copyFailed = _errorState[0];
  var setCopyFailed = _errorState[1];
  var value = String(props.jsonStr || '');
  return React.createElement('button', {
    type: 'button',
    disabled: !value,
    onClick: async function(e) {
      e.preventDefault();
      e.stopPropagation();
      try {
        var ok = await copyTextToClipboard(value);
        if (!ok) throw new Error('copy_failed');
        setCopyFailed(false);
        setCopied(true);
        setTimeout(function() { setCopied(false); }, 2000);
      } catch(err) {
        console.warn('copy json failed', err);
        window.dfError(err, '浏览器暂时无法复制，请稍后再试。');
        setCopied(false);
        setCopyFailed(true);
        setTimeout(function() { setCopyFailed(false); }, 2000);
      }
    },
    style: {
      fontSize: 11, padding: '4px 10px', borderRadius: 7, fontWeight: 500,
      background: copyFailed ? 'var(--warn-soft)' : (copied ? 'var(--ok-soft)' : 'var(--ink)'),
      color: copyFailed ? 'var(--warn-ink)' : (copied ? 'var(--ok-ink)' : 'white'),
      border: '1px solid ' + (copyFailed ? 'var(--warn-line)' : (copied ? 'var(--ok-line)' : 'var(--ink)')),
      cursor: value ? 'pointer' : 'default', display: 'inline-flex', alignItems: 'center', gap: 4,
      opacity: value ? 1 : 0.45, flexShrink: 0,
      transition: 'background 160ms ease, color 160ms ease, border-color 160ms ease',
    }
  }, React.createElement(copied ? I.check : I.copy, { size: 10 }), copyFailed ? '复制失败' : (copied ? ('已复制 ' + (props.label || '')) : ('复制 ' + (props.label || 'JSON'))));
};

// 聊天里的图片拖到画布：画布 iframe 同源，按这个类型读出图片地址再自动置入
const CANVAS_IMAGE_DRAG_TYPE = 'application/x-designflow-image';
const canvasDragProps = (url) => url ? {
  draggable: true,
  onDragStart: function(e) {
    try {
      e.dataTransfer.setData(CANVAS_IMAGE_DRAG_TYPE, new URL(url, window.location.origin).toString());
      e.dataTransfer.effectAllowed = 'copy';
    } catch (err) {}
  },
} : {};

const InlineRefStrip = ({ items, compact }) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {items.map((src, idx) => (
        <img
          key={idx}
          src={src}
          alt={'参考图 ' + (idx + 1)}
          {...canvasDragProps(src)}
          style={{
            width: compact ? 44 : 48,
            height: compact ? 44 : 48,
            borderRadius: 6,
            objectFit: 'cover',
            border: '1px solid var(--line-2)',
            background: 'var(--panel)',
          }}
        />
      ))}
    </div>
  );
};

const BriefCard = ({ brief, contract, completeness }) => {
  if (!brief && !contract) return null;
  const rows = [];
  if (contract) {
    const task = contract.task || {};
    const subject = contract.subject || {};
    const composition = contract.composition || {};
    const visualStyle = contract.visualStyle || {};
    const copy = contract.copy || {};
    const mainTitle = copy.mainTitle || {};
    const subtitle = copy.subtitle || {};
    const constraints = contract.constraints || {};
    const acceptance = Array.isArray(contract.acceptanceCriteria) ? contract.acceptanceCriteria : [];
    const channels = Array.isArray(task.channel) ? task.channel.filter(Boolean) : [];
    const palette = Array.isArray(visualStyle.colorPalette) ? visualStyle.colorPalette.filter(Boolean) : [];
    const mustInclude = Array.isArray(constraints.mustInclude) ? constraints.mustInclude.filter(Boolean) : [];
    const avoid = Array.isArray(constraints.avoid) ? constraints.avoid.filter(Boolean) : [];
    if (task.purpose) rows.push(['任务目的', task.purpose]);
    if (subject.description || subject.category) rows.push(['主体内容', subject.description || subject.category]);
    if (composition.aspectRatio) rows.push(['画幅比例', composition.aspectRatio]);
    if (composition.layout) rows.push(['构图方式', composition.layout]);
    if (visualStyle.overall) rows.push(['整体风格', visualStyle.overall]);
    if (visualStyle.backgroundStyle) rows.push(['背景风格', visualStyle.backgroundStyle]);
    if (visualStyle.lighting) rows.push(['光线方向', visualStyle.lighting]);
    if (composition.safeArea) rows.push(['安全线', composition.safeArea]);
    if (mainTitle.text) rows.push(['主标题', mainTitle.text]);
    if (mainTitle.fontStyle) rows.push(['标题字体', mainTitle.fontStyle]);
    if (subtitle.text) rows.push(['副标题', subtitle.text]);
    if (subtitle.fontStyle) rows.push(['副标字体', subtitle.fontStyle]);
    if (channels.length) rows.push(['投放渠道', channels.join(' / ')]);
    if (palette.length) rows.push(['色彩方向', palette.join(' · ')]);
    if (mustInclude.length) rows.push(['必须包含', mustInclude.join(' · ')]);
    if (avoid.length) rows.push(['避免项', avoid.join(' · ')]);
    if (acceptance.length) rows.push(['验收标准', acceptance.join(' · ')]);
  } else {
    if (brief.concept) rows.push(['核心方案', brief.concept]);
    if (Array.isArray(brief.visualElements) && brief.visualElements.length > 0) {
      rows.push(['视觉要素', brief.visualElements.join(' · ')]);
    }
    if (brief.copyText) rows.push(['画面文案', brief.copyText]);
    if (brief.subtitleText) rows.push(['副标题', brief.subtitleText]);
    if (brief.aspectRatio) rows.push(['画幅比例', brief.aspectRatio]);
    if (brief.style) rows.push(['风格', brief.style]);
    if (brief.mood) rows.push(['氛围', brief.mood]);
    if (brief.colorDirection) rows.push(['色彩方向', brief.colorDirection]);
  }

  const score = completeness && typeof completeness.score === 'number' ? completeness.score : null;
  const isConfirmed = brief && brief.confirmedByUser;

  return (
    <div style={{
      borderRadius: 10, padding: 12, width: '100%',
      background: isConfirmed ? 'var(--accent-soft)' : 'var(--panel)',
      border: '1px solid ' + (isConfirmed ? 'var(--accent)' : 'var(--line-2)'),
      transition: 'background 200ms, border-color 200ms',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <I.sparkles size={12} style={{ color: 'var(--accent)' }}/>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>
            创意方案 Brief
          </span>
          {isConfirmed && (
            <span style={{
              fontSize: 11, padding: '1px 6px', borderRadius: 99,
              background: 'var(--accent)', color: '#fff', fontWeight: 500,
            }}>已确认</span>
          )}
        </div>
        {score !== null && (
          <span className="mono" style={{
            fontSize: 11, color: 'var(--ink-3)',
            padding: '2px 6px', borderRadius: 4, background: 'var(--panel-2)',
          }}>
            完整度 {score}/100
          </span>
        )}
      </div>
      <div style={{
        display: 'grid', gridTemplateColumns: 'auto 1fr',
        gap: '6px 12px', fontSize: 12,
      }}>
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <span className="mono" style={{
              color: 'var(--ink-3)', fontSize: 11,
              textTransform: 'uppercase', letterSpacing: '0.05em',
              alignSelf: 'flex-start', paddingTop: 2, whiteSpace: 'nowrap',
            }}>{k}</span>
            <span style={{ color: 'var(--ink)', lineHeight: 1.5 }}>{v}</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

// ---------- ThinkingBlock（Agent 思考过程折叠展示）----------

const ThinkingBlock = ({ text }) => {
  var _s = React.useState(false);
  var open = _s[0]; var setOpen = _s[1];
  if (!text || !text.trim()) return null;
  var charCount = text.trim().length;
  return (
    <div className="df-disclosure" style={{ marginBottom: 6, maxWidth: '100%' }}>
      <button
        type="button"
        className="df-disclosure-btn"
        onClick={function() { setOpen(!open); }}
        aria-expanded={open}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 180ms ease', flexShrink: 0 }}>
          <path d="m9 18 6-6-6-6"/>
        </svg>
        <I.sparkles size={11} style={{ color: 'var(--ink-3)', flexShrink: 0 }}/>
        <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-2)' }}>思考过程</span>
        <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)' }}>{charCount} 字</span>
      </button>
      {open && (
        <div style={{
          padding: '9px 12px 10px', fontSize: 12, lineHeight: 1.62,
          color: 'var(--ink-2)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          maxHeight: 220, overflowY: 'auto',
          borderTop: '1px solid var(--line-2)',
          background: 'var(--panel)',
        }}>
          {text}
        </div>
      )}
    </div>
  );
};

const PromptTraceBlock = ({ title, text, autoCollapse }) => {
  var _s = React.useState(!autoCollapse);
  var open = _s[0]; var setOpen = _s[1];
  const userToggledRef = React.useRef(false);
  const bodyRef = React.useRef(null);
  React.useEffect(function() {
    if (autoCollapse && !userToggledRef.current) setOpen(false);
  }, [autoCollapse]);
  React.useEffect(function() {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [text, open]);
  if (!text || !String(text).trim()) return null;
  let parsed = null;
  try { parsed = JSON.parse(String(text)); } catch (e) { parsed = null; }
  const steps = parsed && Array.isArray(parsed.steps) ? parsed.steps : [];
  const rules = parsed && Array.isArray(parsed.applied_rules) ? parsed.applied_rules : [];
  const finalPrompt = parsed && parsed.final_prompt ? String(parsed.final_prompt) : String(text);
  const negativePrompt = parsed && parsed.negative_prompt ? String(parsed.negative_prompt) : '';
  return (
    <div className="df-disclosure" style={{ marginBottom: 4, maxWidth: '100%' }}>
      <button
        type="button"
        className="df-disclosure-btn"
        onClick={function() { userToggledRef.current = true; setOpen(!open); }}
        aria-expanded={open}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 180ms ease', flexShrink: 0 }}>
          <path d="m9 18 6-6-6-6"/>
        </svg>
        <I.wand size={11} style={{ color: 'var(--accent)', flexShrink: 0 }}/>
        <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-2)' }}>{title || '生图 Prompt'}</span>
        {steps.length > 0 && (
          <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)' }}>{steps.length} 步</span>
        )}
      </button>
      {open && (
        <div ref={bodyRef} style={{
          padding: '10px 12px', fontSize: 12, lineHeight: 1.6,
          color: 'var(--ink-2)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          maxHeight: 240, overflowY: 'auto',
          borderTop: '1px solid var(--line-2)',
          background: 'var(--panel)',
        }}>
          {parsed ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {steps.length > 0 ? <div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>解读步骤</div>
                {steps.map(function(step, idx) {
                  return <div key={idx} style={{ display: 'flex', gap: 7, padding: '2px 0' }}>
                    <span className="mono" style={{ color: 'var(--accent)', minWidth: 14, fontSize: 11 }}>{idx + 1}</span>
                    <span>{step}</span>
                  </div>;
                })}
              </div> : null}
              {rules.length > 0 ? <div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>采用规则</div>
                {rules.map(function(rule, idx) {
                  return <div key={idx} style={{ padding: '2px 0' }}>· {rule}</div>;
                })}
              </div> : null}
              <div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>最终传递给生图</div>
                <div style={{ padding: '7px 9px', borderRadius: 7, background: 'var(--panel-2)', border: '1px solid var(--line-2)', color: 'var(--ink)' }}>{finalPrompt}</div>
              </div>
              {negativePrompt ? <div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>避免</div>
                <div>{negativePrompt}</div>
              </div> : null}
            </div>
          ) : String(text)}
        </div>
      )}
    </div>
  );
};

const getThinkingPreview = (message) => {
  return String(message || '').trim() || '正在连接 Agent...';
};

// ---------- LogBox（极简可折叠进度日志）----------

const LogBox = ({ logs, running }) => {
  const listRef = React.useRef(null);
  const prevRunningRef = React.useRef(Boolean(running));
  const [open, setOpen] = React.useState(Boolean(running));

  React.useEffect(() => {
    if (prevRunningRef.current && !running) {
      setOpen(false);
    } else if (!prevRunningRef.current && running) {
      setOpen(true);
    }
    prevRunningRef.current = Boolean(running);
  }, [running]);

  React.useEffect(() => {
    // 只滚动日志框自身，不带动外层对话列表
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, logs && logs.length]);

  const visibleLogs = (logs || []).filter(log => !/失败|error|Traceback|HTTP|路由|轮询|上游|provider|API.?Key|[A-Z]+_[A-Z_]{3,}/i.test(String(log)));
  if (!visibleLogs.length) return null;
  const latestRaw = String(visibleLogs[visibleLogs.length - 1] || '');
  const latestDisplay = (latestRaw.includes('/') && (latestRaw.includes('.png') || latestRaw.includes('.py') || latestRaw.includes('\\')))
    ? latestRaw.split(/[/\\]/).pop()
    : latestRaw;

  return (
    <div className="df-disclosure" style={{ maxWidth: '100%' }}>
      <button
        type="button"
        className="df-disclosure-btn"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 180ms ease', flexShrink: 0 }}>
          <path d="m9 18 6-6-6-6"/>
        </svg>
        <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-2)', flexShrink: 0 }}>进度日志</span>
        {!open && latestDisplay && (
          <span style={{ fontSize: 11, color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {latestDisplay}
          </span>
        )}
        <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', flexShrink: 0 }}>
          {visibleLogs.length} 步
        </span>
      </button>
      {open && (
        <div
          ref={listRef}
          style={{
            maxHeight: 150, overflowY: 'auto', padding: '6px 0',
            borderTop: '1px solid var(--line-2)',
            background: 'var(--panel)',
          }}
        >
          {visibleLogs.map((log, i) => {
            const isError = log.includes('失败') || log.includes('Error') || log.includes('error');
            const isOk = log.includes('完成') || log.includes('就绪') || log.includes('保存') || log.trim().startsWith('✓');
            const isPath = log.includes('/') && (log.includes('.png') || log.includes('.py') || log.includes('\\'));
            const display = isPath ? log.split(/[/\\]/).pop() : log;
            return (
              <div key={i} style={{
                padding: '2.5px 11px',
                fontSize: 11.5,
                lineHeight: 1.5,
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                color: isError ? 'var(--warn-ink)' : isOk ? 'var(--ink-2)' : 'var(--ink-3)',
                display: 'flex', gap: 7, alignItems: 'baseline',
              }}>
                <span style={{ color: isError ? 'var(--warn-ink)' : isOk ? 'var(--ok-ink)' : 'var(--ink-3)', flexShrink: 0 }}>›</span>
                <span style={{ wordBreak: 'break-word' }}>{display}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ---------- States ----------

const GREETINGS = [
  { title: '今天想设计点什么？', sub: '上传产品图、参考图、品牌素材，或者直接输入描述。' },
  { title: '想要生成一张海报吗？', sub: '使用 GPT Image 2.6，直接描述你想要的画面。' },
  { title: '需要编辑图像？', sub: '使用 Nano Banana Pro，上传图片后描述修改需求。' },
  { title: '来合成特殊品吧', sub: '在功能里选择「特殊品」，输入货号和文案即可一键合成。' },
  { title: '忘了怎么用？', sub: '在功能里选择「问答」，直接提问就能找到答案。' },
];

const pickGreeting = () => GREETINGS[Math.floor(Math.random() * GREETINGS.length)];

// 欢迎页的技能列表：普通模式和 Agent 模式共用
const WelcomeSkills = ({ agentSkills, onPickSkill, onUploadSkill, onDeleteSkill, skillUploading }) => {
  const skillFileRef = React.useRef(null);
  const [hoverSkill, setHoverSkill] = React.useState('');
  return (
    <div style={{ width: '100%', maxWidth: 300, display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
        <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>技能</span>
        {onUploadSkill && (
          <button
            type="button"
            onClick={() => { if (skillFileRef.current) skillFileRef.current.click(); }}
            disabled={skillUploading}
            title="上传技能：包含 SKILL.md 的 .zip / .skill，或单个 .md 文件"
            aria-label="上传技能"
            style={{ width: 20, height: 20, padding: 0, display: 'grid', placeItems: 'center', borderRadius: 5, color: 'var(--ink-3)', cursor: skillUploading ? 'default' : 'pointer' }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--panel-2)'; e.currentTarget.style.color = 'var(--ink)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--ink-3)'; }}
          ><I.plus size={13}/></button>
        )}
        <input
          ref={skillFileRef}
          type="file"
          accept=".zip,.skill,.md"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files && e.target.files[0];
            e.target.value = '';
            if (file && onUploadSkill) onUploadSkill(file);
          }}
        />
      </div>
      {(agentSkills || []).map((skill) => (
        <div
          key={skill.name}
          style={{ position: 'relative' }}
          onMouseEnter={() => setHoverSkill(skill.name)}
          onMouseLeave={() => setHoverSkill('')}
        >
          <button
            type="button"
            onClick={() => onPickSkill(skill)}
            title={skill.summary || skill.description || skill.title || skill.name}
            style={{
              width: '100%',
              display: 'flex', alignItems: 'center', gap: 9, padding: '9px 11px', borderRadius: 10,
              background: hoverSkill === skill.name ? 'var(--panel-2)' : 'var(--panel)',
              border: '1px solid ' + (hoverSkill === skill.name ? 'var(--line)' : 'var(--line-2)'), textAlign: 'left',
              fontSize: 12, lineHeight: 1.5, color: 'var(--ink)', transition: 'border-color 120ms, background 120ms',
              paddingRight: skill.scope === 'user' ? 34 : 11,
            }}
          >
            <span style={{ color: 'var(--ink-3)', display: 'inline-flex', flexShrink: 0 }}><I.wand size={13}/></span>
            {/* 名称过长时省略，"我的"标签始终留在卡片内；描述排在名称之后，先被压缩 */}
            <span style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{skill.title || skill.name}</span>
            {skill.scope === 'user' && <span style={{ fontSize: 10, color: 'var(--ink-3)', border: '1px solid var(--line-2)', borderRadius: 4, padding: '0 4px', flexShrink: 0 }}>我的</span>}
            {(skill.summary || (skill.scope === 'user' && skill.description)) && <span style={{ flex: '1 1 0', color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{skill.summary || skill.description}</span>}
          </button>
          {skill.scope === 'user' && onDeleteSkill && hoverSkill === skill.name && (
            <button
              type="button"
              onClick={() => onDeleteSkill(skill)}
              title="删除技能"
              aria-label={'删除技能 ' + (skill.title || skill.name)}
              style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center', borderRadius: 5, color: 'var(--ink-3)', cursor: 'pointer' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'var(--panel)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--ink-3)'; e.currentTarget.style.background = 'transparent'; }}
            ><I.trash size={12}/></button>
          )}
        </div>
      ))}
      {skillUploading && (
        <div style={{ padding: '9px 11px', borderRadius: 10, border: '1px dashed var(--line-2)', fontSize: 12, color: 'var(--ink-3)' }}>正在添加技能…</div>
      )}
    </div>
  );
};

// Agent 欢迎语：按时段、星期挑一句，带上用户名
const pickAgentGreeting = function(name, now) {
  var h = now.getHours(), day = now.getDay();
  var hi = h < 5 ? '夜深了' : h < 9 ? '早上好' : h < 12 ? '上午好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  var pool = ['今天有什么想法', hi + '，今天有什么目标', hi + '，想做点什么图'];
  if (h < 5 || h >= 22) pool = ['夜深了，还在忙吗', '这么晚还在做图，辛苦了'];
  else if (h >= 12 && h < 14) pool.push('中午好，吃过饭了吗');
  else if (h >= 18) pool.push('晚上好，今天辛苦了');
  if (day === 1 && h < 12) pool.push('新的一周，今天有什么目标');
  if (day === 5 && h >= 14 && h < 22) pool.push('周五了，做完这张就轻松了');
  if ((day === 0 || day === 6) && h >= 5 && h < 22) pool.push('周末还在忙，辛苦了');
  var line = pool[Math.floor(Math.random() * pool.length)];
  return name ? line + '，' + name : line;
};

const AgentWelcome = ({ skillProps, user }) => {
  // Agent 模式专属欢迎页 —— 简约版
  var name = user ? String(user.nickname || user.username || '').trim() : '';
  var title = React.useMemo(function() { return pickAgentGreeting(name, new Date()); }, [name]);
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 13,
          background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.32 0.1 275) 100%)',
          color: 'white', display: 'grid', placeItems: 'center',
          boxShadow: '0 10px 24px rgba(20, 22, 40, 0.16), 0 0 0 4px oklch(0.55 0.22 275 / 0.08)',
        }}>
          <I.sparkles size={19} stroke={1.8}/>
        </div>
        <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--ink)', textAlign: 'center' }}>
          {title}
        </div>
        {skillProps && skillProps.onPickSkill ? <WelcomeSkills {...skillProps}/> : null}
      </div>
    </div>
  );
};

const AGENT2_INTERNAL_TOOL_CODES = {
  submission_rejected: true,
  submission_needs_confirmation: true,
  skill_not_authorized: true,
  internal_validation: true,
};
const AGENT2_INTERNAL_ERROR_RE = /尚未付费提交|尚未提交生图|尚未提交|请勿超量付费|不要追问|不得跳过|不要跳过|不要反复|请修正|请保留.{0,12}修正|请按.{0,14}修正|请重新核对|请重试核对|先不要核对|回复一句已收到|请向用户询问|问用户哪张|把它的\s*ID\s*填进|请使用对话里出现过的图片\s*ID|不得保存错误偏好|不要加载技能|未授权本轮使用该技能|请先抠图（remove_background）|请按模型分批生成|自动返修|已达到技能返修上限|技能参考图不能放在|这一轮要用技能参考图|技能套图每张输出|带编号的参考图必须保持|遗漏本轮用户明确指定的参考图|参考图\s*ID\s*重复|提示词引用了|这一轮指定了人物|返修对象或参考图不匹配|本轮只明确指定了一张参考图|参考图职责预检|提交内容与用户要求不一致|提交内容核对未得到有效结果|参考图用途需要用户确认|默认生图模型已被用户记忆禁用|所有可用生图模型均已被用户记忆禁用|用户明确指定\s+\w+=|用户指定的模型是|用户要求\s*\d+\s*张，本轮已提交|参数不是合法的\s*JSON|没有名为\s+.+\s+的工具|一次只能提一个问题|images\s*不能为空|一次最多生成|本轮最多生成|最多对照\s*\d+\s*张|只能是\s+|仅适用于\s+Seedream|Seedream\s*5\.5\s*仅支持|需要要核对的图片|请给出目标比例|颜色\s+.+\s+无法识别|原图已经是这个比例|需要服装图片|服装图最多|不是表格，也不是用户上传的表格截图|文件不存在或不在技能目录内|不是技能目录里的图片|记忆中的模型与用户|\b(?:reference_image_ids|reference_roles|repair_of|aspect_ratio|expand_percent|image_ids|remove_background|use_skill_image|generate_image|ask_user|img_[a-zA-Z0-9_]+)\b/i;
const AGENT2_PY_EXCEPTION_RE = /^([A-Z][A-Za-z0-9_]*(?:Error|Exception))\s*:\s*/;
const AGENT2_BUG_EXCEPTION_KINDS = {
  KeyError: true, AttributeError: true, TypeError: true, IndexError: true,
  NameError: true, UnboundLocalError: true, ZeroDivisionError: true,
};

function sanitizeAgentToolError(message) {
  var text = String(message || '').trim();
  if (!text) return '';
  var m = text.match(AGENT2_PY_EXCEPTION_RE);
  var body = m ? text.slice(m[0].length).trim() : text;
  if (!body || !/[\u4e00-\u9fff]/.test(body)) {
    return '处理失败，请稍后重试。';
  }
  return body;
}

// 判断工具报错是否属于仅给模型看的内部预检/参数校验/策略提示（前端同样兜底隐藏，真实运行异常保留并去掉技术前缀）
function isInternalAgentToolError(tool, result) {
  if (!result || typeof result !== 'object') return false;
  if ((Array.isArray(result.images) && result.images.length) ||
      (Array.isArray(result.files) && result.files.length) ||
      result.zip_url) {
    return false;
  }
  var isStepTool = Boolean(AGENT2_STEP_TOOLS[tool]);
  if (!isStepTool && Array.isArray(result.failed) && result.failed.length) return false;
  if (result.hidden === true || result.internal === true) return true;
  if (result.submitted === false) return true;
  if (result.code && AGENT2_INTERNAL_TOOL_CODES[result.code]) return true;
  if (result.clarification) return true;
  if (isStepTool && (result.error || (Array.isArray(result.failed) && result.failed.length))) return true;
  var err = String(result.error || '').trim();
  if (!err) return false;
  var body = err.replace(AGENT2_PY_EXCEPTION_RE, '').trim();
  return AGENT2_INTERNAL_ERROR_RE.test(body);
}

// 准备类工具（加载技能、读资料、运行脚本、看图、记忆）连续出现时合并成一张步骤卡，避免一步占一行
const AGENT2_STEP_TOOLS = { analyze_image: true, load_skill: true, plan_skill: true, plan_workflow: true, read_skill_file: true, use_skill_image: true, run_skill_script: true, remember: true,
  list_shared_folder: true, read_table: true };
const groupAgentSteps = function(messages) {
  var out = [];
  messages.forEach(function(m) {
    var last = out[out.length - 1];
    // 只作参考、不展示的素材库取图也是准备步骤；但已产出成品图/文件的卡片（例如 run_skill_script 拼版）不折叠，保证对话与灯箱可见
    var hiddenFetch = (m.tool === 'find_product_images' || m.tool === 'use_shared_images') && m.args && m.args.show === false;
    var hasDeliverableMedia = (Array.isArray(m.images) && m.images.length > 0) ||
      (Array.isArray(m.files) && m.files.length > 0) ||
      (m.result && ((Array.isArray(m.result.images) && m.result.images.length > 0) ||
                    (Array.isArray(m.result.files) && m.result.files.length > 0)));
    if (m.type === 'agent2-tool' && (hiddenFetch || (AGENT2_STEP_TOOLS[m.tool] && !hasDeliverableMedia))) {
      if (last && last.type === 'agent2-steps') { last.steps.push(m); return; }
      out.push({ who: 'ai', meta: 'Agent', type: 'agent2-steps', steps: [m] });
      return;
    }
    out.push(m);
  });
  return out.map(function(g) { return g.type === 'agent2-steps' && g.steps.length === 1 ? g.steps[0] : g; });
};

const agent2StepLabel = function(m) {
  var args = m.args || {};
  if (m.tool === 'remember') return ({ add: '记住', update: '更新记忆', 'delete': '删除记忆' }[args.action] || '记忆');
  return AGENT2_TOOL_LABELS[m.tool] || m.tool;
};

// 收集当前会话所有已展示图片（单张生图、批量生图、Agent 工具出图），按会话视觉顺序供 Lightbox 左右切换
function collectSessionLightboxItems(groupedMessages, apiBase) {
  var items = [];
  var base = typeof apiBase === 'string'
    ? apiBase
    : ((typeof window !== 'undefined' && (window.API_BASE || (window.location && window.location.origin))) || '');
  var absUrl = function(u) {
    if (!u) return '';
    return u.charAt(0) === '/' ? (base + u) : u;
  };
  (groupedMessages || []).forEach(function(m, msgIdx) {
    if (!m) return;
    if (m.type === 'ai-image-generating') {
      var batchImages = Array.isArray(m.images) && m.images.length > 0 ? m.images : null;
      if (batchImages) {
        batchImages.forEach(function(im, bi) {
          if (!im || im.status !== 'done' || !im.url) return;
          var full = absUrl(im.url);
          var shown = absUrl(im.previewUrl || im.url);
          items.push({
            key: msgIdx + ':batch:' + bi,
            src: shown || full,
            downloadUrl: full,
            title: m.prompt || '',
          });
        });
      } else if (m.status === 'done' && m.imageUrl) {
        var full = absUrl(m.imageUrl);
        var shown = absUrl(m.previewUrl || m.imagePreviewUrl || m.imageUrl);
        items.push({
          key: msgIdx + ':single',
          src: shown || full,
          downloadUrl: full,
          title: m.prompt || '',
        });
      }
      return;
    }
    if (m.type === 'agent2-tool') {
      var toolImages = Array.isArray(m.images) ? m.images : [];
      if (!toolImages.length) return;
      var label = agent2StepLabel(m);
      toolImages
        .map(function(im, ii) {
          return { im: im, ii: ii, order: im && im.position != null ? im.position : ii };
        })
        .filter(function(entry) { return entry.im && entry.im.url; })
        .sort(function(a, b) { return a.order - b.order || a.ii - b.ii; })
        .forEach(function(entry) {
          var u = absUrl(entry.im.url);
          items.push({
            key: msgIdx + ':tool:' + entry.ii,
            src: u,
            downloadUrl: u,
            title: entry.im.label || label,
          });
        });
    }
  });
  return items;
}

const agent2StepDetail = function(m) {
  var args = m.args || {};
  if (m.tool === 'read_skill_file' || m.tool === 'run_skill_script') return args.name || '';
  if (m.tool === 'use_skill_image' || m.tool === 'use_shared_images') {
    var countText = (args.paths || []).length + ' 张';
    return m.tool === 'use_skill_image' && args.name ? (args.name + ' · ' + countText) : countText;
  }
  if (m.tool === 'remember') return args.content || '';
  if (m.tool === 'find_product_images') return (args.sku || '') + ' · 仅作参考';
  if (m.tool === 'list_shared_folder') return args.path || '';
  if (m.tool === 'read_table') {
    var src = String(args.source || '').trim();
    return /^img_[a-zA-Z0-9_]+$/i.test(src) ? '上传的表格截图' : src;
  }
  return args.name || '';
};

const agent2StepDot = function(status, small) {
  if (status === 'running') return <PixelGridLoader/>;
  var boxSize = small ? 13 : 15;
  var iconSize = small ? 8.5 : 9.5;
  if (status === 'failed') {
    return (
      <span style={{ width: boxSize, height: boxSize, borderRadius: 99, background: 'var(--warn-soft)', color: 'var(--warn-ink)', display: 'grid', placeItems: 'center', fontSize: small ? 9 : 10, fontWeight: 700, lineHeight: 1, flexShrink: 0 }}>!</span>
    );
  }
  if (status === 'stopped') {
    return (
      <span style={{ width: boxSize, height: boxSize, borderRadius: 99, background: 'var(--panel-2)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <span style={{ width: 5, height: 5, borderRadius: 1, background: 'var(--ink-3)' }}/>
      </span>
    );
  }
  return (
    <span style={{ width: boxSize, height: boxSize, borderRadius: 99, background: 'var(--ok-soft)', color: 'var(--ok-ink)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <I.check size={iconSize} stroke={2.6}/>
    </span>
  );
};

const AgentStepsCard = ({ steps }) => {
  const [open, setOpen] = React.useState(false);
  var running = steps.some(function(s) { return s.status === 'running'; });
  var failed = steps.some(function(s) { return s.status === 'failed'; });
  var status = running ? 'running' : failed ? 'failed' : steps[steps.length - 1].status;
  // 按出现顺序统计同类步骤：加载技能 · 读取技能资料 ×4 · 看图 ×3
  var counts = [];
  steps.forEach(function(s) {
    var label = agent2StepLabel(s);
    var hit = counts.find(function(c) { return c.label === label; });
    if (hit) hit.n += 1; else counts.push({ label: label, n: 1 });
  });
  var summary = counts.map(function(c) { return c.label + (c.n > 1 ? ' ×' + c.n : ''); }).join(' · ');
  var totalMs = steps.reduce(function(sum, s) { return sum + (s.durationMs || 0); }, 0);
  var seconds = totalMs ? Math.max(1, Math.round(totalMs / 1000)) : 0;
  var firstStartedAt = steps[0] && steps[0].startedAt;
  var Chevron = open ? I.chevronDown : I.chevronRight;
  return (
    <div className="df-step-inline" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 9px', maxWidth: '100%', boxSizing: 'border-box' }}>
      <button type="button" onClick={function() { setOpen(!open); }} aria-expanded={open} style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', color: 'inherit' }}>
        {agent2StepDot(status, false)}
        <span className={running ? 'df-shimmer-text' : undefined} style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-2)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summary}</span>
        {running && firstStartedAt ? <span style={{ marginLeft: 'auto', flexShrink: 0 }}><ChatTimer startedAt={firstStartedAt} precise/></span> : null}
        {seconds && !running ? <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', flexShrink: 0 }}>{seconds}s</span> : null}
        <span style={{ marginLeft: (running && firstStartedAt) || (seconds && !running) ? 2 : 'auto', color: 'var(--ink-3)', display: 'inline-flex', flexShrink: 0 }}><Chevron size={12}/></span>
      </button>
      {open ? (
        <div className="df-step-rail" style={{ paddingTop: 2, paddingBottom: 2 }}>
          {steps.map(function(s) {
            var detail = agent2StepDetail(s);
            var secs = s.durationMs ? Math.max(1, Math.round(s.durationMs / 1000)) : 0;
            var error = s.status === 'failed' && s.result && s.result.error && !isInternalAgentToolError(s.tool, s.result) ? sanitizeAgentToolError(s.result.error) : '';
            return (
              <div key={s.callId} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  {agent2StepDot(s.status, true)}
                  <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink-2)', flexShrink: 0 }}>{agent2StepLabel(s)}</span>
                  {detail ? <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{detail}</span> : null}
                  {secs ? <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', flexShrink: 0 }}>{secs}s</span> : null}
                </div>
                {error ? <div style={{ fontSize: 11, color: 'var(--warn-ink)', background: 'var(--warn-soft)', border: '1px solid var(--warn-line)', borderRadius: 6, padding: '5px 8px', lineHeight: 1.45, wordBreak: 'break-word' }}>{error}</div> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

// Agent 调用工具的过程卡片：媒体型工具无外框、单图撑满宽、统一精致状态图标与文件行
const AgentToolCard = ({ m, msgIdx, openImage }) => {
  var running = m.status === 'running';
  var result = m.result || {};
  var images = m.images || [];
  // 卡片里用了多个模型，或用的不是默认模型时，标出每张实际请求的模型（来自任务记录，不是模型写的名称）
  var imageModels = images.map(function(im) { return im.model || ''; }).filter(Boolean);
  var showModel = imageModels.some(function(x) { return x !== imageModels[0] || x !== 'gpt-image-2.6'; });
  // 工具结果里的文件优先；等待超时后由后台补回的文件来自 artifact.created 事件
  var files = (Array.isArray(result.files) && result.files.length) ? result.files : (m.files || []);
  var layerCount = result.layer_count || (files[0] && files[0].layer_count) || 0;
  var args = m.args || {};
  var label = m.tool === 'remember'
    ? ({ add: '记住', update: '更新记忆', 'delete': '删除记忆' }[args.action] || '记忆')
    : (AGENT2_TOOL_LABELS[m.tool] || m.tool);
  var summary = '';
  var priceCounts = null;
  if (m.tool === 'generate_image') {
    var count = (args.images || []).length;
    summary = (args.aspect_ratio && args.aspect_ratio !== 'auto' ? args.aspect_ratio : '')
      + (args.group_type === 'set' ? ' · 套图' : args.group_type === 'variant' ? ' · 多方案' : '');
    summary = summary.replace(/^ · /, '');
  } else if (m.tool === 'check_prices') {
    priceCounts = result.counts || null;
  } else if (m.tool === 'special_compose') {
    summary = [args.sku, args.name].filter(Boolean).join(' · ');
  } else if (m.tool === 'load_skill' || m.tool === 'read_skill_file' || m.tool === 'use_skill_image' || m.tool === 'run_skill_script') {
    summary = args.name || '';
  } else if (m.tool === 'remember') {
    summary = args.content || '';
  }
  var compact = m.tool === 'analyze_image' || m.tool === 'load_skill' || m.tool === 'read_skill_file' || m.tool === 'use_skill_image' || m.tool === 'run_skill_script' || m.tool === 'remember';
  var AGENT2_SINGLE_IMAGE_TOOLS = {
    outfit_change: true, outpaint_image: true, upscale_image: true,
    remove_background: true, fill_background: true, special_compose: true,
  };
  var doneIdx = {};
  images.forEach(function(im) { doneIdx[im.position || 0] = true; });
  var pendingSlots = [];
  if (running && m.tool === 'generate_image') {
    var reqImages = Array.isArray(args.images) && args.images.length > 0 ? args.images : [{}];
    reqImages.forEach(function(item, idx) {
      if (!doneIdx[idx]) pendingSlots.push({ idx: idx, label: (item && item.label) || '', progress: (m.progress || {})[idx] || 0 });
    });
  } else if (running && AGENT2_SINGLE_IMAGE_TOOLS[m.tool] && images.length === 0) {
    pendingSlots.push({ idx: 0, label: label, progress: (m.progress || {})[0] || 0 });
  }
  var totalMediaSlots = images.length + pendingSlots.length;
  var isMediaTool = m.tool === 'generate_image' || AGENT2_SINGLE_IMAGE_TOOLS[m.tool] || totalMediaSlots > 0;
  var isSingleMedia = totalMediaSlots === 1;
  var failedItems = Array.isArray(result.failed) ? result.failed : [];
  var seconds = m.durationMs ? Math.max(1, Math.round(m.durationMs / 1000)) : 0;
  var genCount = m.tool === 'generate_image' ? ((args.images || []).length || images.length) : 0;

  return (
    <div
      className={isMediaTool ? undefined : 'df-step-inline'}
      style={isMediaTool ? {
        display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2, width: '100%',
      } : {
        display: 'flex', flexDirection: 'column', gap: 7, padding: compact ? '6px 9px' : '8px 10px',
        width: compact ? 'auto' : '100%', maxWidth: '100%', boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
        {agent2StepDot(m.status, false)}
        <span className={running ? 'df-shimmer-text' : undefined} style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)', flexShrink: 0 }}>{label}</span>
        {summary ? <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summary}</span> : null}
        {genCount > 1 ? <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '0 5px', borderRadius: 4, flexShrink: 0 }}>×{genCount}</span> : null}
        {running && m.startedAt ? <span style={{ marginLeft: 'auto', flexShrink: 0 }}><ChatTimer startedAt={m.startedAt} precise/></span> : null}
        {!running && seconds ? <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '1px 5px', borderRadius: 5, flexShrink: 0 }}>{seconds}s</span> : null}
        {m.status === 'stopped' ? <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink-3)', flexShrink: 0 }}>已停止</span> : null}
        {m.recovered ? <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink-3)', flexShrink: 0 }}>服务恢复后补回</span> : null}
      </div>
      {running && m.log ? <div style={{ fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.45 }}>{m.log}</div> : null}
      {priceCounts ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          <span className="df-metric-chip">核对 {result.checked || 0}</span>
          <span className={'df-metric-chip ' + ((priceCounts['不一致'] || 0) > 0 ? 'is-danger' : 'is-ok')}>
            不一致 {priceCounts['不一致'] || 0}
          </span>
          {priceCounts['文案待确认'] ? <span className="df-metric-chip is-warn">文案待确认 {priceCounts['文案待确认']}</span> : null}
          {priceCounts['未识别'] ? <span className="df-metric-chip is-warn">待人工看 {priceCounts['未识别']}</span> : null}
        </div>
      ) : null}
      {totalMediaSlots > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: isSingleMedia ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
          {images.map(function(im, ii) {
            var src = agent2AbsUrl(im.url);
            return (
              <div key={im.id || im.url} style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, order: im.position != null ? im.position : ii }}>
                <div className="df-media-wrap">
                  <RevealImage
                    src={src}
                    alt={im.label || label}
                    aspectRatio={args.aspect_ratio}
                    dragProps={canvasDragProps(src)}
                    onClick={function() {
                      var items = images.map(function(x) { var u = agent2AbsUrl(x.url); return { src: u, downloadUrl: u, title: x.label || label }; });
                      openImage(src, src, im.label || label, items, ii, msgIdx + ':tool:' + ii);
                    }}
                  />
                  <div className="df-media-overlay">
                    <a href={src} download title="下载原图" aria-label="下载原图" className="df-media-icon-btn" onClick={function(e) { e.stopPropagation(); }}>
                      <I.download size={12}/>
                    </a>
                  </div>
                </div>
                {(function() {
                  var modelName = showModel && im.model ? (AGENT2_MODEL_NAMES[im.model] || im.model) : '';
                  var text = [im.label, modelName && !(im.label || '').includes(modelName) ? modelName : ''].filter(Boolean).join(' · ');
                  return text ? <span title={modelName ? '实际使用模型：' + modelName : undefined} style={{ fontSize: 11, color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span> : null;
                })()}
              </div>
            );
          })}
          {pendingSlots.map(function(slot) {
            return (
              <div key={'p' + slot.idx} style={{ order: slot.idx }}>
                <CreativeImagePlaceholder
                  compact={!isSingleMedia}
                  aspectRatio={args.aspect_ratio}
                  startedAt={isSingleMedia ? m.startedAt : undefined}
                  seed={slot.idx}
                />
              </div>
            );
          })}
        </div>
      ) : null}
      {m.status === 'failed' && result.error && !isInternalAgentToolError(m.tool, result) ? (
        <div style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--warn-line)', background: 'var(--warn-soft)', fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, wordBreak: 'break-word' }}>{sanitizeAgentToolError(result.error)}</div>
      ) : null}
      {!AGENT2_STEP_TOOLS[m.tool] && failedItems.map(function(f, fi) {
        return <div key={'f' + fi} style={{ fontSize: 11, color: 'var(--warn-ink)', background: 'var(--warn-soft)', borderRadius: 6, padding: '5px 8px', lineHeight: 1.45 }}>{(f.label || ('第 ' + ((f.index || 0) + 1) + ' 张')) + ' 失败：' + sanitizeAgentToolError(f.error || '')}</div>;
      })}
      {m.status === 'done' && Array.isArray(result.warnings) && result.warnings.length > 0 ? (
        <div style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--warn-line)', background: 'var(--warn-soft)', fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {result.warnings.map(function(w, wi) { return <div key={'w' + wi}>{w}</div>; })}
        </div>
      ) : null}
      {files.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {files.map(function(f) {
            return (
              <a key={f.id || f.url} href={agent2AbsUrl(f.url)} download className="df-file-row">
                <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <I.file size={13}/>
                </span>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name || '结果文件'}</span>
                  {layerCount ? <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>{layerCount} 个图层</span> : null}
                </div>
                <span style={{ color: 'var(--ink-3)', display: 'inline-flex', padding: 4, flexShrink: 0 }} title="下载">
                  <I.download size={13}/>
                </span>
              </a>
            );
          })}
        </div>
      ) : null}
      {result.zip_url ? (
        <a href={agent2AbsUrl(result.zip_url)} className="df-file-row">
          <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <I.download size={13}/>
          </span>
          <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', flex: 1 }}>打包下载全部结果</span>
          <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>ZIP</span>
        </a>
      ) : null}
    </div>
  );
};

const ChatReturned = ({ messages, template, onCompose, isGenerating, user, greetingKey, onQuickReply, agentEnabled, onPublishInspiration, onUnpublishInspiration, onRetry, onEditResend, agentSkills, onPickSkill, onUploadSkill, onDeleteSkill, skillUploading }) => {
  const scrollRef = React.useRef(null);
  const contentRef = React.useRef(null);
  const stickRef = React.useRef(true);
  const prevLenRef = React.useRef(messages.length);
  const [hasUnseen, setHasUnseen] = React.useState(false);
  const greeting = React.useMemo(() => pickGreeting(), [greetingKey]);

  const scrollToBottom = React.useCallback((smooth) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // 仅当用户本来就停在底部附近时才跟随新内容；往上翻阅时不打扰，改为提示「有新消息」
  React.useEffect(() => {
    const prevLen = prevLenRef.current;
    prevLenRef.current = messages.length;
    const last = messages[messages.length - 1];
    if (messages.length < prevLen || (messages.length > prevLen && last && last.who === 'user')) {
      stickRef.current = true;
    }
    if (stickRef.current) {
      setHasUnseen(false);
      scrollToBottom(messages.length > prevLen);
    } else if (messages.length > prevLen) {
      setHasUnseen(true);
    }
  }, [messages, scrollToBottom]);

  // 图片加载、日志展开等会改变高度但不改 messages，用 ResizeObserver 跟随
  React.useEffect(() => {
    if (!contentRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { if (stickRef.current) scrollToBottom(false); });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, [scrollToBottom]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickRef.current = nearBottom;
    if (nearBottom) setHasUnseen(false);
  };

  // 重试规则：单张且已有任务编号的卡片可随时按原任务重试；
  // 没有任务编号或批量的卡片只能重新提交，仅当它是最后一张生图卡（上下文未变）时允许
  let lastAiCardIdx = -1;
  messages.forEach((msg, idx) => { if (msg.type === 'ai-image-generating') lastAiCardIdx = idx; });
  const canRetryCard = (msg, idx) => {
    if (!msg.retryArgs) return false;
    if (/无法确认|图片已生成|仍在处理|任务可能|暂未完整保存/.test(formatAiImageError(msg.error))) return false;
    const isBatch = Array.isArray(msg.images) && msg.images.length > 0;
    if (msg.jobId && !isBatch) return true;
    return idx === lastAiCardIdx;
  };

  const groupedMessages = React.useMemo(function() {
    return groupAgentSteps(messages);
  }, [messages]);

  const sessionLightboxItems = React.useMemo(function() {
    return collectSessionLightboxItems(groupedMessages);
  }, [groupedMessages]);

  React.useEffect(function() {
    if (typeof window.dfUpdateLightboxItems === 'function') {
      window.dfUpdateLightboxItems('chat-session', sessionLightboxItems);
    }
  }, [sessionLightboxItems]);

  // 同一会话中的所有已生成图片在弹窗里都可左右切换；未命中时回退到传入的批次或单图
  const openImage = (src, full, title, items, index, entryKey) => {
    var gallery = sessionLightboxItems;
    var startIndex = entryKey ? gallery.findIndex(function(it) { return it.key === entryKey; }) : -1;
    if (startIndex < 0 && (full || src)) {
      var target = agent2AbsUrl(full || src);
      startIndex = gallery.findIndex(function(it) { return it.downloadUrl === target || it.src === target; });
    }
    if (startIndex >= 0 && gallery.length > 0) {
      window.dfOpenLightbox({
        src: gallery[startIndex].src,
        downloadUrl: gallery[startIndex].downloadUrl,
        title: gallery[startIndex].title,
        items: gallery,
        index: startIndex,
        source: 'chat-session',
      });
      return;
    }
    window.dfOpenLightbox({ src: src || full, downloadUrl: full, title: title, items: items, index: index });
  };

  return (
    <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
    <div ref={scrollRef} onScroll={handleScroll} style={{ flex: 1, overflowY: 'auto', padding: '12px 12px 14px', display: 'flex', flexDirection: 'column' }}>
    <div ref={contentRef} style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {messages.length === 0 ? (
        // Agent 模式用专属欢迎页，否则随机轮播
        agentEnabled ? <AgentWelcome user={user} skillProps={{ agentSkills, onPickSkill, onUploadSkill, onDeleteSkill, skillUploading }}/> : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 13,
              background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.32 0.1 275) 100%)',
              color: 'white', display: 'grid', placeItems: 'center',
              boxShadow: '0 10px 24px rgba(20, 22, 40, 0.16), 0 0 0 4px oklch(0.55 0.22 275 / 0.08)',
            }}>
              <I.sparkles size={19} stroke={1.8}/>
            </div>
            <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--ink)' }}>{greeting.title}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', textAlign: 'center', maxWidth: 260, lineHeight: 1.55 }}>
              {greeting.sub}
            </div>
            {onPickSkill && (
              <WelcomeSkills agentSkills={agentSkills} onPickSkill={onPickSkill} onUploadSkill={onUploadSkill} onDeleteSkill={onDeleteSkill} skillUploading={skillUploading}/>
            )}
          </div>
        )
      ) : (
        groupedMessages.map((m, i, list) => (
          <Bubble key={m.type === 'agent2-steps' ? 'steps-' + m.steps[0].callId : i} who={m.who} meta={m.type === 'ai-image-generating' ? null : m.meta} user={user}
            continued={i > 0 && m.meta === 'Agent' && list[i - 1].who === 'ai' && list[i - 1].meta === 'Agent'}>
            {m.type === 'ai-image-generating' ? (() => {
            const fmtSecs = s => { const mm = Math.floor(s/60), ss = s%60; return mm > 0 ? mm+'m '+String(ss).padStart(2,'0')+'s' : ss+'s'; };
            const promptPayload = m.promptPayload || null;
            const promptInstruction = promptPayload && promptPayload.instruction ? promptPayload.instruction : (promptPayload && promptPayload.positive ? promptPayload.positive : m.prompt);
            const promptNegative = promptPayload && promptPayload.negative ? promptPayload.negative : '';
            const promptParams = promptPayload && promptPayload.parameters ? promptPayload.parameters : null;
            const promptConstraints = promptPayload && promptPayload.constraints ? promptPayload.constraints : null;
            const promptReasoning = promptPayload && promptPayload.reasoningForUser ? promptPayload.reasoningForUser : '';
            const resolvedPromptText = m.resolvedPrompt || '';
            const promptTraceText = m.promptTrace || '';
            const showPromptTrace = promptTraceText || (resolvedPromptText && resolvedPromptText !== m.prompt);
            const fullImageUrl = m.imageUrl || '';
            const displayImageUrlRaw = m.previewUrl || m.imagePreviewUrl || m.imageUrl || '';
            const displayImageUrl = displayImageUrlRaw && displayImageUrlRaw.startsWith('/')
              ? ((window.API_BASE || window.location.origin) + displayImageUrlRaw)
              : displayImageUrlRaw;
            const batchImages = Array.isArray(m.images) && m.images.length > 0 ? m.images : null;
            const batchOkCount = batchImages ? batchImages.filter(function(im) { return im.status === 'done' && (im.url || im.previewUrl); }).length : 0;
            const isRunningCard = m.status !== 'done' && m.status !== 'failed';
            const runningStatusText = m.status === 'skill-planning' ? '执行 Skill · $' + m.activeSkill
              : m.status === 'skill-parsed' ? '提交生图'
              : m.status === 'queued' ? '提交中'
              : m.activeSkill && !m.promptTrace && (m.progress || 0) < 20 ? '整理 Prompt'
              : (m.progress || 0) < 20 ? '处理中'
              : (m.progress || 0) < 90 ? '生成中'
              : '下载结果';
            const totalCount = batchImages ? batchImages.length : (Number(m.batchCount) > 1 ? Number(m.batchCount) : 0);
            return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2, width: '100%' } },
              React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 } },
                m.status === 'done'
                  ? React.createElement('span', { style: { width: 15, height: 15, borderRadius: 99, background: 'var(--ok-soft)', color: 'var(--ok-ink)', display: 'grid', placeItems: 'center', flexShrink: 0 } }, React.createElement(I.check, { size: 9.5, stroke: 2.6 }))
                  : m.status === 'failed'
                    ? React.createElement('span', { style: { width: 15, height: 15, borderRadius: 99, background: 'var(--warn-soft)', color: 'var(--warn-ink)', display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 700, lineHeight: 1, flexShrink: 0 } }, '!')
                    : React.createElement(PixelGridLoader, null),
                React.createElement('span', { className: isRunningCard ? 'df-shimmer-text' : undefined, style: { fontSize: 12, fontWeight: 600, color: 'var(--ink)', flexShrink: 0 } },
                  m.status === 'done' ? (batchImages && batchOkCount < batchImages.length ? '生图完成（' + batchOkCount + '/' + batchImages.length + '）' : '生图完成')
                  : m.status === 'failed' ? '生图失败'
                  : runningStatusText
                ),
                m.model ? React.createElement('span', { className: 'mono', style: { fontSize: 11, color: 'var(--ink-3)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.model) : null,
                totalCount > 1 ? React.createElement('span', { className: 'mono', style: { fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '0 5px', borderRadius: 4, flexShrink: 0 } }, '×' + totalCount) : null,
                m.finalElapsed != null
                  ? React.createElement('span', { className: 'mono', style: { marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '1px 5px', borderRadius: 5, flexShrink: 0 } }, fmtSecs(m.finalElapsed))
                  : m.startedAt && isRunningCard
                    ? React.createElement('span', { style: { marginLeft: 'auto', flexShrink: 0 } }, React.createElement(ChatTimer, { startedAt: m.startedAt, precise: true }))
                    : null
              ),
              isRunningCard && !batchImages && React.createElement(CreativeImagePlaceholder, {
                aspectRatio: m.size,
                startedAt: m.startedAt,
                seed: i,
              }),
              m.status !== 'failed' && m.status !== 'done' && React.createElement(InlineRefStrip, { items: m.refPreviews }),
              showPromptTrace && React.createElement(PromptTraceBlock, {
                title: m.activeSkill ? ('Skill 解析 · $' + m.activeSkill) : '生图 Prompt',
                text: promptTraceText || resolvedPromptText,
                autoCollapse: m.status === 'done',
              }),
              agentEnabled && promptInstruction && React.createElement('div', {
                style: {
                  padding: '9px 10px',
                  borderRadius: 8,
                  background: 'var(--panel-2)',
                  border: '1px solid var(--line-2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }
              },
                React.createElement('div', {
                  className: 'mono',
                  style: { fontSize: 10.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }
                }, '执行标准'),
                React.createElement('div', { style: { fontSize: 11.5, color: 'var(--ink-2)', lineHeight: 1.5 } },
                  String(promptInstruction).slice(0, 360),
                  String(promptInstruction).length > 360 ? '...' : ''
                ),
                promptReasoning ? React.createElement('div', { style: { fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.45 } },
                  '说明：', String(promptReasoning).slice(0, 180), String(promptReasoning).length > 180 ? '...' : ''
                ) : null,
                promptConstraints && Array.isArray(promptConstraints.mustInclude) && promptConstraints.mustInclude.length > 0 ? React.createElement('div', { style: { fontSize: 11, color: 'var(--ink-2)', lineHeight: 1.45 } },
                  '必须包含：', promptConstraints.mustInclude.join('； ')
                ) : null,
                promptConstraints && Array.isArray(promptConstraints.preserve) && promptConstraints.preserve.length > 0 ? React.createElement('div', { style: { fontSize: 11, color: 'var(--ink-2)', lineHeight: 1.45 } },
                  '保留：', promptConstraints.preserve.join('； ')
                ) : null,
                ((promptConstraints && Array.isArray(promptConstraints.avoid) && promptConstraints.avoid.length > 0) || promptNegative) ? React.createElement('div', { style: { fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.45 } },
                  '避免：',
                  promptConstraints && Array.isArray(promptConstraints.avoid) && promptConstraints.avoid.length > 0
                    ? promptConstraints.avoid.join('； ')
                    : (String(promptNegative).slice(0, 220) + (String(promptNegative).length > 220 ? '...' : ''))
                ) : null,
                promptParams ? React.createElement('div', { className: 'mono', style: { fontSize: 11, color: 'var(--ink-3)' } },
                  'ratio=', promptParams.aspectRatio || promptParams.size || 'auto', ' · size=', promptParams.size || 'auto', ' · resolution=', promptParams.resolution || '默认'
                ) : null
              ),
              m.status === 'done' && fullImageUrl && !batchImages && (function() {
                return React.createElement('div', { className: 'df-media-wrap' },
                  React.createElement(RevealImage, {
                    src: displayImageUrl || fullImageUrl,
                    alt: m.prompt,
                    aspectRatio: m.size,
                    dragProps: canvasDragProps(fullImageUrl),
                    onClick: () => openImage(displayImageUrl, fullImageUrl, m.prompt, null, 0, i + ':single'),
                  }),
                  React.createElement('div', { className: 'df-media-overlay' },
                    React.createElement('a', {
                      href: fullImageUrl, download: true,
                      title: '下载原图',
                      'aria-label': '下载原图',
                      className: 'df-media-icon-btn',
                      onClick: function(e) { e.stopPropagation(); },
                    }, React.createElement(I.download, { size: 12 })),
                    m.inspirationPostId
                      ? React.createElement('button', {
                          type: 'button',
                          title: '已发布到灵感 · 点击取消',
                          'aria-label': '取消发布到灵感',
                          className: 'df-media-icon-btn is-ok',
                          onClick: function(e) { e.stopPropagation(); onUnpublishInspiration(m); },
                        }, React.createElement(I.check, { size: 12 }))
                      : React.createElement('button', {
                          type: 'button',
                          title: '发布到灵感',
                          'aria-label': '发布到灵感',
                          className: 'df-media-icon-btn',
                          onClick: function(e) { e.stopPropagation(); onPublishInspiration(m); },
                        }, React.createElement(I.sparkles, { size: 12 }))
                  )
                );
              })(),
              // 批量卡：n 张图的网格，生成中/失败/完成分别渲染
              batchImages && React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
                batchImages.map(function(im, bi) {
                  var imFull = im.url || '';
                  var imShownRaw = im.previewUrl || im.url || '';
                  var imShown = imShownRaw && imShownRaw.startsWith('/')
                    ? ((window.API_BASE || window.location.origin) + imShownRaw)
                    : imShownRaw;
                  if (im.status === 'done' && imFull) {
                    return React.createElement('div', { key: im.jobId || bi, className: 'df-media-wrap' },
                      React.createElement(RevealImage, {
                        src: imShown || imFull,
                        alt: (m.prompt || '') + ' #' + (bi + 1),
                        aspectRatio: m.size,
                        dragProps: canvasDragProps(imFull),
                        onClick: function() {
                          var items = [];
                          var startIndex = 0;
                          batchImages.forEach(function(x, xi) {
                            if (x.status !== 'done' || !x.url) return;
                            var shown = x.previewUrl || x.url;
                            if (shown.startsWith('/')) shown = (window.API_BASE || window.location.origin) + shown;
                            if (xi === bi) startIndex = items.length;
                            items.push({ src: shown, downloadUrl: x.url, title: m.prompt });
                          });
                          openImage(imShown, imFull, m.prompt, items, startIndex, i + ':batch:' + bi);
                        },
                      }),
                      React.createElement('div', { className: 'df-media-overlay' },
                        React.createElement('a', {
                          href: imFull, download: true,
                          title: '下载原图',
                          'aria-label': '下载原图',
                          className: 'df-media-icon-btn',
                          onClick: function(e) { e.stopPropagation(); },
                        }, React.createElement(I.download, { size: 12 })),
                        im.inspirationPostId
                          ? React.createElement('button', {
                              type: 'button',
                              title: '已发布到灵感 · 点击取消',
                              'aria-label': '取消发布到灵感',
                              className: 'df-media-icon-btn is-ok',
                              onClick: function(e) { e.stopPropagation(); onUnpublishInspiration(Object.assign({}, m, { jobId: im.jobId, imageUrl: imFull, inspirationPostId: im.inspirationPostId, batchImageIndex: bi })); },
                            }, React.createElement(I.check, { size: 12 }))
                          : React.createElement('button', {
                              type: 'button',
                              title: '发布到灵感',
                              'aria-label': '发布到灵感',
                              className: 'df-media-icon-btn',
                              onClick: function(e) { e.stopPropagation(); onPublishInspiration(Object.assign({}, m, { jobId: im.jobId, imageUrl: imFull, previewUrl: im.previewUrl || imFull, inspirationPostId: null, batchImageIndex: bi })); },
                            }, React.createElement(I.sparkles, { size: 12 }))
                      )
                    );
                  }
                  if (im.status === 'failed') {
                    return React.createElement('div', { key: im.jobId || bi, style: { minHeight: 118, borderRadius: 10, border: '1px solid var(--warn-line)', background: 'var(--warn-soft)', padding: '9px 10px', display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center' } },
                      React.createElement('div', { style: { fontSize: 11, color: 'var(--warn-ink)', lineHeight: 1.45, wordBreak: 'break-word' } },
                        '第 ' + (bi + 1) + ' 张失败：' + formatAiImageError(im.error, im.jobId))
                    );
                  }
                  return React.createElement(CreativeImagePlaceholder, {
                    key: im.jobId || bi,
                    compact: true,
                    aspectRatio: m.size,
                    seed: bi,
                  });
                })
              ),
              m.status === 'done' && m.vlmPending && React.createElement('div', {
                style: { padding: '9px 11px', borderRadius: 9, background: 'var(--panel-2)', border: '1px solid var(--line-2)' }
              },
                React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 7 } },
                  React.createElement(I.eye, { size: 12, style: { color: 'var(--accent)' } }),
                  React.createElement('span', { className: 'df-shimmer-text', style: { fontSize: 11.5, fontWeight: 500 } }, '图片已生成，VLM 质检中...')
                )
              ),
              // VLM 质检反馈
              m.status === 'done' && m.vlm && m.vlm.status === 'checked' && (function() {
                var scoreTone = function(v) {
                  if (v >= 80) return { fg: 'var(--ok-ink)', bg: 'var(--ok-soft)', line: 'var(--ok-line)' };
                  if (v >= 50) return { fg: 'var(--warn-ink)', bg: 'var(--warn-soft)', line: 'var(--warn-line)' };
                  return { fg: 'var(--danger)', bg: 'var(--danger-soft)', line: 'var(--danger-line)' };
                };
                var qTone = scoreTone(m.vlm.qualityScore);
                var mTone = scoreTone(m.vlm.intentMatch);
                return React.createElement('div', {
                  style: { padding: '10px 11px', borderRadius: 9, background: 'var(--panel-2)', border: '1px solid var(--line-2)', display: 'flex', flexDirection: 'column', gap: 7 }
                },
                  React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                    React.createElement(I.eye, { size: 12, style: { color: 'var(--accent)' } }),
                    React.createElement('span', { style: { fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' } }, 'VLM 质检'),
                    React.createElement('div', { style: { marginLeft: 'auto', display: 'flex', gap: 5 } },
                      React.createElement('span', { className: 'mono', style: { fontSize: 10.5, fontWeight: 600, padding: '1px 6px', borderRadius: 99, color: qTone.fg, background: qTone.bg, border: '1px solid ' + qTone.line } }, '质量 ' + m.vlm.qualityScore),
                      React.createElement('span', { className: 'mono', style: { fontSize: 10.5, fontWeight: 600, padding: '1px 6px', borderRadius: 99, color: mTone.fg, background: mTone.bg, border: '1px solid ' + mTone.line } }, '匹配 ' + m.vlm.intentMatch)
                    )
                  ),
                  m.vlm.userFacingSummary && React.createElement('div', { style: { fontSize: 11.5, color: 'var(--ink-2)', lineHeight: 1.55 } }, m.vlm.userFacingSummary),
                  m.vlm.problemElements && m.vlm.problemElements.length > 0 && React.createElement('div', { style: { fontSize: 11, color: 'var(--danger)', background: 'var(--danger-soft)', border: '1px solid var(--danger-line)', borderRadius: 6, padding: '5px 8px', lineHeight: 1.5 } }, '问题：' + m.vlm.problemElements.join('；')),
                  m.vlm.nextStepSuggestion && React.createElement('div', { style: { fontSize: 11, color: 'var(--ok-ink)', background: 'var(--ok-soft)', border: '1px solid var(--ok-line)', borderRadius: 6, padding: '5px 8px', lineHeight: 1.5 } }, '建议：' + m.vlm.nextStepSuggestion)
                );
              })(),
              m.status === 'failed' && !batchImages && React.createElement('div', {
                style: {
                  padding: '8px 10px', borderRadius: 8, background: 'var(--warn-soft)', border: '1px solid var(--warn-line)',
                  fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, wordBreak: 'break-word',
                }
              },
                formatAiImageError(m.error, m.jobId || m.job_id)
              ),
              m.status === 'failed' && (onRetry || onEditResend) && React.createElement('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                onRetry && canRetryCard(m, i) && React.createElement('button', {
                  type: 'button',
                  disabled: isGenerating,
                  onClick: function() { onRetry(m); },
                  title: isGenerating ? '当前还有任务在生成，完成后再重试' : '用相同的描述、参考图和参数重新生成',
                  style: { fontSize: 11, padding: '5px 11px', borderRadius: 7, background: 'var(--ink)', color: 'white', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4, cursor: isGenerating ? 'default' : 'pointer', opacity: isGenerating ? 0.5 : 1 },
                }, React.createElement(I.refresh, { size: 10 }), '重试'),
                onEditResend && (m.retryArgs || m.prompt) && React.createElement('button', {
                  type: 'button',
                  onClick: function() { onEditResend(m); },
                  title: '把这次的描述放回输入框，修改后再发送',
                  style: { fontSize: 11, padding: '5px 11px', borderRadius: 7, background: 'var(--panel)', color: 'var(--ink-2)', border: '1px solid var(--line)', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' },
                }, React.createElement(I.edit, { size: 10 }), '编辑后重发')
              ),
            );
          })() : m.type === 'parse-result' ? (() => {
                const matchedCount = m.data.products.filter(p => p.image_path).length;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
                    <TextBubble who="ai">找到 {m.data.products.length} 个产品，其中 {matchedCount} 个已匹配图片，建议模板类型：<b>{m.data.suggested_template_type}</b></TextBubble>
                    <div style={{
                      width: '100%', borderRadius: 10,
                      background: 'var(--panel)', border: '1px solid var(--line-2)',
                      overflow: 'hidden',
                    }}>
                      <div style={{ padding: '8px 11px', borderBottom: '1px solid var(--line-2)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 22, height: 22, borderRadius: 6, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                          <I.file size={11}/>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{m.data.products.length} 个产品</div>
                          <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>CSV · {m.data.suggested_template_type}</div>
                        </div>
                      </div>
                      {m.fields && m.fields.length > 0 && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr '.repeat(m.fields.length).trim() + ' 54px', fontSize: 11 }}>
                          {m.fields.map((f) => (
                            <HeadCell key={f}>{f === 'image' ? '图片' : f === 'name' ? '产品名' : f === 'price' ? '价格' : f === 'tag' ? '标签' : f === 'spec' ? '规格' : f}</HeadCell>
                          ))}
                          <HeadCell right>匹配</HeadCell>
                          {m.data.products.map((p, j) => (
                            <React.Fragment key={j}>
                              {m.fields.map((f) => {
                                const val = p[f === 'image' ? 'image_path' : f];
                                return (
                                  <Cell key={f} top={j > 0}>
                                    {f === 'image' ? (
                                      val ? <span style={{ color: 'var(--ok-ink)', fontSize: 11 }}>已匹配</span> : <span style={{ color: 'var(--ink-3)', fontSize: 11 }}>未匹配</span>
                                    ) : (
                                      <span style={{ fontWeight: f === 'name' ? 500 : 400 }}>{val || '—'}</span>
                                    )}
                                  </Cell>
                                );
                              })}
                              <Cell top={j > 0} right>
                                {p.image_path ? (
                                  <span style={{ color: 'var(--ok-ink)', display: 'inline-flex', alignItems: 'center' }}><I.check size={11} stroke={2.4}/></span>
                                ) : (
                                  <span style={{ color: 'var(--ink-3)', fontSize: 11 }}>—</span>
                                )}
                              </Cell>
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                      {matchedCount > 0 && !isGenerating && (
                        <div style={{ padding: '9px 11px', borderTop: '1px solid var(--line-2)', display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => onCompose && onCompose(template, m.data)}
                            style={{
                              fontSize: 11.5,
                              fontWeight: 500,
                              padding: '5px 14px',
                              borderRadius: 7,
                              background: 'var(--ink)',
                              color: 'white',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            开始生图
                            <I.arrowRight size={11}/>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })() : m.type === 'smart-distribute-loading' ? (
                <div className="df-step-inline" style={{
                  padding: '8px 10px',
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  boxSizing: 'border-box',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <PixelGridLoader/>
                    <span className="df-shimmer-text" style={{ fontSize: 12, fontWeight: 600, flexShrink: 0 }}>{m.modeLabel || '智能铺货'}</span>
                    {m.startedAt ? <span style={{ marginLeft: 'auto', flexShrink: 0 }}><ChatTimer startedAt={m.startedAt} precise/></span> : null}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.45, paddingLeft: 20 }}>
                    {m.fileName ? ('已接收 ' + m.fileName + '，正在解析 sheet 和替换字段…') : '正在解析 sheet 和替换字段…'}
                  </div>
                </div>
              ) : m.type === 'smart-distribute' ? (() => {
                const data = m.data;
                const totalJobs = (data.jobs || []).length;
                const totalSlots = (data.jobs || []).reduce(function(acc, j) {
                  return acc + (j.modules || []).reduce(function(a, m) {
                    return a + (m.values || m.patches || []).length;
                  }, 0);
                }, 0);
                const summary = data.summary || {};
                const formatCountMap = function(counts, opts) {
                  opts = opts || {};
                  return Object.keys(counts || {}).filter(function(k) {
                    return !opts.exclude || opts.exclude.indexOf(k) < 0;
                  }).map(function(k) {
                    return k + ' ' + counts[k];
                  }).join('，');
                };
                const specialText = formatCountMap(summary.typeCounts || {}, { exclude: ['海报'] });
                const skippedText = summary.skippedRows ? ('跳过 ' + summary.skippedRows + ' 行' + ((summary.typeCounts || {}).海报 ? '（海报 ' + (summary.typeCounts || {}).海报 + '）' : '')) : '';
                const summaryText = '解析到 ' + (summary.templateCount || totalJobs) + ' 个模板，'
                  + (summary.skuCount || 0) + ' 个 SKU × ' + (summary.fieldCount || 0) + ' 个字段，共 '
                  + (summary.totalSlots || totalSlots) + ' 个槽位'
                  + (specialText ? '，特殊标记：' + specialText : '')
                  + (skippedText ? '，' + skippedText : '');
                return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%' } },
                  React.createElement(TextBubble, { who: 'ai' }, '已解析 ' + (data.source ? data.source.fileName : '') + '，' + summaryText + '。' + (m.copied ? '已自动复制第 1 个 JSON' : 'JSON 已生成')),
                  data.warnings && data.warnings.length > 0 ? React.createElement('div', {
                    style: { padding: '8px 10px', borderRadius: 8, background: 'var(--warn-soft)', border: '1px solid var(--warn-line)', fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }
                  }, data.warnings.map(function(w, wi) { return React.createElement('div', { key: wi }, w); })) : null,
                  React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                    (data.jobs || []).map(function(job, ji) {
                      var sheetJson = (m.jobJsons && m.jobJsons[ji]) || '';
                      if (!sheetJson) {
                        try {
                          var source = Object.assign({}, data.source || {});
                          if (job.batchType) source.batchType = job.batchType;
                          if (job.batchLabel) source.batchLabel = job.batchLabel;
                          sheetJson = JSON.stringify({
                            schemaVersion: data.schemaVersion,
                            mode: data.mode,
                            source: source,
                            defaults: data.defaults,
                            summary: job.summary || {},
                            jobs: [job],
                          }, null, 2);
                        } catch(e) { sheetJson = ''; }
                      }
                      var jobSlots = (job.modules || []).reduce(function(a, mod) {
                        return a + (mod.values || mod.patches || []).length;
                      }, 0);
                      var jobModules = (job.modules || []).length;
                      var jobSummary = job.summary || {};
                      var jobSpecialText = formatCountMap(jobSummary.typeCounts || {}, { exclude: ['海报'] });
                      var jobSkippedText = jobSummary.skippedRows ? ('跳过 ' + jobSummary.skippedRows + ' 行' + ((jobSummary.typeCounts || {}).海报 ? '（海报 ' + (jobSummary.typeCounts || {}).海报 + '）' : '')) : '';
                      var jobSummaryText = jobModules + ' 个模块 · '
                        + (jobSummary.skuCount || 0) + ' 个 SKU × ' + (jobSummary.fieldCount || 0) + ' 个字段 · '
                        + (jobSummary.totalSlots || jobSlots) + ' 个槽位'
                        + (jobSpecialText ? ' · 特殊标记：' + jobSpecialText : '')
                        + (jobSkippedText ? ' · ' + jobSkippedText : '');
                      var batchLabel = job.batchLabel || (data.mode === 'patch' ? '增量' : '全量');
                      var title = (data.mode === 'patch' ? batchLabel + ' - ' : '') + (job.sheetName || job.templateName || ('Sheet ' + (ji + 1)));
                      var badgeStyle = job.batchType === 'red'
                        ? { background: 'var(--danger-soft)', color: 'var(--danger)' }
                        : job.batchType === 'yellow'
                          ? { background: 'var(--warn-soft)', color: 'var(--warn-ink)' }
                          : { background: 'var(--panel-2)', color: 'var(--ink-2)' };
                      return React.createElement('div', {
                        key: (job.batchType || 'full') + ':' + (job.sheetName || ji),
                        style: { width: '100%', borderRadius: 10, background: 'var(--panel)', border: '1px solid var(--line-2)', overflow: 'hidden' }
                      },
                        React.createElement('div', { style: { padding: '8px 11px', display: 'flex', alignItems: 'center', gap: 8 } },
                          React.createElement('div', { style: Object.assign({ width: 22, height: 22, borderRadius: 6, display: 'grid', placeItems: 'center', flexShrink: 0 }, badgeStyle) },
                            React.createElement(I.file, { size: 11 })
                          ),
                          React.createElement('div', { style: { flex: 1, minWidth: 0 } },
                            React.createElement('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, title),
                            React.createElement('div', { className: 'mono', style: { fontSize: 10.5, color: 'var(--ink-3)', lineHeight: 1.45 } }, jobSummaryText)
                          ),
                          React.createElement(CopyButton2, { jsonStr: sheetJson })
                        ),
                        React.createElement('pre', {
                          style: {
                            margin: 0, padding: '9px 11px', fontSize: 11,
                            color: 'var(--ink-2)', background: 'var(--panel-2)', overflow: 'auto', maxHeight: 168,
                            borderTop: '1px solid var(--line-2)',
                            whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                          }
                        }, sheetJson.slice(0, 1400) + (sheetJson.length > 1400 ? '\n/* ... 截断，完整 JSON 请复制 */' : ''))
                      );
                    })
                  )
                );
              })() : m.type === 'generating' ? (() => {
                var fmtSecs = function(s) {
                  var mm = Math.floor(s / 60), ss = s % 60;
                  return mm > 0 ? mm + 'm ' + String(ss).padStart(2, '0') + 's' : ss + 's';
                };
                var isRunningGen = m.status !== 'done' && m.status !== 'failed';
                var stepStatus = m.status === 'done' ? 'done' : m.status === 'failed' ? 'failed' : 'running';
                var statusLabel = m.status === 'done' ? '生成完成' : m.status === 'failed' ? '生成失败' : '生成中';
                var specialCount = Array.isArray(m.specialUrls) ? m.specialUrls.length : 0;
                var noticeLogs = m.status === 'done'
                  ? (m.logs || []).filter(function(l) { return String(l || '').trim().indexOf('提示：') === 0; })
                  : [];
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2, width: '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      {agent2StepDot(stepStatus, false)}
                      <span className={isRunningGen ? 'df-shimmer-text' : undefined} style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)', flexShrink: 0 }}>
                        {statusLabel}
                      </span>
                      {m.status === 'done' && specialCount > 0 ? (
                        <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '0 5px', borderRadius: 4, flexShrink: 0 }}>
                          ×{specialCount}
                        </span>
                      ) : null}
                      {m.finalElapsed != null ? (
                        <span className="mono" style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--panel-2)', padding: '1px 5px', borderRadius: 5, flexShrink: 0 }}>
                          {fmtSecs(m.finalElapsed)}
                        </span>
                      ) : (isRunningGen && m.startedAt ? (
                        <span style={{ marginLeft: 'auto', flexShrink: 0 }}>
                          <ChatTimer startedAt={m.startedAt} precise/>
                        </span>
                      ) : null)}
                    </div>
                    {m.logs && m.logs.length > 0 && (
                      <LogBox logs={m.logs} running={isRunningGen}/>
                    )}
                    {noticeLogs.length > 0 && (
                      <div style={{
                        padding: '8px 10px', borderRadius: 8, background: 'var(--warn-soft)', border: '1px solid var(--warn-line)',
                        fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3,
                      }}>
                        {noticeLogs.map(function(tip, ti) { return <div key={ti}>{tip}</div>; })}
                      </div>
                    )}
                    {m.status === 'done' && (m.zipUrl || m.penpotUrl) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {m.zipUrl && (
                          <a href={m.zipUrl} target="_blank" rel="noreferrer" className="df-file-row">
                            <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                              <I.download size={13}/>
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', flex: 1 }}>打包下载全部结果</span>
                            <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>ZIP</span>
                          </a>
                        )}
                        {m.penpotUrl && (
                          <a href={m.penpotUrl} target="_blank" rel="noreferrer" className="df-file-row">
                            <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                              <I.edit size={13}/>
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', flex: 1 }}>在 Penpot 中编辑</span>
                            <span style={{ color: 'var(--ink-3)', display: 'inline-flex', padding: 2, flexShrink: 0 }}>
                              <I.externalLink size={12}/>
                            </span>
                          </a>
                        )}
                      </div>
                    )}
                    {m.status === 'failed' && m.error && (
                      <div style={{
                        padding: '8px 10px', borderRadius: 8, background: 'var(--warn-soft)', border: '1px solid var(--warn-line)',
                        fontSize: 11.5, color: 'var(--warn-ink)', lineHeight: 1.5, wordBreak: 'break-word',
                      }}>
                        {formatAiImageError(m.error)}
                      </div>
                    )}
                  </div>
                );
              })() : m.type === 'file-attach' ? (
              <div style={{
                padding: '7px 10px', borderRadius: 9,
                background: 'var(--panel)', border: '1px solid var(--line-2)',
                display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, maxWidth: '100%',
              }}>
                <span style={{ width: 22, height: 22, borderRadius: 6, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <I.file size={12}/>
                </span>
                <span style={{ color: 'var(--ink)', fontWeight: 500, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.text || '文件'}</span>
                <span className="mono" style={{ color: 'var(--ink-3)', fontSize: 10.5, flexShrink: 0 }}>
                  已上传
                </span>
              </div>
            ) : m.type === 'proxy-download-choice' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12.5, color: 'var(--ink)', lineHeight: 1.55 }}>{m.text || '这个链接支持多种格式，请选择一种下载。'}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(m.formats || []).map(function(fmt) {
                    return React.createElement('button', {
                      key: fmt,
                      type: 'button',
                      className: 'df-choice-pill',
                      onClick: function() { m.onChoose && m.onChoose(fmt); },
                    },
                      React.createElement('span', null, fmt),
                      React.createElement('span', { className: 'df-choice-arrow' }, React.createElement(I.chevronRight, { size: 11 }))
                    );
                  })}
                </div>
              </div>
            ) : m.type === 'proxy-download-result' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2, width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  {agent2StepDot('done', false)}
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>下载完成</span>
                </div>
                {m.downloadUrl ? (
                  <a href={m.downloadUrl} target="_blank" rel="noreferrer" download className="df-file-row">
                    <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <I.file size={13}/>
                    </span>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.filename || '下载文件'}</span>
                      {(m.format || m.sizeText) && (
                        <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>
                          {m.format ? (m.format + (m.sizeText ? ' · ' : '')) : ''}{m.sizeText || ''}
                        </span>
                      )}
                    </div>
                    <span style={{ color: 'var(--ink-3)', display: 'inline-flex', padding: 4, flexShrink: 0 }} title="下载文件">
                      <I.download size={13}/>
                    </span>
                  </a>
                ) : (
                  <div className="df-file-row">
                    <span style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--panel-2)', color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <I.file size={13}/>
                    </span>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.filename || '下载文件'}</span>
                      {(m.format || m.sizeText) && (
                        <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>
                          {m.format ? (m.format + (m.sizeText ? ' · ' : '')) : ''}{m.sizeText || ''}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : m.type === 'agent2-tool' ? (
              <AgentToolCard m={m} msgIdx={i} openImage={openImage}/>
            ) : m.type === 'agent2-steps' ? (
              <AgentStepsCard steps={m.steps}/>
            ) : m.type === 'thinking' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 2 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <PixelGridLoader/>
                  <span className="df-shimmer-text" style={{ fontSize: 12, fontWeight: 500 }}>
                    {m.meta === 'Agent' ? getThinkingPreview(m.thinkingStatus || m.text) : (m.text || '思考中…')}
                  </span>
                  {m.startedAt ? <ChatTimer startedAt={m.startedAt} precise/> : null}
                </div>
                {m.thinking ? <ThinkingBlock text={m.thinking}/> : null}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {/* Agent 思考过程（可折叠） */}
                {m.thinking ? (
                  <ThinkingBlock text={m.thinking}/>
                ) : null}
                {/* 只发了表格没写字：只显示表格附件，不画空白气泡 */}
                {m.who === 'user' && !m.text && Array.isArray(m.attachments) && m.attachments.length ? null : (
                <CopyableTextBubble who={m.who} text={m.who === 'ai' && (m.feedbackError || m.meta === '错误' || /^(Agent .*失败|错误[:：]|解析错误|下载失败|设置头像失败)/.test(m.text || '')) ? formatAiImageError(m.feedbackError || m.text) : m.text} markdown/>
                )}
                {/* Agent CONFIRM 阶段的创意方案卡片 */}
                {m.brief || m.contract ? (
                  <BriefCard brief={m.brief} contract={m.contract} completeness={m.completeness}/>
                ) : null}
                {/* 快捷选项按钮：ASK 的 choices 或 CONFIRM 的 quickActions */}
                {(Array.isArray(m.choices) && m.choices.length > 0) || (Array.isArray(m.quickActions) && m.quickActions.length > 0) ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    {(m.choices || m.quickActions || []).map(function(opt, oi) {
                      const isPrimary = Boolean(opt.primary) || (Array.isArray(m.quickActions) && oi === 0 && /开始|确认|生成|继续/.test(String(opt.label || '')));
                      return React.createElement('button', {
                        key: oi,
                        type: 'button',
                        className: 'df-choice-pill' + (isPrimary ? ' is-primary' : ''),
                        onClick: function() { onQuickReply(opt.value, opt.choicePayload || null); },
                        disabled: isGenerating,
                        style: {
                          cursor: isGenerating ? 'default' : 'pointer',
                          opacity: isGenerating ? 0.45 : 1,
                        },
                      },
                        React.createElement('span', null, opt.label),
                        React.createElement('span', { className: 'df-choice-arrow' }, React.createElement(I.chevronRight, { size: 11 }))
                      );
                    })}
                  </div>
                ) : null}
                {m.who === 'user' && Array.isArray(m.characters) && m.characters.length > 0 ? (
                  <div style={{ alignSelf: 'flex-end', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--ink-3)' }}>
                    <I.user size={11}/>
                    {m.characters.map(function(card) { return card.name; }).join('、')}
                  </div>
                ) : null}
                {m.who === 'user' && Array.isArray(m.attachments) && m.attachments.length > 0 ? (
                  <div style={{ alignSelf: 'flex-end', display: 'inline-flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
                    {m.attachments.map(function(name, idx) {
                      return <span key={idx} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, border: '1px solid var(--line-2)', background: 'var(--panel)', color: 'var(--ink-2)' }}>表格 · {name}</span>;
                    })}
                  </div>
                ) : null}
                {m.who === 'user' && Array.isArray(m.refPreviews) && m.refPreviews.length > 0 ? (
                  <div style={{
                    alignSelf: 'stretch',
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--panel)',
                    border: '1px solid var(--line-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      参考图 {m.refPreviews.length} 张
                    </div>
                    <InlineRefStrip items={m.refPreviews} compact/>
                  </div>
                ) : null}
                {m.who === 'user' && (!Array.isArray(m.refPreviews) || m.refPreviews.length === 0) && Array.isArray(m.refMeta) && m.refMeta.length > 0 ? (
                  <div style={{
                    alignSelf: 'stretch',
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--panel)',
                    border: '1px solid var(--line-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      参考图 {m.refMeta.length} 张
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {m.refMeta.map(function(file, idx) {
                        return (
                          <div key={idx} style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', gap: 8, alignItems: 'center' }}>
                            <I.image size={12}/>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name || ('参考图 ' + (idx + 1))}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </Bubble>
        ))
      )}
      <style>{`@keyframes pulse { 0%,100% { opacity:0.3; } 50% { opacity:1; } }`}</style>
    </div>
    </div>
    {hasUnseen && (
      <button
        type="button"
        className="df-unseen-pill df-pop-in"
        onClick={() => { stickRef.current = true; setHasUnseen(false); scrollToBottom(true); }}
        style={{
          position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 2,
          height: 30, padding: '0 13px', borderRadius: 99, display: 'inline-flex', alignItems: 'center', gap: 5,
          fontSize: 12, fontWeight: 500,
        }}
      >↓ 有新消息</button>
    )}
    </div>
  );
};

const normalizeReferenceUrl = function(rawUrl) {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value, window.location.origin);
    const publicPrefixes = ['/ai-images/', '/results/', '/output/', '/avatars/'];
    if (publicPrefixes.some(function(prefix) { return parsed.pathname.indexOf(prefix) === 0; })) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
    const localHosts = ['localhost', '127.0.0.1', '[::1]', '::1'];
    const parsedHost = String(parsed.hostname || '').toLowerCase();
    if (localHosts.includes(parsedHost)) {
      parsed.protocol = window.location.protocol;
      parsed.host = window.location.host;
      return parsed.toString();
    }
    return parsed.toString();
  } catch (e) {
    return value;
  }
};

const MAX_REFERENCE_IMAGES = 9;
const MAX_REFERENCE_IMAGE_BYTES = 5 * 1024 * 1024; // 单张参考图硬限制 5MB，只在发送时拦截

function referenceFileSize(item) {
  if (item && item.file && typeof item.file.size === 'number') return item.file.size;
  return 0;
}

function listOversizedReferences(items) {
  return (Array.isArray(items) ? items : []).filter(function(item) {
    return referenceFileSize(item) > MAX_REFERENCE_IMAGE_BYTES;
  });
}

function formatOversizedReferenceAlert(items) {
  const names = items.map(function(item) {
    const name = (item && (item.name || (item.file && item.file.name))) || '参考图';
    const size = referenceFileSize(item);
    return size ? (name + '（' + (size / (1024 * 1024)).toFixed(1) + 'MB）') : name;
  });
  return (
    '单张参考图不能超过 5MB，请先去掉超限图片再发送：\n'
    + names.slice(0, 5).join('\n')
    + (names.length > 5 ? '\n…共 ' + names.length + ' 张' : '')
  );
}

function buildReferenceFileFromBlob(blobOrFile, name) {
  if (!blobOrFile) return null;
  const mime = blobOrFile.type || 'image/png';
  const ext = mime.indexOf('/') > -1 ? mime.split('/')[1] : 'png';
  const safeName = name && /\.[a-z0-9]+$/i.test(name) ? name : ((name || 'reference') + '.' + ext);
  if (typeof File === 'function') {
    if (blobOrFile instanceof File && blobOrFile.name === safeName) return blobOrFile;
    return new File([blobOrFile], safeName, { type: mime });
  }
  return Object.assign({}, blobOrFile, { name: safeName, type: mime });
}

function computeRefReorderInsertIndex(fromIdx, targetIdx, position, length) {
  if (!Number.isInteger(fromIdx) || !Number.isInteger(targetIdx) || !Number.isInteger(length)) return -1;
  if (length <= 1 || fromIdx < 0 || fromIdx >= length || targetIdx < 0 || targetIdx >= length) return -1;
  if (position !== 'before' && position !== 'after') return -1;
  const insertAt = position === 'before' ? targetIdx : (targetIdx + 1);
  if (insertAt === fromIdx || insertAt === fromIdx + 1) return -1;
  const adjusted = insertAt > fromIdx ? insertAt - 1 : insertAt;
  return Math.max(0, Math.min(length - 1, adjusted));
}

function reorderRefImages(list, draggedId, target) {
  if (!Array.isArray(list) || !draggedId || !target) return list;
  const fromIdx = list.findIndex(function(item) { return item && item.id === draggedId; });
  const adjustedInsert = computeRefReorderInsertIndex(fromIdx, target.index, target.position, list.length);
  if (adjustedInsert < 0) return list;
  const next = list.slice();
  const moved = next.splice(fromIdx, 1)[0];
  next.splice(adjustedInsert, 0, moved);
  return next;
}

function reconcileCanvasReferenceImages(prevList, incomingSpecs, maxCount, createId, blobCache) {
  const prev = Array.isArray(prevList) ? prevList : [];
  const specs = Array.isArray(incomingSpecs) ? incomingSpecs.filter(function(spec) { return spec && spec.sourceUrl; }) : [];
  const limit = typeof maxCount === 'number' && maxCount > 0 ? maxCount : MAX_REFERENCE_IMAGES;
  const makeId = typeof createId === 'function' ? createId : (function() { return 'ref_' + Math.random().toString(36).slice(2); });

  const reusableByUrl = new Map();
  if (blobCache && typeof blobCache.forEach === 'function') {
    blobCache.forEach(function(val, key) {
      if (key && val) reusableByUrl.set(key, val);
    });
  }
  prev.forEach(function(entry) {
    if (entry && entry.origin === 'canvas' && entry.sourceUrl && entry.file && !entry.pending) {
      reusableByUrl.set(entry.sourceUrl, entry.file);
    }
  });

  const remainingSpecs = specs.slice();
  const kept = [];
  const removed = [];

  prev.forEach(function(entry) {
    if (!entry || entry.origin !== 'canvas') {
      kept.push(entry);
      return;
    }
    const specIdx = remainingSpecs.findIndex(function(spec) {
      return spec && spec.sourceUrl === entry.sourceUrl;
    });
    if (specIdx >= 0) {
      const matchedSpec = remainingSpecs.splice(specIdx, 1)[0];
      let updated = entry.name === matchedSpec.name ? entry : Object.assign({}, entry, { name: matchedSpec.name });
      if ((updated.pending || !updated.file) && reusableByUrl.has(updated.sourceUrl)) {
        updated = Object.assign({}, updated, {
          file: buildReferenceFileFromBlob(reusableByUrl.get(updated.sourceUrl), updated.name),
          pending: false,
        });
      }
      kept.push(updated);
    } else {
      removed.push(entry);
    }
  });

  const slotsLeft = Math.max(0, limit - kept.length);
  const droppedCount = Math.max(0, remainingSpecs.length - slotsLeft);
  const added = remainingSpecs.slice(0, slotsLeft).map(function(spec) {
    const cached = reusableByUrl.get(spec.sourceUrl);
    if (cached) {
      return {
        id: makeId(),
        file: buildReferenceFileFromBlob(cached, spec.name),
        name: spec.name,
        previewUrl: spec.sourceUrl,
        sourceUrl: spec.sourceUrl,
        pending: false,
        origin: 'canvas',
      };
    }
    return {
      id: makeId(),
      file: null,
      name: spec.name,
      previewUrl: spec.sourceUrl,
      sourceUrl: spec.sourceUrl,
      pending: true,
      origin: 'canvas',
    };
  });

  const next = kept.concat(added).slice(0, limit);
  return { next: next, removed: removed, droppedCount: droppedCount };
}
const CHAT_INSPIRATION_CATEGORIES = [
  { id: 'share_card', label: '分享卡片' },
  { id: 'moments', label: '朋友圈' },
  { id: 'poster', label: '海报' },
  { id: 'long_image', label: '长图文' },
  { id: 'detail_page', label: '详情页' },
  { id: 'main_image', label: '主图' },
  { id: 'scene_compose', label: '场景合成' },
  { id: 'ai_model', label: 'AI模特' },
  { id: 'ai_tryon', label: 'AI换装' },
  { id: 'ai_wearable', label: 'AI穿戴' },
  { id: 'ai_pose', label: 'AI裂变姿势' },
];

// ---------- Composer ----------

const DEFAULT_COMPOSER_MODE = 'gpt-image-2.6';

const NO_SKILLS = [];

const createDraftAcceptance = function(draftRef, clear) {
  var original = draftRef.current;
  return function() {
    if (draftRef.current !== original) return false;
    clear();
    return true;
  };
};

const Composer = ({ onSend, onStop, onParseTable, onSmartDistribute, isLoading, template, lastSubmittedMessage, agentEnabled, onToggleAgent, resetKey, onRequestSpecialTemplate, seedPrompt, onSeedConsumed, canvasReferenceSelection, agentSkills: agentSkillsProp, preferences }) => {
  const agentSkills = agentSkillsProp || NO_SKILLS;
  const prefs = preferences || {};
  const [text, setText] = React.useState('');
  const [selectedMode, setSelectedMode] = React.useState(prefs.default_model || DEFAULT_COMPOSER_MODE);
  const [files, setFiles] = React.useState([]);
  const [imageType, setImageType] = React.useState('png');
  const [aiRatio, setAiRatio] = React.useState(prefs.default_ratio || 'auto');
  const [aiQuality, setAiQuality] = React.useState(prefs.default_resolution || '1K');
  const [aiVariant, setAiVariant] = React.useState('flare');
  const [aiQualityTier, setAiQualityTier] = React.useState('auto');
  const [aiProvider, setAiProvider] = React.useState('auto');
  const [aiBatchCount, setAiBatchCount] = React.useState('1');
  const [smartDistributeMode, setSmartDistributeMode] = React.useState('full');
  const [specialRouteMode, setSpecialRouteMode] = React.useState('auto');
  const [refImages, setRefImages] = React.useState([]);
  const refImageIdSeqRef = React.useRef(0);
  const nextRefImageId = React.useCallback(function() {
    refImageIdSeqRef.current += 1;
    return 'ref_' + refImageIdSeqRef.current + '_' + Date.now();
  }, []);
  const canvasBlobCacheRef = React.useRef(new Map());
  const inFlightCanvasUrlsRef = React.useRef(new Set());
  const composerMountedRef = React.useRef(true);
  React.useEffect(function() {
    composerMountedRef.current = true;
    return function() {
      composerMountedRef.current = false;
    };
  }, []);
  const [draggingRefId, setDraggingRefId] = React.useState(null);
  const [refDropTarget, setRefDropTarget] = React.useState(null);
  const draggingRefIdRef = React.useRef(null);
  const refDropTargetRef = React.useRef(null);
  const suppressRefDragRef = React.useRef(false);
  const [prototypePanel, setPrototypePanel] = React.useState('');
  const [quickPrompts, setQuickPrompts] = React.useState([]);
  const [quickPromptsLoaded, setQuickPromptsLoaded] = React.useState(false);
  const [quickPromptsLoading, setQuickPromptsLoading] = React.useState(false);
  const [quickPromptsSearch, setQuickPromptsSearch] = React.useState('');
  const [quickPromptEditing, setQuickPromptEditing] = React.useState(null);
  const [quickPromptSaving, setQuickPromptSaving] = React.useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = React.useState('chat');
  const [selectedSkill, setSelectedSkill] = React.useState('');
  const [characterCards, setCharacterCards] = React.useState([]);
  const [characterLimits, setCharacterLimits] = React.useState(null);
  const [characterLoading, setCharacterLoading] = React.useState(false);
  const [selectedCharacterIds, setSelectedCharacterIds] = React.useState([]);
  const draftVersionRef = React.useRef(null);
  const draftValues = [text, files, refImages, selectedSkill, selectedMode, selectedWorkflow, selectedCharacterIds];
  if (!draftVersionRef.current || draftValues.some(function(value, i) { return value !== draftVersionRef.current[i]; })) {
    draftVersionRef.current = draftValues;
  }
  const [characterEditing, setCharacterEditing] = React.useState(null);
  const [skillMenuDismissed, setSkillMenuDismissed] = React.useState(false);
  const taRef = React.useRef(null);
  const fileInputRef = React.useRef(null);
  const [composerHeight, setComposerHeight] = React.useState(null); // null = 默认自动高度
  const composerRef = React.useRef(null);
  const dragRef = React.useRef({ dragging: false, startY: 0, startH: 0 });
  const revokePreviewUrl = React.useCallback(function(url) {
    if (typeof url === 'string' && url.indexOf('blob:') === 0) {
      URL.revokeObjectURL(url);
    }
  }, []);
  const COLLAPSED_COMPOSER_HEIGHT = 176;
  const STATUS_COMPOSER_HEIGHT = 208;
  const MAX_COMPOSER_HEIGHT = 500;
  const minComposerHeightRef = React.useRef(COLLAPSED_COMPOSER_HEIGHT);
  const isSeedreamMode = selectedMode === 'seedream-5-5';
  const selectedWorkflowMode = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2' || selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || selectedMode === 'nano-banana-2.1' || isSeedreamMode
    ? 'ai-image'
    : selectedMode === 'special' || selectedMode === 'special_full'
      ? selectedMode
      : selectedMode === 'download'
        ? 'download'
        : selectedWorkflow;
  const normalizeBatchCount = React.useCallback(function(value) {
    const digits = String(value || '').replace(/\D+/g, '');
    if (!digits) return 1;
    const parsed = parseInt(digits, 10);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(1, Math.min(4, parsed));
  }, []);

  const parseSkillInvocation = React.useCallback(function(value) {
    const original = String(value || '');
    const trimmedLeft = original.trimStart();
    const match = trimmedLeft.match(/^\$([A-Za-z0-9_-]+)(?:\s+([\s\S]*))?$/);
    if (!match) return { skill: '', prompt: original };
    return { skill: match[1], prompt: String(match[2] || '').trimStart() };
  }, []);

  React.useEffect(function() {
    if (!selectedSkill || !agentSkills.length) return;
    if (!agentSkills.some(function(skill) { return skill && skill.name === selectedSkill; })) setSelectedSkill('');
  }, [agentSkills, selectedSkill]);

  const activeSkillInfo = React.useMemo(function() {
    const parsed = parseSkillInvocation(text);
    const skillName = selectedSkill || parsed.skill;
    if (!skillName) return null;
    const found = agentSkills.find(function(skill) { return skill && skill.name === skillName; });
    return found || { name: skillName, title: skillName, description: '' };
  }, [agentSkills, parseSkillInvocation, selectedSkill, text]);

  const skillSearch = React.useMemo(function() {
    const raw = String(text || '').trimStart();
    if (!raw.startsWith('$')) return '';
    return raw.slice(1).split(/\s+/)[0].toLowerCase();
  }, [text]);

  const isTypingSkillName = React.useMemo(function() {
    const raw = String(text || '').trimStart();
    return raw === '$' || /^\$[^\s]*$/.test(raw);
  }, [text]);

  const skillMenuOpen = Boolean(
    (isTypingSkillName && !skillMenuDismissed) ||
    prototypePanel === 'skills'
  );

  const filteredAgentSkills = React.useMemo(function() {
    const q = skillSearch;
    return agentSkills.filter(function(skill) {
      if (!skill || !skill.name) return false;
      if (!q) return true;
      return String(skill.name).toLowerCase().indexOf(q) >= 0 ||
        String(skill.title || '').toLowerCase().indexOf(q) >= 0 ||
        String(skill.description || '').toLowerCase().indexOf(q) >= 0;
    }).slice(0, 8);
  }, [agentSkills, skillSearch]);

  const skillCardDescription = React.useCallback(function(skill) {
    return String((skill && skill.summary) || '').trim();
  }, []);

  const truncateSkillText = React.useCallback(function(value, maxLength) {
    const chars = Array.from(String(value || '').trim());
    if (chars.length <= maxLength) return chars.join('');
    return chars.slice(0, Math.max(0, maxLength - 1)).join('') + '…';
  }, []);

  const selectAgentSkill = React.useCallback(function(skill) {
    if (!skill || !skill.name) return;
    setSelectedSkill(skill.name);
    setSkillMenuDismissed(true);
    setText(function(prev) {
      const raw = String(prev || '');
      if (!raw.trimStart().startsWith('$')) return raw;
      const parsed = parseSkillInvocation(raw);
      return parsed.skill === skill.name ? parsed.prompt : '';
    });
    setPrototypePanel('');
    setTimeout(function() {
      const el = taRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 0);
  }, [parseSkillInvocation]);

  const [taskDefsKey, setTaskDefsKey] = React.useState(0);

  const displayValue = text;

  React.useEffect(() => {
    if (!resetKey) return;
    setText('');
    setSelectedSkill('');
    setSelectedCharacterIds([]);
    setSelectedWorkflow('chat');
    setFiles([]);
    clearRefImages();
    setPrototypePanel('');
  }, [resetKey]);

  React.useEffect(() => {
    if (!canvasReferenceSelection || !Array.isArray(canvasReferenceSelection.images)) return;
    if (!canvasReferenceSelection.images.length) {
      setRefImages(function(prev) {
        let changed = false;
        const next = prev.filter(function(entry) {
          if (entry && entry.origin === 'canvas') {
            changed = true;
            if (entry.previewUrl) revokePreviewUrl(entry.previewUrl);
            return false;
          }
          return true;
        });
        return changed ? next : prev;
      });
      return;
    }
    const incomingSpecs = canvasReferenceSelection.images.map(function(item, idx) {
      const src = normalizeReferenceUrl(item && item.src ? item.src : '');
      if (!src) return null;
      return {
        name: String(item && item.name ? item.name : ('reference-' + (idx + 1) + '.png')),
        sourceUrl: src,
      };
    }).filter(Boolean);
    let droppedForToast = 0;
    setRefImages(function(prev) {
      const result = reconcileCanvasReferenceImages(
        prev,
        incomingSpecs,
        MAX_REFERENCE_IMAGES,
        nextRefImageId,
        canvasBlobCacheRef.current
      );
      result.removed.forEach(function(entry) {
        if (entry && entry.previewUrl) revokePreviewUrl(entry.previewUrl);
      });
      if (result.droppedCount > 0) {
        droppedForToast = result.droppedCount;
      }
      return result.next;
    });
    queueMicrotask(function() {
      if (droppedForToast > 0 && window.dfToast) {
        window.dfToast('参考图最多 ' + MAX_REFERENCE_IMAGES + ' 张，已忽略超出的 ' + droppedForToast + ' 张画布参考图', { tone: 'warn' });
      }
    });
  }, [canvasReferenceSelection, nextRefImageId, revokePreviewUrl]);

  // 独立拉取 refImages 中尚未加载完成的画布参考图（避免 React 18 batching / 重复 sourceUrl 卡在 pending）
  React.useEffect(() => {
    const urlsToFetch = [];
    const seen = new Set();
    refImages.forEach(function(entry) {
      if (!entry || entry.origin !== 'canvas' || !entry.pending || entry.file || !entry.sourceUrl) return;
      if (seen.has(entry.sourceUrl) || inFlightCanvasUrlsRef.current.has(entry.sourceUrl)) return;
      seen.add(entry.sourceUrl);
      urlsToFetch.push(entry.sourceUrl);
    });
    if (!urlsToFetch.length) return;
    urlsToFetch.forEach(function(url) {
      inFlightCanvasUrlsRef.current.add(url);
      (async function() {
        try {
          const response = await fetch(url, { credentials: 'include' });
          if (!response.ok) throw new Error('load_reference_failed');
          const blob = await response.blob();
          const cache = canvasBlobCacheRef.current;
          if (cache.size >= 64) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) cache.delete(oldestKey);
          }
          cache.set(url, blob);
          if (!composerMountedRef.current) return;
          setRefImages(function(prev) {
            let changed = false;
            const next = prev.map(function(entry) {
              if (!entry || entry.origin !== 'canvas' || entry.sourceUrl !== url) return entry;
              if (!entry.pending && entry.file) return entry;
              changed = true;
              return Object.assign({}, entry, {
                file: buildReferenceFileFromBlob(blob, entry.name),
                pending: false,
              });
            });
            return changed ? next : prev;
          });
        } catch (err) {
          console.error('Load canvas reference images failed:', err);
          if (composerMountedRef.current) {
            setRefImages(function(prev) {
              let changed = false;
              const next = prev.map(function(entry) {
                if (!entry || entry.origin !== 'canvas' || entry.sourceUrl !== url || !entry.pending) return entry;
                changed = true;
                return Object.assign({}, entry, { pending: false });
              });
              return changed ? next : prev;
            });
            if (window.dfError) window.dfError(err, '参考图暂时无法读取，请重新选择。');
          }
        } finally {
          inFlightCanvasUrlsRef.current.delete(url);
        }
      })();
    });
  }, [refImages]);

  // —— 角色卡 ——
  const selectedCharacters = React.useMemo(function() {
    return selectedCharacterIds.map(function(id) {
      return characterCards.find(function(card) { return card.id === id; });
    }).filter(Boolean);
  }, [characterCards, selectedCharacterIds]);
  const characterImageCount = selectedCharacters.reduce(function(sum, card) { return sum + card.images.length; }, 0);
  const refreshCharacterCards = React.useCallback(function() {
    if (!window.API) return Promise.resolve();
    setCharacterLoading(true);
    return window.API.listCharacterCards().then(function(res) {
      const cards = res.cards || [];
      setCharacterCards(cards);
      setCharacterLimits(res.limits || null);
      // 同事删除或取消共享后，把已选的卡片也去掉，避免发送时才报错
      setSelectedCharacterIds(function(prev) {
        const next = prev.filter(function(id) { return cards.some(function(card) { return card.id === id; }); });
        if (next.length === prev.length) return prev;
        window.dfToast('有角色已被删除或取消共享，已从选择中移除', { tone: 'warn' });
        return next;
      });
    }).catch(function(err) {
      console.error('Load character cards failed:', err);
    }).finally(function() {
      setCharacterLoading(false);
    });
  }, []);
  React.useEffect(function() {
    refreshCharacterCards();
  }, [refreshCharacterCards]);
  React.useEffect(function() {
    if (prototypePanel === 'characters') refreshCharacterCards();
  }, [prototypePanel, refreshCharacterCards]);
  const toggleCharacter = React.useCallback(function(card) {
    // 返回是否新选中了这张卡片
    if (selectedCharacterIds.indexOf(card.id) !== -1) {
      setSelectedCharacterIds(selectedCharacterIds.filter(function(id) { return id !== card.id; }));
      return false;
    }
    const maxCards = (characterLimits && characterLimits.max_cards_per_request) || 3;
    if (selectedCharacterIds.length >= maxCards) {
      window.dfToast('一次最多选 ' + maxCards + ' 个角色', { tone: 'warn' });
      return false;
    }
    if (refImages.length + characterImageCount + card.images.length > MAX_REFERENCE_IMAGES) {
      window.dfToast('参考图和角色图加起来不能超过 ' + MAX_REFERENCE_IMAGES + ' 张', { tone: 'warn' });
      return false;
    }
    setSelectedCharacterIds(selectedCharacterIds.concat([card.id]));
    return true;
  }, [characterImageCount, characterLimits, refImages.length, selectedCharacterIds]);

  // —— Composer 拖拽调整高度 ——
  const handleDragStart = React.useCallback((e) => {
    e.preventDefault();
    const el = composerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = { dragging: true, startY: e.clientY, startH: rect.height, minH: minComposerHeightRef.current };
    document.body.style.cursor = 'ns-resize';
  }, []);

  React.useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current.dragging) return;
      const dy = dragRef.current.startY - e.clientY; // 向上拖 = 正
      const minH = dragRef.current.minH || COLLAPSED_COMPOSER_HEIGHT;
      const newH = Math.max(minH, Math.min(MAX_COMPOSER_HEIGHT, dragRef.current.startH + dy));
      setComposerHeight(newH);
    };
    const onUp = () => {
      if (!dragRef.current.dragging) return;
      dragRef.current.dragging = false;
      document.body.style.cursor = '';
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  React.useEffect(() => {
    if (!prototypePanel && !skillMenuOpen) return;
    const onPointerDown = function(e) {
      if (!composerRef.current) return;
      if (!composerRef.current.contains(e.target)) {
        setPrototypePanel('');
        if (skillMenuOpen) setSkillMenuDismissed(true);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return function() {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [prototypePanel, skillMenuOpen]);

  // 外部触发：从灵感页“生成同款”传过来，自动选择生图模式并填入 prompt
  // seedPrompt 可以是字符串，或 { text, mode }（mode 缺省为 gpt-image-2.6，'' 表示默认问答）
  React.useEffect(() => {
    if (!seedPrompt) return;
    const seed = typeof seedPrompt === 'object' ? seedPrompt : { text: seedPrompt };
    if (seed.skill) {
      // 选技能只挂上技能并聚焦输入框，不改当前模式
      setSelectedSkill(seed.skill);
      setSkillMenuDismissed(true);
    } else {
      const mode = typeof seed.mode === 'string' ? seed.mode : 'gpt-image-2.6';
      setSelectedMode(mode);
      if (mode === 'special_full') setSpecialRouteMode('full');
      else if (mode === 'special') setSpecialRouteMode('auto');
      setSelectedSkill('');
    }
    if (Array.isArray(seed.characterIds)) setSelectedCharacterIds(seed.characterIds);
    setSelectedWorkflow('chat');
    setPrototypePanel('');
    // 只挂技能时保留输入框里已有的文字，光标放到末尾
    if (!seed.skill || seed.text) setText(String(seed.text || ''));
    setTimeout(() => {
      const el = taRef.current;
      if (!el) return;
      el.focus();
      const pos = seed.skill ? el.value.length : 0;
      el.setSelectionRange(pos, pos);
    }, 0);
    if (onSeedConsumed) onSeedConsumed();
  }, [seedPrompt, onSeedConsumed]);

  // 进入 Agent 时清空输入框模式；退出 Agent 时回到默认生图模式，否则会停在问答
  const wasAgentRef = React.useRef(agentEnabled);
  React.useEffect(() => {
    if (agentEnabled) {
      setSelectedMode('');
      setSelectedSkill('');
      setSelectedWorkflow('chat');
    } else if (wasAgentRef.current) {
      setSelectedMode(DEFAULT_COMPOSER_MODE);
      setSelectedWorkflow('chat');
    }
    wasAgentRef.current = agentEnabled;
  }, [agentEnabled]);

  React.useEffect(() => {
    if (template && (template.is_special || template.is_special_full)) return;
    setSelectedMode(function(prev) {
      if (prev === 'special' || prev === 'special_full') {
        setSelectedWorkflow('chat');
        return '';
      }
      return prev;
    });
  }, [template?.file_id, template?.group_name, template?.id, template?.is_special, template?.is_special_full]);

  React.useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }, [displayValue]);

  // Image type options
  const IMAGE_TYPES = [
    { key: 'png', label: 'PNG' },
    { key: 'white', label: '白底' },
    { key: 'model', label: '模特' },
    { key: 'shadow', label: '阴影' },
    { key: 'white2x', label: '白底x2' },
  ];

  const AI_QUALITIES = ['1K', '2K', '4K'];
  // 生图模型共用的比例和分辨率选项。
  const AI_OPTIONS = {
    auto:  { label: 'auto', qualities: ['1K', '2K', '4K'], preview: 'auto', px: { '1K': 'auto', '2K': 'auto', '4K': 'auto' } },
    '1:1': { label: '1:1', qualities: ['1K', '2K', '4K'], preview: '1024×1024', px: { '1K': '1024×1024', '2K': '2048×2048', '4K': '2880×2880' } },
    '3:2': { label: '3:2', qualities: ['1K', '2K', '4K'], preview: '1536×1024', px: { '1K': '1536×1024', '2K': '2048×1360', '4K': '3520×2336' } },
    '2:3': { label: '2:3', qualities: ['1K', '2K', '4K'], preview: '1024×1536', px: { '1K': '1024×1536', '2K': '1360×2048', '4K': '2336×3520' } },
    '4:3': { label: '4:3', qualities: ['1K', '2K', '4K'], preview: '1024×768', px: { '1K': '1024×768', '2K': '2048×1536', '4K': '3312×2480' } },
    '3:4': { label: '3:4', qualities: ['1K', '2K', '4K'], preview: '768×1024', px: { '1K': '768×1024', '2K': '1536×2048', '4K': '2480×3312' } },
    '5:4': { label: '5:4', qualities: ['1K', '2K', '4K'], preview: '1280×1024', px: { '1K': '1280×1024', '2K': '2560×2048', '4K': '3216×2576' } },
    '16:9':{ label: '16:9', qualities: ['1K', '2K', '4K'], preview: '1536×864', px: { '1K': '1536×864', '2K': '2048×1152', '4K': '3840×2160' } },
    '9:16':{ label: '9:16', qualities: ['1K', '2K', '4K'], preview: '864×1536', px: { '1K': '864×1536', '2K': '1152×2048', '4K': '2160×3840' } },
  };

  const activeAiModel = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2'
    ? selectedMode
    : selectedMode === 'nano-banana-2.1'
      ? 'nano-banana-3'
      : selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || isSeedreamMode
        ? selectedMode
        : '';
  const activeMode = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2' || selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || selectedMode === 'nano-banana-2.1' || isSeedreamMode
    ? 'ai-image'
    : selectedMode === 'special_full' || selectedMode === 'special'
      ? selectedMode
      : selectedWorkflow === 'distribute' ? 'distribute' : selectedWorkflow === 'compose' ? 'compose' : 'chat';
  const isSpecialTemplate = Boolean(template && (template.is_special || template.is_special_full));
  const isImageTypeLocked = activeMode === 'ai-image' || activeMode === 'special' || activeMode === 'special_full' || isSpecialTemplate;
  const nanoBanana3Options = {
    auto:  { label: 'auto', qualities: ['1K', '2K', '4K', '8K'], preview: '1024×1024', px: { '1K': '1024×1024', '2K': '2048×2048', '4K': '4096×4096', '8K': '8192×8192' } },
    '1:1': { label: '1:1', qualities: ['1K', '2K', '4K', '8K'], preview: '1024×1024', px: { '1K': '1024×1024', '2K': '2048×2048', '4K': '4096×4096', '8K': '8192×8192' } },
    '3:2': { label: '3:2', qualities: ['1K', '2K', '4K', '8K'], preview: '1248×832', px: { '1K': '1248×832', '2K': '2496×1664', '4K': '4992×3328', '8K': '9984×6656' } },
    '2:3': { label: '2:3', qualities: ['1K', '2K', '4K', '8K'], preview: '832×1248', px: { '1K': '832×1248', '2K': '1664×2496', '4K': '3328×4992', '8K': '6656×9984' } },
    '4:3': { label: '4:3', qualities: ['1K', '2K', '4K', '8K'], preview: '1152×896', px: { '1K': '1152×896', '2K': '2304×1792', '4K': '4608×3584', '8K': '9344×7008' } },
    '3:4': { label: '3:4', qualities: ['1K', '2K', '4K', '8K'], preview: '896×1152', px: { '1K': '896×1152', '2K': '1792×2304', '4K': '3584×4608', '8K': '7008×9344' } },
    '5:4': { label: '5:4', qualities: ['1K', '2K', '4K', '8K'] },
    '4:5': { label: '4:5', qualities: ['1K', '2K', '4K', '8K'] },
    '16:9':{ label: '16:9', qualities: ['1K', '2K', '4K', '8K'], preview: '1376×768', px: { '1K': '1376×768', '2K': '2752×1536', '4K': '5504×3072', '8K': '10880×6120' } },
    '9:16':{ label: '9:16', qualities: ['1K', '2K', '4K', '8K'], preview: '768×1376', px: { '1K': '768×1376', '2K': '1536×2752', '4K': '3072×5504', '8K': '6120×10880' } },
    '21:9':{ label: '21:9', qualities: ['1K', '2K', '4K', '8K'] },
    '1:4': { label: '1:4', qualities: ['1K', '2K', '4K', '8K'] },
    '4:1': { label: '4:1', qualities: ['1K', '2K', '4K', '8K'] },
    '1:8': { label: '1:8', qualities: ['1K', '2K', '4K', '8K'] },
    '8:1': { label: '8:1', qualities: ['1K', '2K', '4K', '8K'] },
  };
  const seedreamOptions = {};
  ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '2:1', '1:2', '21:9'].forEach(function(ratio) {
    seedreamOptions[ratio] = { label: ratio, qualities: ['1K', '1.5K', '2K'] };
  });
  const aiOptionMap = isSeedreamMode ? seedreamOptions : (activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1') ? nanoBanana3Options : AI_OPTIONS;
  const AI_RATIOS = Object.keys(aiOptionMap);
  const currentAiRatioMeta = aiOptionMap[aiRatio] || aiOptionMap[AI_RATIOS[0]];
  const _rawQualities = currentAiRatioMeta ? currentAiRatioMeta.qualities : AI_QUALITIES;
  const allowedAiQualities = _rawQualities;
  const currentAiPx = currentAiRatioMeta && currentAiRatioMeta.px ? (currentAiRatioMeta.px[aiQuality] || currentAiRatioMeta.preview) : '';
  const aiImageSize = aiRatio;

  React.useEffect(() => {
    if (activeAiModel) {
      if (!aiOptionMap[aiRatio]) {
        setAiRatio('auto');
        return;
      }
      if (!aiOptionMap[aiRatio].qualities.includes(aiQuality)) {
        setAiQuality(aiOptionMap[aiRatio].qualities[0]);
      }
      // 渠道选择已移除，统一走智能路由
      if (aiProvider !== 'auto') {
        setAiProvider('auto');
      }
    }
  }, [activeAiModel, aiQuality, aiRatio, aiProvider]);

  const selectWorkflow = React.useCallback(function(next) {
    if (agentEnabled) return;
    const mode = next && next.mode ? next.mode : '';
    setSelectedMode(mode);
    if (mode === 'special_full') setSpecialRouteMode('full');
    else if (mode === 'special') setSpecialRouteMode('auto');
    setSelectedSkill('');
    setSelectedWorkflow(next && next.workflow ? next.workflow : 'chat');
    setPrototypePanel('');
    setTimeout(() => {
      const el = taRef.current;
      if (el) el.focus();
    }, 0);
  }, [agentEnabled]);

  const restoreMessage = React.useCallback((message) => {
    const raw = String(message || '');
    if (raw.trimStart().startsWith('$')) {
      const parsed = parseSkillInvocation(raw);
      setSelectedMode('');
      setSelectedWorkflow('chat');
      setSelectedSkill(parsed.skill || '');
      setText(parsed.prompt || '');
    } else {
      setSelectedMode('');
      setSelectedSkill('');
      setSelectedWorkflow('chat');
      setText(raw);
    }
    setTimeout(() => {
      const el = taRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 0);
  }, [parseSkillInvocation]);

  const handleSend = () => {
    const body = text.trim();
    const smartFile = files.find(function(item) { return item.kind === 'smart-distribute' && item.file; });
    if (smartFile) {
      if (isLoading) return;
      if (onSmartDistribute) {
        onSmartDistribute(smartFile.file, smartFile.name, smartDistributeMode).catch(function(err) { console.error('Smart distribute send error:', err); });
      }
      setFiles(function(prev) { return prev.filter(function(item) { return item !== smartFile; }); });
      setText('');
      return;
    }
    const message = selectedSkill
      ? ('$' + selectedSkill + (body ? ' ' + body : ''))
      : body;
    const skillInvocation = parseSkillInvocation(message);
    const sendMessage = message;
    const executionMessage = skillInvocation.skill ? skillInvocation.prompt : message;
    const tablesToSend = agentEnabled ? files.filter(function(item) { return item.kind === 'agent-table'; }) : [];
    // Agent 模式下可以只发表格不写字（先发表格、下一句再说要做什么）
    if ((!executionMessage && !tablesToSend.length) || isLoading) return;
    if (refImages.some(function(item) { return item && item.pending; })) {
      window.dfToast('参考图还在加载，请稍候再发送');
      return;
    }
    const oversizedRefs = listOversizedReferences(refImages);
    if (oversizedRefs.length) {
      window.dfToast(formatOversizedReferenceAlert(oversizedRefs), { tone: 'warn', duration: 6000 });
      return;
    }
    if (characterAvailable && refImages.length + characterImageCount > MAX_REFERENCE_IMAGES) {
      window.dfToast('参考图和角色图加起来不能超过 ' + MAX_REFERENCE_IMAGES + ' 张，请减少后再发送', { tone: 'warn', duration: 6000 });
      return;
    }
    const imagesToSend = [...refImages];
    const normalizedBatchCount = normalizeBatchCount(aiBatchCount);
    const deferClearDraft = Boolean(agentEnabled && selectedWorkflowMode !== 'ai-image');
    const clearDraft = function() {
      if (tablesToSend.length) setFiles(function(prev) { return prev.filter(function(item) { return item.kind !== 'agent-table'; }); });
      setAiBatchCount(String(normalizedBatchCount));
      setText('');
      setSelectedSkill('');
      setSpecialRouteMode('auto');
      clearRefImages();
    };
    // Agent 模式下等配置确认与目标会话准备成功后再清空草稿（含文字、参考图与表格），准备失败时完整保留附件便于直接重试
    onSend(sendMessage, imagesToSend, {
      size: aiImageSize,
      resolution: aiQuality,
      variant: aiVariant,
      quality: activeAiModel === 'gpt-image-2' || isSeedreamMode ? 'auto' : aiQualityTier,
      provider: aiProvider,
      workflow: selectedWorkflowMode,
      model: activeAiModel,
      mode: selectedMode,
      specialRouteMode: specialRouteMode,
      batchCount: (activeMode === 'ai-image' || Boolean(skillInvocation.skill)) ? normalizedBatchCount : 1,
      skill: skillInvocation.skill || '',
      skillPrompt: executionMessage,
      characterIds: characterAvailable ? selectedCharacters.map(function(card) { return card.id; }) : [],
      characters: characterAvailable ? selectedCharacters.map(function(card) { return { id: card.id, name: card.name }; }) : [],
      tables: tablesToSend.map(function(item) { return item.file; }),
      onDraftAccepted: deferClearDraft ? createDraftAcceptance(draftVersionRef, clearDraft) : null,
    });
    if (!deferClearDraft) {
      clearDraft();
    }
  };

  const overlayRef = React.useRef(null);
  const hasRefTag = React.useMemo(() => /([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)/.test(text), [text]);

  const handleScrollSync = React.useCallback((e) => {
    if (overlayRef.current) {
      overlayRef.current.scrollTop = e.target.scrollTop;
    }
  }, []);

  const renderFormattedOverlayText = React.useCallback(function(rawText) {
    if (!rawText) return null;
    const regex = /([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)/g;
    const parts = String(rawText).split(regex);
    return parts.map(function(part, i) {
      const isTag = /^([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)$/.test(part);
      if (isTag) {
        return (
          <mark
            key={i}
            style={{
              background: 'rgba(99, 102, 241, 0.12)',
              color: 'transparent',
              borderRadius: 3,
              boxShadow: '0 0 0 2px rgba(99, 102, 241, 0.12)',
              padding: 0,
              margin: 0,
              font: 'inherit',
            }}
          >
            {part}
          </mark>
        );
      }
      return <span key={i} style={{ color: 'transparent' }}>{part}</span>;
    });
  }, []);

  const insertRefTag = React.useCallback((idx) => {
    const tag = `@图片${idx + 1} `;
    setText(function(prev) {
      const current = String(prev || '');
      const input = taRef.current;
      if (!input) return current + tag;
      const start = input.selectionStart ?? current.length;
      const end = input.selectionEnd ?? current.length;
      const next = current.slice(0, start) + tag + current.slice(end);
      setTimeout(function() {
        if (!taRef.current) return;
        taRef.current.focus();
        const newPos = start + tag.length;
        taRef.current.setSelectionRange(newPos, newPos);
      }, 0);
      return next;
    });
  }, []);

  const loadQuickPrompts = React.useCallback(function() {
    if (!window.API || !window.API.listQuickPrompts) return;
    setQuickPromptsLoading(true);
    window.API.listQuickPrompts()
      .then(function(prompts) {
        setQuickPrompts(Array.isArray(prompts) ? prompts : []);
        setQuickPromptsLoaded(true);
      })
      .catch(function(err) {
        console.error('加载常用语失败', err);
        window.dfError(err, '常用语暂时无法加载，请稍后重新打开。');
      })
      .finally(function() {
        setQuickPromptsLoading(false);
      });
  }, []);

  React.useEffect(function() {
    if (prototypePanel === 'quick_prompts') {
      loadQuickPrompts();
    }
  }, [prototypePanel, loadQuickPrompts]);

  const insertPromptToComposer = React.useCallback(function(snippet) {
    if (!snippet) return;
    setText(function(prev) {
      const current = String(prev || '');
      const input = taRef.current;
      if (!input || !current.trim()) {
        const next = snippet;
        setTimeout(function() {
          if (!taRef.current) return;
          taRef.current.focus();
          const pos = next.length;
          taRef.current.setSelectionRange(pos, pos);
        }, 0);
        return next;
      }
      const start = input.selectionStart ?? current.length;
      const end = input.selectionEnd ?? current.length;
      const needsLeadingSpace = start > 0 && !/\s$/.test(current.slice(0, start));
      const needsTrailingSpace = end < current.length && !/^\s/.test(current.slice(end));
      const inserted = (needsLeadingSpace ? ' ' : '') + snippet + (needsTrailingSpace ? ' ' : '');
      const next = current.slice(0, start) + inserted + current.slice(end);
      setTimeout(function() {
        if (!taRef.current) return;
        taRef.current.focus();
        const newPos = start + inserted.length;
        taRef.current.setSelectionRange(newPos, newPos);
      }, 0);
      return next;
    });
    setPrototypePanel('');
    setQuickPromptEditing(null);
  }, []);

  const handleDeleteQuickPrompt = React.useCallback(function(id) {
    if (!id || !window.API || !window.API.deleteQuickPrompt) return;
    window.API.deleteQuickPrompt(id)
      .then(function() {
        setQuickPrompts(function(prev) { return prev.filter(function(p) { return p.id !== id; }); });
      })
      .catch(function(err) {
        console.error('删除常用语失败', err);
        window.dfError(err, '常用语暂时无法删除，请稍后再试。');
      });
  }, []);

  const handleSaveQuickPrompt = React.useCallback(function() {
    if (!quickPromptEditing || !window.API) return;
    const content = String(quickPromptEditing.content || '').trim();
    if (!content) return;
    setQuickPromptSaving(true);
    const promise = quickPromptEditing.id
      ? window.API.updateQuickPrompt(quickPromptEditing.id, { content: content, title: content.slice(0, 30) })
      : window.API.createQuickPrompt({ content: content, title: content.slice(0, 30) });

    promise
      .then(function(saved) {
        if (!saved) return;
        setQuickPrompts(function(prev) {
          if (quickPromptEditing.id) {
            return prev.map(function(p) { return p.id === saved.id ? saved : p; });
          } else {
            return [saved].concat(prev.filter(function(p) { return p.id !== saved.id; }));
          }
        });
        setQuickPromptEditing(null);
      })
      .catch(function(err) {
        console.error('保存常用语失败', err);
        window.dfError(err, '常用语暂时无法保存，请稍后再试。');
      })
      .finally(function() {
        setQuickPromptSaving(false);
      });
  }, [quickPromptEditing]);

  const handleKeyDown = (e) => {
    const el = taRef.current;
    const start = el ? el.selectionStart : 0;
    const end = el ? el.selectionEnd : 0;
    const currentMessage = text.trim();
    if (e.key === 'Escape' && skillMenuOpen) {
      e.preventDefault();
      setPrototypePanel('');
      setSkillMenuDismissed(true);
      return;
    }
    if (
      e.key === 'Backspace' &&
      start === end
    ) {
      const rawText = String(text || '');
      const regex = /([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)/g;
      let match;
      while ((match = regex.exec(rawText)) !== null) {
        const mStart = match.index;
        const mEnd = match.index + match[0].length;
        if (start > mStart && start <= mEnd) {
          e.preventDefault();
          const nextText = rawText.slice(0, mStart) + rawText.slice(mEnd);
          setText(nextText);
          setTimeout(() => {
            if (taRef.current) {
              taRef.current.focus();
              taRef.current.setSelectionRange(mStart, mStart);
            }
          }, 0);
          return;
        }
      }
    }
    if (
      e.key === 'Backspace' &&
      String(text || '').trimStart().startsWith('$') &&
      start <= String(text || '').indexOf('$') + 1 &&
      end <= String(text || '').indexOf('$') + 1
    ) {
      e.preventDefault();
      setText('');
      setSelectedSkill('');
      setSkillMenuDismissed(true);
      setPrototypePanel('');
      return;
    }
    if (
      e.key === 'Backspace' &&
      activeSkillInfo &&
      start === 0 &&
      end === 0
    ) {
      e.preventDefault();
      setSelectedSkill('');
      setSkillMenuDismissed(true);
      return;
    }
    if (
      e.key === 'ArrowDown' &&
      files.length === 0 &&
      refImages.length === 0 &&
      lastSubmittedMessage &&
      currentMessage === lastSubmittedMessage
    ) {
      e.preventDefault();
      clearComposer();
      return;
    }
    if (
      e.key === 'ArrowUp' &&
      !text.trim() &&
      files.length === 0 &&
      refImages.length === 0 &&
      lastSubmittedMessage
    ) {
      e.preventDefault();
      restoreMessage(lastSubmittedMessage);
      return;
    }
    // 输入法选词时按的 Enter 只是确认上屏，不能发送
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      const modPressed = e.metaKey || e.ctrlKey;
      // Ctrl/⌘+Enter 两种模式下都发送；选了 Ctrl+Enter 发送时，单按 Enter 交给输入框换行
      if (prefs.send_shortcut === 'mod_enter' && !modPressed) return;
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e) => {
    const next = e.target.value;
    if (selectedSkill) {
      setPrototypePanel('');
      setSkillMenuDismissed(true);
      const parsed = parseSkillInvocation(next);
      setText(parsed.skill ? parsed.prompt : next);
      return;
    }
    if (next.trimStart().startsWith('$')) {
      setPrototypePanel('');
      setSelectedSkill('');
      setSkillMenuDismissed(false);
    } else {
      setSkillMenuDismissed(false);
    }
    if (agentEnabled) {
      setText(next);
      return;
    }
    setText(next);
  };

  const clampSelection = () => {
    return;
  };

  const handleFileSelect = (e) => {
    const fileList = Array.from(e.target.files || []);
    if (!fileList.length) return;
    const images = fileList.filter(f => f.type.startsWith('image/'));
    const others = fileList.filter(f => !f.type.startsWith('image/'));
    if (images.length) addImageFiles(images);
    if (others.length && agentEnabled) {
      // Agent 支持表格（价格核对等），随消息一起发给 Agent
      const tables = others.filter(f => /\.(xlsx|xlsm|csv)$/i.test(f.name));
      if (tables.length < others.length) window.dfToast('Agent 支持上传图片和表格（xlsx、xlsm、csv）', { tone: 'warn' });
      if (tables.length) {
        setFiles(prev => prev.concat(tables.map(f => ({ name: f.name, size: formatFileSize(f.size), file: f, kind: 'agent-table' }))));
      }
    } else if (others.length) {
      const file = others[0];
      if (selectedWorkflow === 'distribute' && isSmartDistributeFile(file)) {
        addSmartDistributeFile(file);
      } else {
        const fileObj = { name: file.name, size: formatFileSize(file.size), file, imageType };
        setFiles(prev => [...prev, fileObj]);
        if (onParseTable) {
          onParseTable(file, file.name, imageType).catch(err => console.error('Parse table error:', err));
        }
      }
    }
    e.target.value = '';
  };

  const handlePaste = (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const fileItems = items.filter(it => it.kind === 'file');
    if (!fileItems.length) return;
    e.preventDefault();
    const files = fileItems.map(it => it.getAsFile()).filter(Boolean);
    const images = files.filter(f => f && f.type.startsWith('image/'));
    const excels = files.filter(f => f && /\.(xlsx|xlsm)$/i.test(f.name));
    if (excels.length && selectedWorkflow === 'distribute') {
      addSmartDistributeFile(excels[0]);
    } else if (images.length) {
      addImageFiles(images);
    }
  };

  // ---------- 参考图拖拽排序 ----------
  const REF_REORDER_DRAG_TYPE = 'application/x-designflow-ref-reorder';

  const resetRefDragState = React.useCallback(() => {
    draggingRefIdRef.current = null;
    refDropTargetRef.current = null;
    suppressRefDragRef.current = false;
    setDraggingRefId(null);
    setRefDropTarget(null);
  }, []);

  const removeRefImage = (idx) => {
    resetRefDragState();
    setRefImages(function(prev) {
      const target = prev[idx];
      if (!target) return prev;
      revokePreviewUrl(target.previewUrl);
      return prev.filter(function(_, i) { return i !== idx; });
    });
  };

  const clearRefImages = React.useCallback(() => {
    resetRefDragState();
    setRefImages(function(prev) {
      prev.forEach(function(r) { if (r && r.previewUrl) revokePreviewUrl(r.previewUrl); });
      return [];
    });
  }, [resetRefDragState, revokePreviewUrl]);

  // 拖拽期间若卡片被外部卸载（如画布选区变更、resetKey），自动复位拖拽态，防止阻塞后续外部文件拖入
  React.useEffect(() => {
    const activeId = draggingRefIdRef.current;
    if (!activeId) return;
    if (refImages.length <= 1 || !refImages.some(function(item) { return item && item.id === activeId; })) {
      resetRefDragState();
    }
  }, [refImages, resetRefDragState]);

  React.useEffect(() => {
    if (!draggingRefId) return;
    const onWindowDragEnd = () => resetRefDragState();
    window.addEventListener('dragend', onWindowDragEnd);
    return () => {
      window.removeEventListener('dragend', onWindowDragEnd);
    };
  }, [draggingRefId, resetRefDragState]);

  const commitRefReorder = React.useCallback((draggedId, target) => {
    if (!draggedId || !target) return;
    setRefImages(function(prev) {
      return reorderRefImages(prev, draggedId, target);
    });
  }, []);

  const handleRefDragStart = React.useCallback((e, img) => {
    if (suppressRefDragRef.current) {
      suppressRefDragRef.current = false;
      e.preventDefault();
      return;
    }
    if (refImages.length <= 1 || !img || !img.id) {
      e.preventDefault();
      return;
    }
    if (e.target && e.target.closest && e.target.closest('button')) {
      e.preventDefault();
      return;
    }
    draggingRefIdRef.current = img.id;
    refDropTargetRef.current = null;
    setDraggingRefId(img.id);
    setRefDropTarget(null);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData(REF_REORDER_DRAG_TYPE, img.id);
      } catch (err) {}
    }
  }, [refImages.length]);

  const handleRefItemDragOver = React.useCallback((e, idx) => {
    const activeId = draggingRefIdRef.current;
    if (!activeId) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position = (e.clientX - rect.left) < rect.width / 2 ? 'before' : 'after';
    const fromIdx = refImages.findIndex(function(item) { return item && item.id === activeId; });
    const insertIdx = computeRefReorderInsertIndex(fromIdx, idx, position, refImages.length);
    if (insertIdx < 0) {
      if (refDropTargetRef.current !== null) {
        refDropTargetRef.current = null;
        setRefDropTarget(null);
      }
      return;
    }
    const prevTarget = refDropTargetRef.current;
    if (!prevTarget || prevTarget.index !== idx || prevTarget.position !== position) {
      const nextTarget = { index: idx, position: position };
      refDropTargetRef.current = nextTarget;
      setRefDropTarget(nextTarget);
    }
  }, [refImages]);

  const handleRefStripDragOver = React.useCallback((e) => {
    if (!draggingRefIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleRefStripDragLeave = React.useCallback((e) => {
    if (!draggingRefIdRef.current) return;
    if (e.currentTarget && e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
    if (refDropTargetRef.current !== null) {
      refDropTargetRef.current = null;
      setRefDropTarget(null);
    }
  }, []);

  const handleRefDrop = React.useCallback((e) => {
    if (!draggingRefIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    commitRefReorder(draggingRefIdRef.current, refDropTargetRef.current);
    resetRefDragState();
  }, [commitRefReorder, resetRefDragState]);

  const handleRefDragEnd = React.useCallback(() => {
    resetRefDragState();
  }, [resetRefDragState]);

  // ---------- 拖拽上传图片 ----------
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);
  const dragCounterRef = React.useRef(0);

  // 提取通用的添加图片函数，被拖拽/粘贴/文件选择共用
  const addImageFiles = React.useCallback((files) => {
    const images = Array.from(files || []).filter(f => f && f.type && f.type.startsWith('image/'));
    if (!images.length) return 0;
    setRefImages(prev => {
      const remaining = Math.max(0, MAX_REFERENCE_IMAGES - prev.length);
      if (remaining <= 0) return prev;
      const toAdd = images.slice(0, remaining).map(file => ({
        id: nextRefImageId(),
        file,
        name: file.name,
        previewUrl: URL.createObjectURL(file),
        sourceUrl: '',
        pending: false,
        origin: 'manual',
      }));
      return [...prev, ...toAdd];
    });
    return Math.min(images.length, Math.max(0, MAX_REFERENCE_IMAGES - refImages.length));
  }, [nextRefImageId, refImages.length]);

  const handleDragEnter = (e) => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingOver(true);
  };

  const handleDragOver = (e) => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e) => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) setIsDraggingOver(false);
  };

  const handleDrop = (e) => {
    if (draggingRefIdRef.current) {
      e.preventDefault();
      resetRefDragState();
      return;
    }
    if (!e.dataTransfer) return;
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingOver(false);
    var files = e.dataTransfer.files;
    if (selectedWorkflow === 'distribute') {
      // 智能铺货模式支持 Excel 拖入
      var excels = Array.from(files || []).filter(function(f) {
        return /\.(xlsx|xlsm)$/i.test(f.name);
      });
      if (excels.length) {
        addSmartDistributeFile(excels[0]);
      } else {
        if (files && files.length) addImageFiles(files);
      }
    } else {
      if (files && files.length) addImageFiles(files);
    }
  };

  const clearComposer = React.useCallback(() => {
    setText('');
    setSelectedSkill('');
    setSelectedCharacterIds([]);
    setSelectedWorkflow('chat');
    setFiles([]);
    clearRefImages();
    setTimeout(() => {
      const el = taRef.current;
      if (el) el.focus();
    }, 0);
  }, []);

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };
  const isSmartDistributeFile = function(file) {
    return file && /\.(xlsx|xlsm)$/i.test(file.name || '');
  };
  const addSmartDistributeFile = function(file) {
    if (!isSmartDistributeFile(file)) return false;
    const fileObj = { name: file.name, size: formatFileSize(file.size), file, kind: 'smart-distribute' };
    setFiles(function(prev) {
      return prev.filter(function(item) { return item.kind !== 'smart-distribute'; }).concat(fileObj);
    });
    return true;
  };
  const canSend = Boolean(text.trim() || files.length) && !isLoading;
  const getTaskDefinitions = React.useCallback(function() {
    return [
      { id: 'chat', label: '问答', iconKey: 'sparkles', workflow: 'chat', mode: '' },
      { id: 'gpt-image', label: 'GPT Image 2.6', iconKey: 'image', iconSrc: 'src/icon/openai.png', workflow: 'chat', mode: 'gpt-image-2.6' },
      { id: 'gpt-image-2', label: 'GPT Image 2', iconKey: 'image', iconSrc: 'src/icon/openai.png', workflow: 'chat', mode: 'gpt-image-2' },
      { id: 'nano-banana', label: 'Nano Banana Pro', iconKey: 'image', iconSrc: 'src/icon/gemini-color.png', workflow: 'chat', mode: 'nano-banana-pro' },
      { id: 'nano-banana-3', label: 'Nano Banana 3', iconKey: 'image', iconSrc: 'src/icon/gemini-color.png', workflow: 'chat', mode: 'nano-banana-3' },
      { id: 'seedream-5.5', label: 'Seedream 5.5', iconKey: 'image', iconSrc: 'src/icon/doubao.svg', workflow: 'chat', mode: 'seedream-5-5' },
      { id: 'distribute', label: '智能铺货', iconKey: 'grid', workflow: 'distribute', mode: '' },
      { id: 'special', label: '特殊品', iconKey: 'layers', workflow: 'chat', mode: template && template.is_special_full ? 'special_full' : 'special' },
    ];
  }, [template && template.is_special_full, isSeedreamMode, selectedMode]);
  const getTaskIcon = React.useCallback(function(iconKey) {
    return I[iconKey] || I.sparkles;
  }, []);
  const characterAvailable = agentEnabled || activeMode === 'ai-image' || Boolean(activeSkillInfo);
  const activeTaskLabel = activeMode === 'ai-image'
    ? (isSeedreamMode ? 'Seedream 5.5' : activeAiModel === 'nano-banana-3' ? 'Nano Banana 3' : activeAiModel === 'nano-banana-2.1' ? 'Nano Banana 3' : activeAiModel === 'nano-banana-pro' ? 'Nano Banana Pro' : activeAiModel === 'gpt-image-2' ? 'GPT Image 2' : 'GPT Image 2.6')
    : activeMode === 'special_full'
      ? '完整特殊品'
      : activeMode === 'special'
        ? '特殊品'
        : selectedWorkflow === 'compose'
          ? '智能铺品'
          : selectedWorkflow === 'distribute'
            ? '智能铺货'
          : selectedWorkflow === 'download'
            ? '花瓣下载'
            : '问答';
  const activeTaskIconKey = activeMode === 'ai-image'
    ? 'image'
    : activeMode === 'special' || activeMode === 'special_full'
      ? 'layers'
      : selectedWorkflow === 'compose' || selectedWorkflow === 'distribute'
        ? 'grid'
        : selectedWorkflow === 'download'
          ? 'download'
          : 'sparkles';
  const activeTaskIcon = getTaskIcon(activeTaskIconKey);
  const activeTaskIconSrc = activeMode === 'ai-image'
    ? (isSeedreamMode ? 'src/icon/doubao.svg' : activeAiModel.indexOf('nano-banana') === 0 ? 'src/icon/gemini-color.png' : 'src/icon/openai.png')
    : null;
  const qualityMap = { auto: '自动', medium: '中等', xhigh: '高', max: '最高' };
  const qualityTag = (activeAiModel === 'gpt-image-2.6' && aiQualityTier && aiQualityTier !== 'auto') ? (' · ' + (qualityMap[aiQualityTier] || aiQualityTier)) : '';
  const modeParamLabel = activeMode === 'ai-image'
    ? (aiRatio + ' · ' + aiQuality + (activeAiModel === 'gpt-image-2.6' ? (' · ' + ({ flare: '快速', sunburst: '优质' }[aiVariant] || aiVariant) + qualityTag) : ''))
    : activeMode === 'special_full'
      ? '线路 完整'
      : activeMode === 'special'
        ? ('线路 ' + (specialRouteMode === 'auto' ? '自动' : specialRouteMode === 'full' ? '完整' : '普通'))
        : selectedWorkflow === 'compose'
          ? (imageType ? ('素材 ' + (IMAGE_TYPES.find(t => t.key === imageType)?.label || imageType)) : '')
          : selectedWorkflow === 'distribute'
            ? (smartDistributeMode === 'patch' ? '方式 增量' : '方式 全量')
            : '';
  const isSub2ApiRoute = activeMode === 'ai-image' && (
    aiProvider === 'sub2api' ||
    (
      aiProvider === 'auto' &&
      (activeAiModel === 'gpt-image-2.6' || activeAiModel === 'gpt-image-2') &&
      (aiQuality === '1K' || !aiQuality) &&
      !(activeAiModel === 'gpt-image-2.6' && (aiQualityTier === 'max' || aiQualityTier === 'xhigh'))
    )
  );
  const selectedSettingBits = [
    activeSkillInfo ? ('$' + (activeSkillInfo.title || activeSkillInfo.name)) : '',
    activeSkillInfo ? '' : (agentEnabled ? 'Agent' : activeTaskLabel),
    agentEnabled ? '沉浸创作' : (activeMode === 'ai-image' ? '⚡ 智能' : ''),
    agentEnabled ? '' : modeParamLabel,
    (activeMode === 'ai-image' && normalizeBatchCount(aiBatchCount) > 1) ? ('x' + normalizeBatchCount(aiBatchCount)) : '',
    refImages.length > 0 ? ('ref ' + refImages.length + '/' + MAX_REFERENCE_IMAGES) : '',
    files.length > 0 ? ('文件 ' + files.length) : '',
  ].filter(Boolean);
  const composerPlaceholder = agentEnabled
    ? '说一句需求，例如：生成 3 张小红书风格的跑步海报图'
    : activeMode === 'ai-image'
      ? (activeAiModel.indexOf('nano-banana') === 0
        ? '描述要怎么编辑参考图，例如：保留鞋型，换成雨天街拍背景'
        : '描述想生成的画面，例如：电商主图，白色跑鞋，清爽科技感')
      : activeMode === 'special_full'
        ? 'ABAW023-6，飓风2 极限之力 雷暴篮球专业比赛鞋，5月20日 10点发售'
        : activeMode === 'special'
          ? 'ABAW023-6，飓风2 极限之力 雷暴篮球专业比赛鞋，5月20日 10点发售'
          : selectedWorkflow === 'compose'
            ? '上传表格后补充合成要求，例如：优先使用白底图，文案保持简洁'
            : selectedWorkflow === 'distribute'
              ? '上传或拖入 Excel（.xlsx / .xlsm），确认参数后发送生成铺货 JSON'
              : selectedWorkflow === 'download'
              ? '输入花瓣项目 ID 或链接，格式会自动识别'
              : '忘了怎么用？试试直接提问吧';
  // Agent 模式只在选了技能时显示状态栏（用来展示和取消技能），其余信息不需要
  const statusBarVisible = agentEnabled ? Boolean(activeSkillInfo) : Boolean(
    text.trim() ||
    selectedMode ||
    modeParamLabel ||
    refImages.length > 0 ||
    files.length > 0 ||
    activeSkillInfo ||
    skillMenuOpen ||
    (!agentEnabled && prototypePanel)
  );
  const minComposerHeight = statusBarVisible ? STATUS_COMPOSER_HEIGHT : COLLAPSED_COMPOSER_HEIGHT;
  minComposerHeightRef.current = minComposerHeight;
  const prototypeToolButton = function(panel, title, icon, label, options) {
    const open = prototypePanel === panel;
    return React.createElement('button', Object.assign({
      type: 'button',
      className: 'df-tool-btn',
      'data-active': open ? 'true' : 'false',
      onClick: function() { setPrototypePanel(open ? '' : panel); },
      onMouseDown: function(e) { e.preventDefault(); },  // 鼠标点击不抢焦点，避免按钮上出现浏览器的蓝色焦点框；键盘操作不受影响
      title: title,
      style: Object.assign({
        height: 36,
        minWidth: label ? 74 : 36,
        padding: label ? '0 12px' : 0,
        gap: 7,
        cursor: 'pointer',
        flexShrink: 0,
      }, options || {})
    }), icon, label ? React.createElement('span', { style: { fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' } }, label) : null);
  };
  const closeCharacterPanel = function() {
    setPrototypePanel('');
    if (taRef.current) taRef.current.focus();
  };
  const renderSkillMenu = function() {
    if (!skillMenuOpen || !agentSkills.length) return null;
    return React.createElement('div', {
      style: {
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 92,
        zIndex: 20,
        border: 'none',
        borderRadius: 16,
        background: 'color-mix(in oklab, var(--panel) 96%, transparent)',
        boxShadow: '0 18px 42px rgba(15, 23, 42, 0.07)',
        padding: 6,
        display: 'grid',
        gap: 6,
        maxHeight: 248,
        overflow: 'auto',
        backdropFilter: 'blur(14px)',
      }
    },
      filteredAgentSkills.length ? filteredAgentSkills.map(function(skill) {
        const active = activeSkillInfo && activeSkillInfo.name === skill.name;
        const cardDescription = skillCardDescription(skill);
        return React.createElement('button', {
          key: skill.name,
          type: 'button',
          onMouseDown: function(e) {
            e.preventDefault();
            selectAgentSkill(skill);
          },
          onClick: function(e) { e.preventDefault(); },
          style: {
            border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line-2)'),
            background: active ? 'color-mix(in oklab, var(--accent) 10%, var(--panel))' : 'var(--panel)',
            borderRadius: 14,
            padding: '9px 11px',
            textAlign: 'left',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 0,
            position: 'relative',
            boxShadow: 'none',
            transition: 'background 140ms, border-color 140ms, transform 140ms',
          }
        },
          React.createElement('span', {
            style: {
              width: 18,
              height: 18,
              borderRadius: 7,
              border: '1px solid var(--line-2)',
              color: 'var(--accent)',
              fontSize: 12,
              fontWeight: 800,
              lineHeight: '17px',
              textAlign: 'center',
              flexShrink: 0,
              background: 'var(--panel-2)',
            }
          }, '✦'),
          React.createElement('span', { style: { fontSize: 13, fontWeight: 750, color: 'var(--ink)', flexShrink: 0, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, truncateSkillText(skill.title || skill.name, 24)),
          cardDescription ? React.createElement('span', {
            style: {
              fontSize: 11,
              color: 'var(--ink-3)',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
            title: cardDescription,
          }, truncateSkillText(cardDescription, 18)) : null
        );
      }) : React.createElement('div', { style: { padding: 12, fontSize: 12, color: 'var(--ink-3)' } }, '没有匹配的 Skill')
    );
  };
  const protoChipStyle = function(active) {
    return {
      border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line-2)'),
      background: active ? 'var(--ink)' : 'var(--panel)',
      color: active ? 'var(--panel)' : 'var(--ink-2)',
      borderRadius: 999,
      padding: '6px 8px',
      fontSize: 11,
      fontWeight: 600,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      cursor: 'default',
      minHeight: 30,
    };
  };
  const protoPanelShell = function(children, width, options) {
    // width:
    // - 'fluid'  → 贴父容器左右，略缩进
    // - 'fill'   → 贴满父容器内容区（用于生图参数，对齐输入框）
    // - number   → 固定宽度
    const fluid = width === 'fluid';
    const fill = width === 'fill';
    const alignRight = Boolean(options && options.align === 'right');
    return React.createElement(React.Fragment, null,
      // 透明 backdrop：点击面板外任意位置自动关闭
      React.createElement('div', {
        key: 'backdrop',
        onClick: function() {
          setPrototypePanel('');
          setQuickPromptEditing(null);
        },
        style: {
          position: 'fixed', inset: 0, zIndex: 19,
        }
      }),
      React.createElement('div', {
        key: 'panel',
        style: {
          position: 'absolute',
          left: fill ? 0 : (fluid ? 8 : (alignRight ? 'auto' : 0)),
          right: fill ? 0 : (fluid ? 8 : (alignRight ? 0 : 'auto')),
          bottom: 58,
          width: fill || fluid ? 'auto' : (width || 360),
          maxWidth: fill || fluid ? 'none' : 'calc(100vw - 36px)',
          maxHeight: 'min(480px, calc(100vh - 100px))',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 14,
          border: '1px solid var(--line)',
          background: 'var(--panel)',
          boxShadow: '0 12px 28px rgba(25,24,20,0.08)',
          padding: fill ? '12px 12px 10px' : 14,
          zIndex: 20,
          overflow: 'hidden',
          boxSizing: 'border-box',
        }
      }, children)
    );
  };
  const protoSectionLabel = function(text) {
    return React.createElement('div', {
      className: 'mono',
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        margin: '12px 0 7px',
      }
    }, text);
  };
  const renderPrototypePanel = function() {
    if (!prototypePanel) return null;
    if (prototypePanel === 'task') {
      const tasks = getTaskDefinitions();
      return protoPanelShell(React.createElement(React.Fragment, null,
        React.createElement('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 } },
          React.createElement('div', { style: { fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--ink)' } }, '选择功能'),
          React.createElement('div', { className: 'mono', style: { fontSize: 11, color: 'var(--ink-3)' } }, 'live')
        ),
        React.createElement('div', { style: { marginTop: 10, display: 'flex', flexDirection: 'column', gap: 2 } },
          tasks.map(function(item) {
            const isAvailable = item.available !== false;
            const active = item.mode
              ? selectedMode === item.mode
              : (!selectedMode && selectedWorkflow === item.workflow);
            const IconComp = getTaskIcon(item.iconKey);
            return React.createElement('button', {
              key: item.label,
              type: 'button',
              disabled: !isAvailable,
              onClick: function() { if (isAvailable) selectWorkflow(item); },
              style: {
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                padding: '6px 10px',
                borderRadius: 8,
                background: active ? 'var(--panel-2)' : 'transparent',
                border: '1px solid ' + (active ? 'var(--line)' : 'transparent'),
                textAlign: 'left',
                cursor: isAvailable ? 'pointer' : 'not-allowed',
                opacity: isAvailable ? 1 : 0.4,
              }
            },
              // 品牌图标与系统图标统一放进 22px 圆形底；Gemini 四角星面积小，光学上放大 1px
              React.createElement('div', {
                style: {
                  width: 22,
                  height: 22,
                  flexShrink: 0,
                  borderRadius: 999,
                  background: 'var(--panel-2)',
                  color: 'var(--ink-3)',
                  display: 'grid',
                  placeItems: 'center',
                  opacity: isAvailable ? 1 : 0.5,
                }
              }, item.iconSrc
                ? React.createElement('img', { src: item.iconSrc, alt: '', style: { width: item.iconSrc.indexOf('gemini') >= 0 ? 15 : 14, height: item.iconSrc.indexOf('gemini') >= 0 ? 15 : 14, objectFit: 'contain', display: 'block' } })
                : React.createElement(IconComp, { size: 12 })),
              React.createElement('div', { style: { flex: 1, minWidth: 0 } },
                React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: 'var(--ink)' } }, item.label)
              )
            );
          })
        )
      ), 240);
    }
    if (prototypePanel === 'params') {
      const sizeItems = AI_RATIOS.map(function(ratio) { return [ratio, ratio === 'auto' ? '自动' : ratio]; });
      const ratioIconSize = function(key) {
        const base = 10;
        if (key === 'auto') return { w: base, h: base };
        const parts = String(key).split(':');
        const rw = parseFloat(parts[0]) || 1;
        const rh = parseFloat(parts[1]) || 1;
        if (rw >= rh) {
          return { w: base + 3, h: Math.max(6, Math.round((base + 3) * rh / rw)) };
        }
        return { w: Math.max(6, Math.round((base + 3) * rw / rh)), h: base + 3 };
      };
      const isImageParams = activeMode === 'ai-image';
      const isSpecialParams = activeMode === 'special' || activeMode === 'special_full';
      const isComposeParams = activeMode === 'compose';
      const isDistributeParams = activeMode === 'distribute';
      const paramsTitle = isImageParams ? '生图参数' : isSpecialParams ? '特殊品参数' : isComposeParams ? '合成参数' : isDistributeParams ? '铺货参数' : '问答参数';
      const batchCountValue = normalizeBatchCount(aiBatchCount);
      const imageFieldLabel = function(text, extraStyle) {
        return React.createElement('div', {
          style: Object.assign({
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--ink-2)',
            letterSpacing: '-0.01em',
            marginBottom: 8,
          }, extraStyle || {})
        }, text);
      };
      return protoPanelShell(React.createElement(React.Fragment, null,
        !isImageParams && React.createElement('div', { style: { fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--ink)' } }, paramsTitle),
        isImageParams && React.createElement(React.Fragment, null,
          imageFieldLabel(activeAiModel === 'gpt-image-2' || activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1' || isSeedreamMode ? '比例' : '尺寸'),
          React.createElement('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              gap: 6,
            }
          },
          sizeItems.map(function(item) {
              const active = aiRatio === item[0];
              const dims = ratioIconSize(item[0]);
              return React.createElement('button', {
                key: item[0],
                type: 'button',
                onClick: function() { setAiRatio(item[0]); },
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  width: '100%',
                  height: 30,
                  padding: '0 4px',
                  borderRadius: 9,
                  background: active ? 'var(--accent-soft)' : 'var(--panel)',
                  border: '1px solid ' + (active ? 'color-mix(in oklch, var(--accent) 45%, white)' : 'var(--line)'),
                  color: active ? 'var(--accent-ink)' : 'var(--ink-2)',
                  boxShadow: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: active ? 650 : 500,
                  letterSpacing: '-0.01em',
                  minWidth: 0,
                }
              },
                item[0] === 'auto'
                  ? (active
                      ? React.createElement(I.check, { size: 12, stroke: 2.2 })
                      : React.createElement('div', {
                          style: {
                            width: 10,
                            height: 10,
                            borderRadius: 2.5,
                            border: '1.5px solid currentColor',
                            opacity: 0.7,
                            flexShrink: 0,
                          }
                        }))
                  : React.createElement('div', {
                      style: {
                        width: dims.w,
                        height: dims.h,
                        borderRadius: 2,
                        border: '1.5px solid currentColor',
                        opacity: active ? 0.95 : 0.7,
                        flexShrink: 0,
                      }
                    }),
                React.createElement('span', {
                  style: {
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }
                }, item[1])
              );
            })
          ),
          activeAiModel === 'gpt-image-2.6' && React.createElement('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
              alignItems: 'start',
              marginTop: 12,
            }
          },
            React.createElement('div', null,
              imageFieldLabel('类型'),
              React.createElement('div', {
                style: {
                  display: 'flex',
                  width: '100%',
                  alignItems: 'stretch',
                  border: '1px solid var(--line)',
                  borderRadius: 9,
                  overflow: 'hidden',
                  background: 'var(--panel)',
                }
              },
                [['flare', '快速'], ['sunburst', '优质']].map(function(item, idx) {
                  const active = aiVariant === item[0];
                  return React.createElement('button', {
                    key: item[0],
                    type: 'button',
                    onClick: function() { setAiVariant(item[0]); },
                    style: {
                      flex: 1,
                      height: 30,
                      padding: 0,
                      border: 'none',
                      borderLeft: idx === 0 ? 'none' : '1px solid var(--line)',
                      background: active ? 'var(--ink)' : 'transparent',
                      color: active ? 'var(--panel)' : 'var(--ink-2)',
                      fontSize: 12,
                      fontWeight: active ? 700 : 550,
                      cursor: 'pointer',
                      letterSpacing: '-0.01em',
                    }
                  }, item[1]);
                })
              )
            ),
            React.createElement('div', null,
              imageFieldLabel('质量'),
              React.createElement('div', {
                style: {
                  display: 'flex',
                  width: '100%',
                  alignItems: 'stretch',
                  border: '1px solid var(--line)',
                  borderRadius: 9,
                  overflow: 'hidden',
                  background: 'var(--panel)',
                }
              },
                [['auto', '自动'], ['medium', '中等'], ['xhigh', '高'], ['max', '最高']].map(function(item, idx) {
                  const active = aiQualityTier === item[0];
                  return React.createElement('button', {
                    key: item[0],
                    type: 'button',
                    onClick: function() { setAiQualityTier(item[0]); },
                    style: {
                      flex: 1,
                      height: 30,
                      padding: 0,
                      border: 'none',
                      borderLeft: idx === 0 ? 'none' : '1px solid var(--line)',
                      background: active ? 'var(--ink)' : 'transparent',
                      color: active ? 'var(--panel)' : 'var(--ink-2)',
                      fontSize: 12,
                      fontWeight: active ? 700 : 550,
                      cursor: 'pointer',
                      letterSpacing: '-0.01em',
                    }
                  }, item[1]);
                })
              )
            )
          ),
          React.createElement('div', {
            style: {
              height: 1,
              background: 'var(--line)',
              margin: '12px 0 12px',
            }
          }),
          React.createElement('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
              alignItems: 'start',
            }
          },
            React.createElement('div', null,
              imageFieldLabel(activeAiModel === 'gpt-image-2' || activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1' || isSeedreamMode ? '分辨率' : '清晰度'),
              React.createElement('div', {
                style: {
                  display: 'flex',
                  width: '100%',
                  alignItems: 'stretch',
                  border: '1px solid var(--line)',
                  borderRadius: 9,
                  overflow: 'hidden',
                  background: 'var(--panel)',
                }
              },
                allowedAiQualities.map(function(q, idx) {
                  const disabled = !allowedAiQualities.includes(q);
                  const active = aiQuality === q;
                  return React.createElement('button', {
                    key: q,
                    type: 'button',
                    disabled: disabled,
                    onClick: function() { if (!disabled) setAiQuality(q); },
                    style: {
                      flex: 1,
                      height: 30,
                      padding: 0,
                      border: 'none',
                      borderLeft: idx === 0 ? 'none' : '1px solid var(--line)',
                      background: active ? 'var(--ink)' : 'transparent',
                      color: active ? 'var(--panel)' : 'var(--ink-2)',
                      fontSize: 12,
                      fontWeight: active ? 700 : 550,
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      opacity: disabled ? 0.4 : 1,
                      letterSpacing: '-0.01em',
                    }
                  }, q);
                })
              )
            ),
            React.createElement('div', null,
              imageFieldLabel('并发数 1-4 张'),
              React.createElement('div', {
                style: {
                  display: 'flex',
                  width: '100%',
                  alignItems: 'center',
                  height: 30,
                  border: '1px solid var(--line)',
                  borderRadius: 9,
                  overflow: 'hidden',
                  background: 'var(--panel)',
                }
              },
                React.createElement('button', {
                  type: 'button',
                  disabled: batchCountValue <= 1,
                  onClick: function() {
                    setAiBatchCount(String(Math.max(1, batchCountValue - 1)));
                  },
                  style: {
                    width: 34,
                    height: '100%',
                    display: 'grid',
                    placeItems: 'center',
                    color: batchCountValue <= 1 ? 'var(--ink-3)' : 'var(--ink-2)',
                    cursor: batchCountValue <= 1 ? 'not-allowed' : 'pointer',
                    fontSize: 15,
                    fontWeight: 500,
                    lineHeight: 1,
                    borderRight: '1px solid var(--line)',
                    background: 'transparent',
                    flexShrink: 0,
                  }
                }, '−'),
                React.createElement('div', {
                  style: {
                    flex: 1,
                    textAlign: 'center',
                    fontSize: 12,
                    fontWeight: 650,
                    color: 'var(--ink)',
                    letterSpacing: '-0.01em',
                  }
                }, String(batchCountValue)),
                React.createElement('button', {
                  type: 'button',
                  disabled: batchCountValue >= 4,
                  onClick: function() {
                    setAiBatchCount(String(Math.min(4, batchCountValue + 1)));
                  },
                  style: {
                    width: 34,
                    height: '100%',
                    display: 'grid',
                    placeItems: 'center',
                    color: batchCountValue >= 4 ? 'var(--ink-3)' : 'var(--ink-2)',
                    cursor: batchCountValue >= 4 ? 'not-allowed' : 'pointer',
                    fontSize: 15,
                    fontWeight: 500,
                    lineHeight: 1,
                    borderLeft: '1px solid var(--line)',
                    background: 'transparent',
                    flexShrink: 0,
                  }
                }, '+')
              )
            )
          )
        ),
        activeMode === 'chat' && React.createElement('div', {
          style: {
            marginTop: 12,
            padding: '12px',
            borderRadius: 12,
            background: 'var(--panel-2)',
            color: 'var(--ink-3)',
            fontSize: 12,
            lineHeight: 1.5,
          }
        }, '问答模式暂无额外参数，直接输入问题即可。'),
        isDistributeParams && React.createElement(React.Fragment, null,
          protoSectionLabel('铺货方式'),
          React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } },
            [
              { key: 'full', label: '全量', desc: '按 Sheet 依次返回' },
              { key: 'patch', label: '增量', desc: '仅黄/红标记内容' },
            ].map(function(item) {
              const active = smartDistributeMode === item.key;
              return React.createElement('button', {
                key: item.key,
                type: 'button',
                onClick: function() { setSmartDistributeMode(item.key); },
                style: {
                  cursor: 'pointer',
                  minHeight: 44,
                  padding: '8px 10px',
                  borderRadius: 12,
                  border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line-2)'),
                  background: active ? 'var(--ink)' : 'var(--panel)',
                  color: active ? 'var(--panel)' : 'var(--ink)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                  gap: 2,
                  textAlign: 'left',
                  boxShadow: 'none',
                }
              },
                React.createElement('span', { style: { fontSize: 12, fontWeight: 700, lineHeight: 1.1 } }, item.label),
                React.createElement('span', { style: { fontSize: 11, lineHeight: 1.2, color: active ? 'rgba(255,255,255,0.68)' : 'var(--ink-3)', fontWeight: 500 } }, item.desc)
              );
            })
          )
        ),
        isSpecialParams && React.createElement(React.Fragment, null,
          protoSectionLabel('模板线路'),
          React.createElement('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7 } },
            [
              { mode: 'auto', label: '自动' },
              { mode: 'special', label: '普通' },
              { mode: 'special_full', label: '完整' },
            ].map(function(item) {
              const active = item.mode === 'auto'
                ? (selectedMode === 'special' && specialRouteMode === 'auto')
                : item.mode === 'special'
                  ? (selectedMode === 'special' && specialRouteMode === 'normal')
                  : (selectedMode === 'special_full' && specialRouteMode === 'full');
              return React.createElement('button', {
                key: item.mode,
                type: 'button',
                onClick: function() {
                  setSpecialRouteMode(item.mode === 'special_full' ? 'full' : item.mode === 'special' ? 'normal' : 'auto');
                  setSelectedMode(item.mode === 'auto' ? 'special' : item.mode);
                  setSelectedSkill('');
                  setSelectedWorkflow('chat');
                  if (onRequestSpecialTemplate) {
                    onRequestSpecialTemplate(item.mode === 'special_full' ? 'full' : item.mode === 'special' ? 'normal' : 'auto');
                  }
                  setPrototypePanel('');
                  setTimeout(function() {
                    const el = taRef.current;
                    if (el) el.focus();
                  }, 0);
                },
                style: Object.assign({}, protoChipStyle(active), {
                  cursor: 'pointer',
                  borderRadius: 10,
                  minHeight: 36,
                })
              }, item.label);
            })
          )
        ),
        !isImageParams && !isSpecialParams && !isDistributeParams && activeMode !== 'chat' && React.createElement(React.Fragment, null,
          protoSectionLabel(isSpecialParams ? '特殊品输入' : '素材类型'),
          React.createElement('div', { style: { display: 'flex', gap: 7, flexWrap: 'wrap' } },
            IMAGE_TYPES.map(function(t) {
              return React.createElement('button', {
                key: t.key,
                type: 'button',
                onClick: function() { setImageType(t.key); },
                style: Object.assign({}, protoChipStyle(imageType === t.key), { cursor: 'pointer' })
              }, t.label);
            })
          ),
          protoSectionLabel('执行方式'),
          React.createElement('div', { style: { display: 'flex', gap: 7, flexWrap: 'wrap' } },
            React.createElement('div', { style: protoChipStyle(true) }, '当前模板'),
            React.createElement('div', { style: protoChipStyle(false) }, '自动匹配素材')
          )
        )
      ), isImageParams ? 'fill' : 'fluid');
    }
    if (prototypePanel === 'characters') {
      return protoPanelShell(React.createElement(window.CharacterPickerPanel, {
        cards: characterCards,
        loading: characterLoading,
        selectedIds: selectedCharacterIds,
        onToggle: function(card) { if (toggleCharacter(card)) closeCharacterPanel(); },
        onEdit: function(card) { setCharacterEditing(card); },
        onCreate: function() { setCharacterEditing({}); },
      }), 'fill');
    }
    if (prototypePanel === 'quick_prompts') {
      const filtered = quickPrompts.filter(function(p) {
        if (!quickPromptsSearch.trim()) return true;
        const kw = quickPromptsSearch.trim().toLowerCase();
        return String(p.content || '').toLowerCase().indexOf(kw) !== -1 ||
               String(p.title || '').toLowerCase().indexOf(kw) !== -1;
      });

      if (quickPromptEditing) {
        return protoPanelShell(React.createElement(React.Fragment, null,
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid var(--line)' } },
            React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
              React.createElement('button', {
                type: 'button',
                onClick: function() { setQuickPromptEditing(null); },
                style: { border: 'none', background: 'transparent', color: 'var(--ink-2)', cursor: 'pointer', padding: '2px 4px', fontSize: 12 }
              }, '← 返回'),
              React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: 'var(--ink)' } },
                quickPromptEditing.id ? '编辑常用语' : '新建常用语'
              )
            )
          ),
          React.createElement('div', { style: { marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 } },
            React.createElement('textarea', {
              rows: 5,
              autoFocus: true,
              value: quickPromptEditing.content || '',
              onChange: function(e) {
                const val = e.target.value;
                setQuickPromptEditing(function(prev) { return Object.assign({}, prev, { content: val }); });
              },
              placeholder: '输入常用提示词内容...',
              style: {
                width: '100%',
                padding: '10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--panel-2)',
                fontSize: 12,
                color: 'var(--ink)',
                outline: 'none',
                boxSizing: 'border-box',
                resize: 'vertical',
                fontFamily: 'inherit',
                lineHeight: 1.5,
              }
            }),
            React.createElement('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } },
              React.createElement('button', {
                type: 'button',
                onClick: function() { setQuickPromptEditing(null); },
                style: {
                  height: 28,
                  padding: '0 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'transparent',
                  color: 'var(--ink-2)',
                  fontSize: 12,
                  cursor: 'pointer',
                }
              }, '取消'),
              React.createElement('button', {
                type: 'button',
                disabled: quickPromptSaving || !String(quickPromptEditing.content || '').trim(),
                onClick: handleSaveQuickPrompt,
                style: {
                  height: 28,
                  padding: '0 14px',
                  borderRadius: 6,
                  border: 'none',
                  background: 'var(--ink)',
                  color: 'white',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: quickPromptSaving ? 'wait' : 'pointer',
                  opacity: !String(quickPromptEditing.content || '').trim() ? 0.5 : 1,
                }
              }, quickPromptSaving ? '保存中...' : '保存')
            )
          )
        ), 380, { align: 'right' });
      }

      return protoPanelShell(React.createElement(React.Fragment, null,
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 8, borderBottom: '1px solid var(--line)' } },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
            React.createElement(I.bookmark, { size: 14, style: { color: 'var(--ink)' } }),
            React.createElement('span', { style: { fontSize: 13, fontWeight: 700, color: 'var(--ink)' } }, '常用语'),
            React.createElement('span', {
              style: {
                fontSize: 11,
                fontWeight: 600,
                padding: '1px 6px',
                borderRadius: 999,
                background: 'var(--panel-2)',
                color: 'var(--ink-3)',
              }
            }, String(filtered.length))
          ),
          React.createElement('button', {
            type: 'button',
            onClick: function() {
              setQuickPromptEditing({ id: null, content: '' });
            },
            style: {
              height: 26,
              padding: '0 8px',
              borderRadius: 6,
              border: '1px solid var(--line)',
              background: 'var(--panel)',
              color: 'var(--ink)',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }
          },
            React.createElement(I.plus, { size: 10 }),
            '新建'
          )
        ),
        React.createElement('div', { style: { position: 'relative', marginTop: 10 } },
          React.createElement('input', {
            type: 'text',
            value: quickPromptsSearch,
            onChange: function(e) { setQuickPromptsSearch(e.target.value); },
            placeholder: '搜索常用语...',
            style: {
              width: '100%',
              height: 30,
              padding: '0 10px 0 28px',
              borderRadius: 8,
              border: '1px solid var(--line)',
              background: 'var(--panel-2)',
              fontSize: 12,
              color: 'var(--ink)',
              outline: 'none',
              boxSizing: 'border-box',
            }
          }),
          React.createElement('div', {
            style: {
              position: 'absolute',
              left: 8,
              top: 8,
              color: 'var(--ink-3)',
              pointerEvents: 'none',
              display: 'grid',
              placeItems: 'center',
            }
          }, React.createElement(I.search, { size: 13 }))
        ),
        React.createElement('div', {
          style: {
            marginTop: 10,
            maxHeight: 280,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }
        },
          quickPromptsLoading && quickPrompts.length === 0 ? React.createElement('div', {
            style: { padding: '24px 0', textAlign: 'center', color: 'var(--ink-3)', fontSize: 12 }
          }, '加载中...') : (
            filtered.length === 0 ? React.createElement('div', {
              style: { padding: '24px 0', textAlign: 'center', color: 'var(--ink-3)', fontSize: 12 }
            },
              React.createElement('div', null, quickPrompts.length === 0 ? '暂无常用语' : '未找到相关常用语'),
              quickPrompts.length === 0 ? React.createElement('button', {
                type: 'button',
                onClick: function() {
                  if (window.API && window.API.seedDefaultQuickPrompts) {
                    setQuickPromptsLoading(true);
                    window.API.seedDefaultQuickPrompts()
                      .then(function(res) { setQuickPrompts(res || []); })
                      .finally(function() { setQuickPromptsLoading(false); });
                  }
                },
                style: {
                  marginTop: 10,
                  padding: '5px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'var(--panel-2)',
                  color: 'var(--ink)',
                  fontSize: 11,
                  cursor: 'pointer',
                }
              }, '导入推荐预设') : null
            ) : filtered.map(function(p) {
              return React.createElement('div', {
                key: p.id,
                onClick: function() { insertPromptToComposer(p.content); },
                title: '点击直接填入输入框',
                style: {
                  padding: '9px 11px',
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  background: 'var(--panel-2)',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'background 120ms, border-color 120ms',
                },
                onMouseEnter: function(e) {
                  e.currentTarget.style.borderColor = 'var(--ink-3)';
                  e.currentTarget.style.background = 'var(--panel)';
                  const actions = e.currentTarget.querySelector('.qp-actions');
                  if (actions) actions.style.opacity = '1';
                },
                onMouseLeave: function(e) {
                  e.currentTarget.style.borderColor = 'var(--line)';
                  e.currentTarget.style.background = 'var(--panel-2)';
                  const actions = e.currentTarget.querySelector('.qp-actions');
                  if (actions) actions.style.opacity = '0';
                }
              },
                React.createElement('div', {
                  className: 'qp-actions',
                  style: {
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    opacity: 0,
                    transition: 'opacity 120ms',
                    background: 'var(--panel)',
                    padding: '2px',
                    borderRadius: 6,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                  }
                },
                  React.createElement('button', {
                    type: 'button',
                    title: '编辑',
                    onClick: function(e) {
                      e.stopPropagation();
                      setQuickPromptEditing(p);
                    },
                    style: {
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--ink-3)',
                      cursor: 'pointer',
                      display: 'grid',
                      placeItems: 'center',
                      padding: 0,
                    }
                  }, React.createElement(I.edit, { size: 11 })),
                  React.createElement('button', {
                    type: 'button',
                    title: '删除',
                    onClick: function(e) {
                      e.stopPropagation();
                      handleDeleteQuickPrompt(p.id);
                    },
                    style: {
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--ink-3)',
                      cursor: 'pointer',
                      display: 'grid',
                      placeItems: 'center',
                      padding: 0,
                    }
                  }, React.createElement(I.trash, { size: 11 }))
                ),
                React.createElement('div', {
                  style: {
                    fontSize: 12,
                    color: 'var(--ink)',
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                    paddingRight: 16,
                  }
                }, p.content)
              );
            })
          )
        )
      ), 380, { align: 'right' });
    }
    return null;
  };

  return (
    <div
      ref={composerRef}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        flexShrink: 0,
        borderTop: 'none',
        background: 'var(--panel)',
        position: 'relative',
        height: composerHeight || 'auto',
        minHeight: composerHeight ? minComposerHeight : undefined,
        display: 'flex', flexDirection: 'column',
      }}
    >
      {/* 拖拽上传遮罩 */}
      {isDraggingOver && (
        <div style={{
          position: 'absolute', inset: 8, zIndex: 50,
          background: 'oklch(0.96 0.03 275 / 0.78)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          border: '1.5px dashed var(--accent)',
          borderRadius: 16,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          gap: 6, pointerEvents: 'none',
        }}>
          <I.file size={26} style={{ color: 'var(--accent)' }}/>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-ink)' }}>
            松手添加文件
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>
            支持图片和 Excel（.xlsx / .xlsm）
          </div>
        </div>
      )}
      {/* 拖拽手柄 */}
      <div
        onMouseDown={handleDragStart}
        title="上下拖拽调整输入框高度"
        style={{
          height: 8,
          flexShrink: 0,
          cursor: 'ns-resize',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'transparent',
          userSelect: 'none',
        }}
      >
        <div style={{
          width: 28, height: 3, borderRadius: 999,
          background: 'var(--line)',
          transition: 'background 150ms',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--ink-3)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'var(--line)'; }}
        />
      </div>
      <div style={{
        margin: statusBarVisible ? '4px 31px -1px' : '0 31px 0',
        minHeight: statusBarVisible ? 36 : 0,
        maxHeight: statusBarVisible ? 36 : 0,
        borderRadius: '14px 14px 0 0',
        border: '1px solid ' + (statusBarVisible ? 'var(--line)' : 'transparent'),
        borderBottomColor: statusBarVisible ? 'var(--line)' : 'transparent',
        background: 'var(--panel)',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        flexShrink: 0,
        position: 'relative',
        zIndex: 2,
        opacity: statusBarVisible ? 1 : 0,
        overflow: 'hidden',
        pointerEvents: statusBarVisible ? 'auto' : 'none',
        transform: statusBarVisible ? 'translateY(0)' : 'translateY(6px)',
        transition: 'opacity 160ms ease, max-height 160ms ease, min-height 160ms ease, margin 160ms ease, transform 160ms ease, border-color 160ms ease',
      }}>
        <div style={{
          width: 6,
          height: 6,
          borderRadius: 999,
          background: isSub2ApiRoute ? 'var(--ok)' : (agentEnabled ? 'var(--ink)' : 'var(--accent)'),
          flexShrink: 0,
          transition: 'background 160ms ease',
        }} title={isSub2ApiRoute ? 'Sub2API 渠道' : undefined}/>
        <div style={{
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          flexWrap: 'nowrap',
          minWidth: 0,
          flex: 1,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}>
          {selectedSettingBits.map(function(bit, idx) {
            const isSkillBit = typeof bit === 'string' && bit.startsWith('$');
            if (isSkillBit) {
              return (
                <span key={idx} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  fontSize: 12, fontWeight: 600, color: 'var(--accent)',
                  whiteSpace: 'nowrap', flexShrink: 0,
                }}>
                  <I.wand size={12}/>
                  {bit.slice(1)}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSkill('');
                      setSkillMenuDismissed(true);
                      setText(function(prev) { return parseSkillInvocation(prev).prompt; });
                    }}
                    title="取消技能"
                    aria-label="取消技能"
                    style={{ width: 16, height: 16, display: 'grid', placeItems: 'center', borderRadius: 4, color: 'var(--ink-3)', cursor: 'pointer' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--panel-2)'; e.currentTarget.style.color = 'var(--ink)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--ink-3)'; }}
                  ><I.close size={10}/></button>
                </span>
              );
            }
            return (
              <span key={idx} style={{
                fontSize: 12,
                fontWeight: idx === 0 ? 600 : 400,
                color: idx === 0 ? 'var(--ink)' : 'var(--ink-3)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}>
                {bit}
              </span>
            );
          })}
        </div>
      </div>
      <div style={{
        flex: 1,
        margin: '0 12px 12px',
        borderRadius: 18,
        border: '1px solid var(--line)',
        background: 'var(--panel)',
        padding: statusBarVisible ? '18px 10px 10px' : '10px',
        display: 'flex', flexDirection: 'column', gap: 10,
        boxShadow: 'none',
        transition: 'box-shadow 150ms, border-color 150ms, transform 150ms',
        position: 'relative',
      }}>
        {renderPrototypePanel()}
        {characterEditing && React.createElement(window.CharacterEditorModal, {
          card: characterEditing,
          limits: characterLimits,
          onClose: function() { setCharacterEditing(null); },
          // 卡片已被别处改过或删掉：手里的版本作废，关掉弹窗并重新拉列表
          onStale: function() { setCharacterEditing(null); refreshCharacterCards(); },
          onSaved: function(card) {
            const isNew = !characterEditing.id;
            setCharacterEditing(null);
            // 先合入列表再选中，标签才能立刻显示
            setCharacterCards(function(prev) {
              return isNew ? [card].concat(prev) : prev.map(function(entry) { return entry.id === card.id ? card : entry; });
            });
            if (isNew && toggleCharacter(card)) closeCharacterPanel();
            window.dfToast('角色已保存', { tone: 'ok' });
          },
          onDeleted: function(card) {
            setCharacterEditing(null);
            setCharacterCards(function(prev) { return prev.filter(function(entry) { return entry.id !== card.id; }); });
            setSelectedCharacterIds(function(prev) { return prev.filter(function(id) { return id !== card.id; }); });
          },
        })}
        {renderSkillMenu()}

        <div style={{
          position: 'relative',
          width: '100%',
          flex: composerHeight ? 1 : undefined,
          minHeight: composerHeight ? 56 : 92,
          maxHeight: composerHeight ? undefined : 180,
        }}>
          {hasRefTag && (
            <div
              ref={overlayRef}
              style={{
                position: 'absolute',
                inset: 0,
                boxSizing: 'border-box',
                fontSize: 13,
                lineHeight: 1.45,
                fontFamily: 'inherit',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                margin: 0,
                padding: '2px 2px 0',
                pointerEvents: 'none',
                overflowY: 'auto',
                zIndex: 0,
              }}
            >
              {renderFormattedOverlayText(displayValue)}
            </div>
          )}
          <textarea
            className="composer-textarea"
            ref={taRef}
            value={displayValue}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            onScroll={handleScrollSync}
            onPaste={handlePaste}
            onClick={clampSelection}
            onSelect={clampSelection}
            onFocus={clampSelection}
            placeholder={composerPlaceholder}
            rows={2}
            style={{
              width: '100%',
              height: '100%',
              minHeight: 'inherit',
              maxHeight: 'inherit',
              boxSizing: 'border-box',
              fontSize: 13,
              lineHeight: 1.45,
              fontFamily: 'inherit',
              color: 'var(--ink)',
              caretColor: 'var(--ink)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              border: 'none',
              outline: 'none',
              resize: 'none',
              overflowY: 'auto',
              background: 'transparent',
              margin: 0,
              padding: '2px 2px 0',
              position: 'relative',
              zIndex: 1,
            }}
          />
        </div>
        <style>{`
          .composer-textarea::placeholder {
            color: oklch(0.62 0.02 80);
            font-style: normal;
            font-size: 13px;
            opacity: 1;
          }
        `}</style>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/*,.xlsx,.xlsm,.csv"
          multiple
          style={{ display: 'none' }}
        />

        {characterAvailable && selectedCharacters.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {selectedCharacters.map(function(card) {
              return (
                <span key={card.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 6px 0 3px', borderRadius: 99, border: '1px solid var(--line-2)', background: 'var(--panel-2)', maxWidth: 170 }}>
                  <window.CharacterAvatar src={card.avatar_url} size={22}/>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{card.name}</span>
                  <button type="button" onClick={function() { toggleCharacter(card); }} aria-label={'取消选择 ' + card.name} style={{ width: 16, height: 16, padding: 0, borderRadius: 99, border: 'none', background: 'transparent', color: 'var(--ink-3)', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
                    <I.close size={9} stroke={2.4}/>
                  </button>
                </span>
              );
            })}
            <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>参考图 {refImages.length} + 角色图 {characterImageCount} / {MAX_REFERENCE_IMAGES}</span>
          </div>
        )}

        {/* Reference images preview */ }
        {refImages.length > 0 && (
          <div
            onDragOver={handleRefStripDragOver}
            onDragLeave={handleRefStripDragLeave}
            onDrop={handleRefDrop}
            style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
          >
            {refImages.map((img, idx) => {
              const isOversized = referenceFileSize(img) > MAX_REFERENCE_IMAGE_BYTES;
              const isDraggingThis = Boolean(draggingRefId && draggingRefId === img.id);
              const showBeforeLine = Boolean(
                draggingRefId &&
                draggingRefId !== img.id &&
                refDropTarget &&
                refDropTarget.index === idx &&
                refDropTarget.position === 'before'
              );
              const showAfterLine = Boolean(
                draggingRefId &&
                draggingRefId !== img.id &&
                refDropTarget &&
                refDropTarget.index === idx &&
                refDropTarget.position === 'after'
              );
              const canReorder = refImages.length > 1;
              return (
                <div
                  key={img.id || idx}
                  draggable={canReorder}
                  onPointerDown={(e) => {
                    if (!(e.target && e.target.closest && e.target.closest('button'))) {
                      suppressRefDragRef.current = false;
                    }
                  }}
                  onDragStart={(e) => handleRefDragStart(e, img)}
                  onDragOver={(e) => handleRefItemDragOver(e, idx)}
                  onDrop={handleRefDrop}
                  onDragEnd={handleRefDragEnd}
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    cursor: canReorder ? (draggingRefId ? 'grabbing' : 'grab') : 'default',
                    opacity: isDraggingThis ? 0.38 : 1,
                    transform: isDraggingThis ? 'scale(0.94)' : 'none',
                    transition: 'opacity 120ms ease, transform 120ms ease',
                    userSelect: 'none',
                  }}
                  title={isOversized ? '超过 5MB，发送前需去掉' : (canReorder ? '拖拽可调整参考图顺序' : undefined)}
                >
                  {showBeforeLine && (
                    <span style={{
                      position: 'absolute', top: -1, bottom: -1, left: -4,
                      width: 2.5, borderRadius: 2,
                      background: 'var(--accent, #2563eb)',
                      boxShadow: '0 0 0 1px rgba(255,255,255,0.85)',
                      pointerEvents: 'none', zIndex: 3,
                    }} />
                  )}
                  {showAfterLine && (
                    <span style={{
                      position: 'absolute', top: -1, bottom: -1, right: -4,
                      width: 2.5, borderRadius: 2,
                      background: 'var(--accent, #2563eb)',
                      boxShadow: '0 0 0 1px rgba(255,255,255,0.85)',
                      pointerEvents: 'none', zIndex: 3,
                    }} />
                  )}
                  <img
                    src={img.previewUrl}
                    alt={`参考图${idx + 1}`}
                    draggable={false}
                    style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, border: isOversized ? '1px solid var(--danger)' : '1px solid var(--line)', pointerEvents: 'none' }}
                  />
                  {isOversized && (
                    <span style={{
                      position: 'absolute', top: 2, left: 2,
                      padding: '1px 3px', borderRadius: 3,
                      background: 'var(--danger)', color: 'white',
                      fontSize: 11, fontWeight: 700, lineHeight: 1, pointerEvents: 'none',
                    }}>5MB</span>
                  )}
                  <button
                    type="button"
                    draggable={false}
                    onPointerDown={() => { suppressRefDragRef.current = true; }}
                    onMouseDown={(e) => { e.stopPropagation(); suppressRefDragRef.current = true; }}
                    onPointerUp={() => { suppressRefDragRef.current = false; }}
                    onClick={() => { suppressRefDragRef.current = false; insertRefTag(idx); }}
                    title={`点击在 Prompt 中插入 @图片${idx + 1}`}
                    style={{
                      position: 'absolute', bottom: 2, left: 2,
                      padding: '1px 3px', borderRadius: 4,
                      background: 'rgba(20, 22, 40, 0.72)', color: 'white',
                      fontSize: 11, fontWeight: 600, lineHeight: 1, cursor: 'pointer',
                      backdropFilter: 'blur(4px)', border: 'none',
                    }}
                  >@{idx + 1}</button>
                  <button
                    type="button"
                    draggable={false}
                    onPointerDown={() => { suppressRefDragRef.current = true; }}
                    onMouseDown={(e) => { e.stopPropagation(); suppressRefDragRef.current = true; }}
                    onPointerUp={() => { suppressRefDragRef.current = false; }}
                    onClick={() => { suppressRefDragRef.current = false; removeRefImage(idx); }}
                    style={{
                      position: 'absolute', top: 0, right: 0,
                      transform: 'translate(50%, -50%)',
                      width: 16, height: 16, padding: 0, borderRadius: 99,
                      background: 'var(--ink)', color: 'white',
                      display: 'grid', placeItems: 'center',
                      cursor: 'pointer', border: 'none',
                    }}
                  ><I.close size={9} stroke={2.4}/></button>
                </div>
              );
            })}
            <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{refImages.length}/{MAX_REFERENCE_IMAGES}</span>
          </div>
        )}

        {files.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {files.map(function(item, idx) {
              return (
                <div key={idx} style={{
                  minWidth: 0,
                  maxWidth: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '6px 8px',
                  borderRadius: 10,
                  border: '1px solid var(--line)',
                  background: 'var(--panel-2)',
                  color: 'var(--ink)',
                }}>
                  <I.file size={13}/>
                  <span style={{ fontSize: 12, fontWeight: 600, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>{item.kind === 'smart-distribute' ? '待铺货' : item.size}</span>
                  <button
                    type="button"
                    onClick={function() { setFiles(function(prev) { return prev.filter(function(_, i) { return i !== idx; }); }); }}
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 999,
                      background: 'transparent',
                      color: 'var(--ink-3)',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      lineHeight: 1,
                      cursor: 'pointer',
                    }}
                  >×</button>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative', marginBottom: 4, flexShrink: 0 }}>
          {!agentEnabled && prototypeToolButton('task', '功能/模型选择：' + activeTaskLabel,
            activeTaskIconSrc
              ? React.createElement('img', { src: activeTaskIconSrc, alt: '', style: { width: 16, height: 16, borderRadius: 3, objectFit: 'contain' } })
              : React.createElement(activeTaskIcon, { size: 14 }),
            null, {
            width: 34,
            minWidth: 34,
            height: 34,
            background: 'transparent',
            color: 'var(--ink-2)',
          })}
          {!agentEnabled && prototypeToolButton('params', '参数设置', React.createElement(I.settings, { size: 14 }), null, {
            width: 34,
            minWidth: 34,
            height: 34,
          })}
          <button
            type="button"
            className="df-tool-btn"
            data-active={refImages.length > 0 ? 'true' : 'false'}
            onClick={() => fileInputRef.current?.click()}
            style={{
              height: 34,
              width: 34,
              minWidth: 34,
              padding: 0,
              cursor: 'pointer',
              gap: 7,
              flexShrink: 0,
            }}
            title={refImages.length > 0 ? `已附加 ${refImages.length} 张参考图` : (agentEnabled ? '附加参考图给 Agent' : '附加图片或文件')}
          >
            <I.paperclip size={14}/>
          </button>
          {characterAvailable && prototypeToolButton('characters', selectedCharacters.length ? ('已选 ' + selectedCharacters.length + ' 个角色') : '选择角色', React.createElement(I.user, { size: 14 }), null, Object.assign({
            width: 34,
            minWidth: 34,
            height: 34,
          }, selectedCharacters.length ? { color: 'var(--ink)' } : {}))}
          <div style={{ flex: 1 }}/>
          {prototypeToolButton('quick_prompts', '常用语', React.createElement(I.bookmark, { size: 14 }), null, {
            width: 34,
            minWidth: 34,
            height: 34,
          })}
          <button
            type="button"
            className="df-send-btn"
            data-ready={(canSend || (isLoading && onStop)) ? 'true' : 'false'}
            onClick={isLoading && onStop ? onStop : handleSend}
            title={isLoading && onStop ? '停止' : undefined}
            aria-label={isLoading && onStop ? '停止' : '发送'}
            style={{
              width: 34, height: 34,
              background: (canSend || (isLoading && onStop)) ? 'var(--ink)' : 'var(--line)',
              color: (canSend || (isLoading && onStop)) ? 'white' : 'var(--ink-3)',
              cursor: (canSend || (isLoading && onStop)) ? 'pointer' : 'default',
            }}>
            {isLoading && onStop ? (
              <I.stop size={14}/>
            ) : isLoading ? (
              <PixelGridLoader/>
            ) : (
              <I.arrowUp size={14} stroke={2.2}/>
            )}
          </button>
        </div>
      </div>


    </div>
  );
};

// ---------- Main ----------

const AGENT_MODE_KEY = 'designflow_agent_mode_enabled';
const AGENT2_SESSION_KEY = 'designflow_agent2_session_id';
const AGENT3_SESSION_KEY = 'designflow_agent3_session_id';

// Agent 版本配置解析器：必须等后端明确确认 enabled 后才可发送；配置失败时不假定 v3 可用，下次发送自动重试。
const createAgentConfigResolver = function(fetchConfig) {
  var state = { status: 'idle', enabled: false, isAdmin: false, promise: null };
  var resolve = function() {
    if (state.status === 'ready') {
      return Promise.resolve({ enabled: state.enabled, isAdmin: state.isAdmin });
    }
    if (state.promise) return state.promise;
    state.status = 'loading';
    state.promise = Promise.resolve()
      .then(function() { return fetchConfig(); })
      .then(function(cfg) {
        if (!cfg || typeof cfg.enabled !== 'boolean') {
          throw new Error('无法确认 Agent 配置状态');
        }
        state.status = 'ready';
        state.enabled = Boolean(cfg.enabled);
        state.isAdmin = Boolean(cfg.is_admin);
        state.promise = null;
        return { enabled: state.enabled, isAdmin: state.isAdmin };
      })
      .catch(function(err) {
        state.status = 'failed';
        state.enabled = false;
        state.promise = null;
        throw err;
      });
    return state.promise;
  };
  var reset = function() {
    state = { status: 'idle', enabled: false, isAdmin: false, promise: null };
  };
  var getState = function() {
    return { status: state.status, enabled: state.enabled, isAdmin: state.isAdmin };
  };
  return { resolve: resolve, reset: reset, getState: getState };
};

// A lost response does not prove rejection. Read persisted events before allowing
// another submission; never replay an uncertain POST automatically.
const reconcileAgentSubmission = async function(opts) {
  var pending = opts.turnRef.uncertainSubmission;
  if (!pending) return false;
  var data = await opts.fetchSession(pending.sessionId, pending.afterSeq);
  var accepted = false;
  ((data && data.events) || []).forEach(function(ev) {
    if (pending.requestId && ev.payload && ev.payload.request_id === pending.requestId && Number(ev.seq) > pending.afterSeq &&
        (pending.mode === 'answer' ? ev.type === 'input.answered' && ev.turn_id === pending.waitingTurnId : ev.type === 'turn.started')) {
      accepted = true;
    }
    opts.onEvent(ev);
  });
  var active = data && data.active_turn;
  if (active && active.status === 'running' && !accepted) {
    throw new Error('暂时无法确认任务是否已提交，请稍后查看对话记录。');
  }
  opts.turnRef.turnId = active && active.status === 'running' ? active.id : '';
  opts.turnRef.waitingTurnId = active && active.status === 'waiting_user' ? active.id : '';
  opts.turnRef.uncertainSubmission = null;
  if (accepted && (pending.onAccepted || opts.onAccepted)) (pending.onAccepted || opts.onAccepted)();
  return accepted;
};

// 发送前原子准备目标会话（仅面向 Agent v3，v2 仅作历史只读查看）：
// 1. 先等待后端确认 v3 可用（若后端明确返回不可用，报错暂停并保留草稿，绝不回退写入 v2）；
// 2. 在旧版只读会话中发送时，必须先成功创建新 v3 会话 ID，再原子切换只读态/会话 ID/界面，失败保留旧对话且绝不复用旧 v2 ID。
const prepareAgentSendTarget = async function(opts) {
  var cfg = await opts.configResolver.resolve();
  if (!cfg || !cfg.enabled) {
    throw new Error('Agent 服务暂时不可用，请稍后重试');
  }
  var isLegacy = Boolean(opts.isLegacyReadonly);
  if (opts.onConfigResolved) opts.onConfigResolved(cfg);

  if (!isLegacy && opts.waitingTurnId) {
    return {
      mode: 'answer',
      useV3: true,
      waitingTurnId: opts.waitingTurnId,
      sessionId: opts.currentSessionId || '',
      promotedFromLegacy: false,
    };
  }

  if (isLegacy) {
    var fresh = await opts.createV3Session();
    if (!fresh || !fresh.id) throw new Error('创建新对话失败，请稍后重试');
    if (opts.onPromoteFromLegacy) opts.onPromoteFromLegacy(fresh.id, true);
    return {
      mode: 'message',
      useV3: true,
      sessionId: fresh.id,
      promotedFromLegacy: true,
    };
  }

  var activeId = (opts.getActiveSessionId ? opts.getActiveSessionId(true) : opts.currentSessionId) || '';
  if (activeId) {
    return {
      mode: 'message',
      useV3: true,
      sessionId: activeId,
      promotedFromLegacy: false,
    };
  }

  var created = await opts.createV3Session();
  if (!created || !created.id) throw new Error('创建新对话失败，请稍后重试');
  if (opts.onNewSessionCreated) opts.onNewSessionCreated(created.id, true);
  return {
    mode: 'message',
    useV3: true,
    sessionId: created.id,
    promotedFromLegacy: false,
  };
};
const AGENT2_TOOL_LABELS = {
  generate_image: '生成图片', analyze_image: '看图', load_skill: '加载技能', plan_skill: '执行步骤', plan_workflow: '执行步骤',
  read_skill_file: '读取技能资料', use_skill_image: '读取技能参考图', run_skill_script: '运行技能脚本', list_shared_folder: '查看共享文件夹',
  use_shared_images: '共享盘取图', read_table: '读取表格', check_prices: '价格文案核对', special_compose: '特殊品合成', remember: '记忆',
  remove_background: '抠图', find_product_images: '素材库取图', fill_background: '换底色', upscale_image: '高清放大', vectorize_image: '转矢量图',
  split_layers: '拆分 PSD 图层', outpaint_image: '扩图', outfit_change: 'AI 换装',
};
// 回复末尾的 [[NEXT: ...]] 由界面渲染成快捷按钮；流式过程中先把它隐藏
const agent2StripNext = function(text) { return String(text || '').replace(/\[\[[\s\S]*$/, '').trimEnd(); };
const AGENT2_MODEL_NAMES = {
  'gpt-image-2.6': 'GPT Image 2.6', 'gpt-image-2.5': 'GPT Image 2.5', 'gpt-image-2': 'GPT Image 2', 'nano-banana-pro': 'Nano Banana Pro',
  'nano-banana-3': 'Nano Banana 3', 'nano-banana-3-ext': 'Nano Banana 3', 'gemini-nano-banana-3': 'Nano Banana 3', 'nano-banana-2.1': 'Nano Banana 2.1', 'seedream-5-5': 'Seedream 5.5', 'seedream-5.5': 'Seedream 5.5', 'seedream-5.0-pro': 'Seedream 5.0 Pro', 'seedream-5.0-flash': 'Seedream 5.0 Flash',
};
const AGENT2_TERMINAL = { 'turn.finished': true, 'turn.failed': true, 'turn.cancelled': true, 'input.required': true };
const agent2Sleep = function(ms) { return new Promise(function(resolve) { setTimeout(resolve, ms); }); };
const agent2AbsUrl = function(u) { return u && u.charAt(0) === '/' ? ((window.API_BASE || window.location.origin) + u) : (u || ''); };

// 用户消息里随附的上传：图片显示缩略图，表格显示文件名标签
const agent2UploadDisplay = function(uploads) {
  var list = Array.isArray(uploads) ? uploads : [];
  return {
    refPreviews: list.filter(function(u) { return u.kind !== 'table'; }).map(function(u) { return agent2AbsUrl(u.url); }),
    attachments: list.filter(function(u) { return u.kind === 'table'; }).map(function(u) { return u.name || '表格'; }),
  };
};

// 新版 Agent 的事件 → 现有消息格式。实时推送和历史回放共用这一个归约函数。
const agent2Reduce = function(msgs, ev) {
  var p = (ev && ev.payload) || {};
  var prevThinking = msgs.find(function(m) { return m.a2Thinking; });
  var list = msgs.filter(function(m) { return !m.a2Thinking; });
  var thinking = { who: 'ai', type: 'thinking', meta: 'Agent', text: '正在思考…', a2Thinking: true, startedAt: (prevThinking && prevThinking.startedAt) || Date.now() };
  var updateCard = function(callId, fn) {
    return list.map(function(m) { return m.type === 'agent2-tool' && m.callId === callId ? fn(m) : m; });
  };
  var lastTextIdx = function() {
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].a2Text) return i;
      if (list[i].who === 'user') return -1;
    }
    return -1;
  };
  switch (ev && ev.type) {
    case 'turn.started':
      return list.concat([{
        who: 'user', text: p.text || '',
        refPreviews: agent2UploadDisplay(p.uploads).refPreviews,
        attachments: agent2UploadDisplay(p.uploads).attachments,
        characters: p.characters || [],
      }, thinking]);
    case 'message.delta': {
      var last = list[list.length - 1];
      if (last && last.a2Text && !last.a2Closed) {
        var raw = (last.a2Raw || '') + (p.text || '');
        return list.slice(0, -1).concat([Object.assign({}, last, { a2Raw: raw, text: agent2StripNext(raw) })]);
      }
      return list.concat([{ who: 'ai', meta: 'Agent', a2Text: true, a2Raw: p.text || '', text: agent2StripNext(p.text) }]);
    }
    case 'message.reset': {
      // Drafts are buffered by the server. Never retract an already visible reply,
      // including while replaying old events that lack the draft_only marker.
      return list;
    }
    case 'tool.started':
      return list.map(function(m) { return m.a2Text ? Object.assign({}, m, { a2Closed: true }) : m; }).concat([{
        who: 'ai', meta: 'Agent', type: 'agent2-tool', callId: p.call_id, tool: p.tool, args: p.args || {},
        status: 'running', progress: {}, log: '', images: [], startedAt: Date.now(),
      }]);
    case 'tool.progress':
      return updateCard(p.call_id, function(m) {
        if (p.message) return Object.assign({}, m, { log: p.message });
        var progress = Object.assign({}, m.progress);
        progress[p.index || 0] = p.progress || 0;
        return Object.assign({}, m, { progress: progress });
      });
    case 'artifact.created':
      return updateCard(p.call_id, function(m) {
        var art = p.artifact || {};
        // 后台补回（服务重启、等待超时后完成）：卡片从失败/中断转为完成
        var recovered = p.recovered ? { status: 'done', recovered: true } : {};
        // PSD、SVG 等文件只给下载，不当图片展示
        if (art.kind === 'file') return Object.assign({}, m, { files: (m.files || []).concat([art]) }, recovered);
        var images = m.images.concat([art]).sort(function(a, b) { return (a.position || 0) - (b.position || 0); });
        return Object.assign({}, m, { images: images }, recovered);
      });
    case 'context.compacting':
      return list.concat([Object.assign({}, thinking, { text: '对话较长，正在整理较早的内容…' })]);
    case 'tool.finished': {
      var res = p.result || {};
      var isV3UiChannel = ev && ev.channel === 'ui';
      var hidden = isV3UiChannel
        ? Boolean(p.hidden || res.hidden)
        : Boolean(p.hidden || res.hidden || (!p.ok && isInternalAgentToolError(p.tool, res)));
      var displayRes = (!hidden && !p.ok && typeof res.error === 'string' && !isV3UiChannel)
        ? Object.assign({}, res, { error: sanitizeAgentToolError(res.error) })
        : res;
      var done = hidden
        ? list.filter(function(m) { return !(m.type === 'agent2-tool' && m.callId === p.call_id); })
        : updateCard(p.call_id, function(m) {
            return Object.assign({}, m, { status: p.ok ? 'done' : 'failed', result: displayRes, durationMs: p.duration_ms });
          });
      var stillRunning = done.some(function(m) { return m.type === 'agent2-tool' && m.status === 'running'; });
      return stillRunning ? done : done.concat([thinking]);
    }
    case 'input.required': {
      var structOpts = Array.isArray(p.structured_options) && p.structured_options.length ? p.structured_options : null;
      var choices = structOpts
        ? structOpts.map(function(o) { return { label: o.label, value: o.label, choicePayload: o }; })
        : (p.options || []).map(function(o) { return { label: o, value: o }; });
      return list.concat([{
        who: 'ai', meta: 'Agent', text: p.question || '', a2Ask: ev.turn_id,
        choices: choices,
      }]);
    }
    case 'input.answered':
      return list.map(function(m) { return m.a2Ask ? Object.assign({}, m, { choices: [] }) : m; })
        .concat([Object.assign({ who: 'user', text: p.answer || '' }, agent2UploadDisplay(p.uploads)), thinking]);
    case 'suggestions': {
      var actions = (p.options || []).map(function(o) { return { label: o, value: o }; });
      var si = lastTextIdx();
      if (si < 0) return list;
      return list.map(function(m, i) { return i === si ? Object.assign({}, m, { quickActions: actions }) : m; });
    }
    case 'turn.finished': {
      var fi = lastTextIdx();
      if (fi < 0) return list;
      if (p.text == null || !String(p.text).trim()) {
        return list.map(function(m, i) { return i === fi ? Object.assign({}, m, { a2Closed: true }) : m; });
      }
      var closed = list.map(function(m, i) { return i === fi ? Object.assign({}, m, { a2Closed: true }) : m; });
      if (agent2StripNext(list[fi].text) === agent2StripNext(p.text)) return closed;
      return closed.concat([{ who: 'ai', meta: 'Agent', a2Text: true, a2Closed: true,
        a2Raw: p.text, text: agent2StripNext(p.text) }]);
    }
    case 'turn.failed':
    case 'turn.cancelled': {
      var stopped = ev.type === 'turn.cancelled';
      var settled = list.map(function(m) {
        return m.type === 'agent2-tool' && m.status === 'running'
          ? Object.assign({}, m, { status: stopped ? 'stopped' : 'failed', log: '' })
          : m;
      });
      return settled.concat([{ who: 'ai', meta: 'Agent', text: stopped ? '已停止。' : ('出错了：' + (p.message || '未知错误')) }]);
    }
    default:
      return msgs;
  }
};

const Chat = ({ template, onComposeComplete, user, onRequestSpecialTemplate, seedPrompt, onSeedConsumed, canvasReferenceSelection, quickEditRequest, onPendingImagesChange }) => {
  const [messages, setMessages] = React.useState([]);
  // 实时把正在生成的图片占位信息同步给画布（纯临时 UI，不落库）
  React.useEffect(() => {
    if (!onPendingImagesChange) return;
    const pending = [];
    messages.forEach((m, mi) => {
      if (!m) return;
      if (m.type === 'ai-image-generating' && m.status !== 'done' && m.status !== 'failed') {
        const batchImages = Array.isArray(m.images) && m.images.length > 0 ? m.images : null;
        if (batchImages) {
          // 已出图的槽位会立即作为真实图元落位画布并可选中，占位层只保留仍在生成中的槽位
          batchImages.forEach((im, bi) => {
            if (im && im.status !== 'done' && im.status !== 'failed') {
              pending.push({
                id: 'ai-' + (m.startedAt || mi) + '-' + bi,
                label: m.model || '生成中',
                aspectRatio: m.size || '1:1',
                startedAt: m.startedAt || Date.now(),
                seed: bi,
              });
            }
          });
        } else {
          const count = Math.max(1, Number(m.batchCount) || 1);
          for (let ci = 0; ci < count; ci++) {
            pending.push({
              id: 'ai-' + (m.startedAt || mi) + '-' + ci,
              label: m.model || '生成中',
              aspectRatio: m.size || '1:1',
              startedAt: m.startedAt || Date.now(),
              seed: ci,
            });
          }
        }
      } else if (m.type === 'agent2-tool' && m.status === 'running') {
        const args = m.args || {};
        if (m.tool === 'generate_image') {
          const doneByPos = {};
          (m.images || []).forEach((im) => { doneByPos[im.position || 0] = im; });
          const reqImages = Array.isArray(args.images) && args.images.length > 0 ? args.images : [{}];
          reqImages.forEach((item, idx) => {
            if (doneByPos[idx]) return;
            pending.push({
              id: 'agent-' + (m.callId || mi) + '-' + idx,
              label: (item && item.label) || 'Agent 生图',
              aspectRatio: args.aspect_ratio || '1:1',
              startedAt: m.startedAt || Date.now(),
              seed: idx,
            });
          });
        } else if (m.tool === 'outfit_change' || m.tool === 'outpaint_image' || m.tool === 'upscale_image' || m.tool === 'remove_background' || m.tool === 'fill_background') {
          if (Array.isArray(m.images) && m.images.length > 0) return;
          pending.push({
            id: 'agent-' + (m.callId || mi) + '-0',
            label: AGENT2_TOOL_LABELS[m.tool] || 'Agent 出图',
            aspectRatio: args.aspect_ratio || '1:1',
            startedAt: m.startedAt || Date.now(),
            seed: 0,
          });
        }
      }
    });
    onPendingImagesChange(pending);
  }, [messages, onPendingImagesChange]);
  React.useEffect(() => () => { if (onPendingImagesChange) onPendingImagesChange([]); }, [onPendingImagesChange]);
  const [defaultMessages, setDefaultMessages] = React.useState([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [lastSubmittedMessage, setLastSubmittedMessage] = React.useState('');
  const [currentAiChatId, setCurrentAiChatId] = React.useState('');
  const [composerResetKey, setComposerResetKey] = React.useState(0);
  const [greetingResetKey, setGreetingResetKey] = React.useState(0);
  const [agentEnabled, setAgentEnabled] = React.useState(function() {
    try { return localStorage.getItem(AGENT_MODE_KEY) === '1'; } catch (e) { return false; }
  });
  const [agentV3Available, setAgentV3Available] = React.useState(false);
  const [agentV3ConfigLoaded, setAgentV3ConfigLoaded] = React.useState(false);
  const [agentV3IsAdmin, setAgentV3IsAdmin] = React.useState(false);
  const [agentLegacyReadonly, setAgentLegacyReadonly] = React.useState(false);
  const agentV3Active = Boolean(agentV3ConfigLoaded && agentV3Available);
  const agentV3Ready = agentV3ConfigLoaded;
  const agentConfigResolverRef = React.useRef(null);
  if (!agentConfigResolverRef.current) {
    agentConfigResolverRef.current = createAgentConfigResolver(function() {
      if (!window.API || !window.API.getAgent3Config) {
        return Promise.resolve({ enabled: false, is_admin: false });
      }
      return window.API.getAgent3Config();
    });
  }
  const [traceModal, setTraceModal] = React.useState(null);
  const [agentSessionId, setAgentSessionId] = React.useState(function() {
    try {
      return localStorage.getItem(AGENT3_SESSION_KEY) || '';
    } catch (e) { return ''; }
  });
  // turnId：当前轮次；waitingTurnId：Agent 正在等用户回答的轮次
  const agentTurnRef = React.useRef({ turnId: '', waitingTurnId: '' });
  // cursor：当前会话的事件游标（见 agent2Cursor.js）；followToken 变化时停止旧的轮询
  const agentStreamRef = React.useRef({ followToken: 0, cursor: window.Agent2Cursor.create('') });
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [historySessions, setHistorySessions] = React.useState([]);
  const [hoveredHistoryId, setHoveredHistoryId] = React.useState('');
  // 删除需在同一行点两次：第一次进入确认态，第二次执行
  const [confirmDeleteId, setConfirmDeleteId] = React.useState('');
  const [publishDialog, setPublishDialog] = React.useState(null);
  const [localSeed, setLocalSeed] = React.useState(null);
  const [agentSkills, setAgentSkills] = React.useState([]);
  const historyWrapRef = React.useRef(null);
  const [modeMenuOpen, setModeMenuOpen] = React.useState(false);
  const modeMenuRef = React.useRef(null);
  const feedbackStartedAt = React.useRef(Date.now());
  const previousTaskStates = React.useRef(new Map());
  const notifiedMessages = React.useRef(new Set());
  React.useEffect(() => {
    const states = new Map();
    messages.forEach((m, i) => {
      const key = m.startedAt || m.jobId || m.id;
      if (key) {
        const previous = previousTaskStates.current.get(key);
        if (m.status === 'failed' && previous !== 'failed' && (previous || m.startedAt >= feedbackStartedAt.current)) {
          window.dfError(m.error, '本次任务未完成，请稍后查看任务记录。', { key: 'task:' + key });
        }
        states.set(key, m.status);
      }
      if (m.feedbackAt >= feedbackStartedAt.current && !notifiedMessages.current.has(m.feedbackAt)) {
        notifiedMessages.current.add(m.feedbackAt);
        window.dfError(m.feedbackError, '本次操作未完成，请稍后再试。');
      }
    });
    previousTaskStates.current = states;
  }, [messages]);


  // Extract required fields from template slots (e.g., "slot/product_1/name" -> "name")
  const getTemplateFields = React.useCallback((t) => {
    if (!t || !t.slots || t.slots.length === 0) return ['name'];
    const fields = new Set();
    t.slots.forEach(s => {
      const parts = (s.name || '').split('/');
      if (parts.length >= 3) {
        fields.add(parts[2]); // e.g., "name" from "slot/product_1/name"
      }
    });
    const result = Array.from(fields);
    return result.length > 0 ? result : ['name'];
  }, []);

  const templateFields = getTemplateFields(template);

  // 刷新后保持上次选择的模式
  React.useEffect(function() {
    try { localStorage.setItem(AGENT_MODE_KEY, agentEnabled ? '1' : '0'); } catch (e) {}
  }, [agentEnabled]);

  React.useEffect(function() {
    if (!user) return;
    var cancelled = false;
    var resolver = agentConfigResolverRef.current;
    resolver.reset();
    setAgentV3ConfigLoaded(false);
    resolver.resolve().then(function(cfg) {
      if (cancelled) return;
      setAgentV3Available(Boolean(cfg.enabled));
      setAgentV3IsAdmin(Boolean(cfg.isAdmin));
      if (!cfg.enabled) {
        try { setAgentSessionId(localStorage.getItem(AGENT2_SESSION_KEY) || ''); } catch (e) {}
      }
      setAgentV3ConfigLoaded(true);
    }).catch(function() {
      if (cancelled) return;
      // 配置获取失败时不假定 v3 已启用；保持未就绪态，发送时会自动重查配置
      setAgentV3Available(false);
      setAgentV3ConfigLoaded(false);
    });
    return function() { cancelled = true; };
  }, [user]);

  React.useEffect(function() {
    if (!agentV3Ready || agentLegacyReadonly) return;
    try {
      var key = agentV3Active ? AGENT3_SESSION_KEY : AGENT2_SESSION_KEY;
      if (agentSessionId) localStorage.setItem(key, agentSessionId);
      else localStorage.removeItem(key);
    } catch (e) {}
  }, [agentSessionId, agentV3Active, agentV3Ready, agentLegacyReadonly]);

  const pushAgentImagesToCanvas = React.useCallback(function(result) {
    var items = (result && Array.isArray(result.images)) ? result.images : [];
    if (!items.length || !onComposeComplete) return;
    // Agent 是多轮对话，结果放进画布但不自动选中，避免每轮把上一批图带成参考图；用户在画布上手动点选仍会带上
    onComposeComplete(null, null, items.map(function(im) {
      return { url: im.url, prompt: im.label || '', originalPrompt: im.label || '', model: 'agent', jobId: im.id || '', createdAt: Date.now() };
    }), null, { select: false });
  }, [onComposeComplete]);

  // 切换会话身份（新建、删除、加载、首次创建）时换新游标：每个会话的 seq 都从 1 开始
  const resetAgentCursor = React.useCallback(function(sessionId) {
    var st = agentStreamRef.current;
    st.followToken++;
    st.cursor = window.Agent2Cursor.create(sessionId);
  }, []);

  // 实时推送和续接轮询共用：应用一个事件，返回它是否结束了当前轮次
  const applyAgentEvent = React.useCallback(function(ev) {
    var cursor = agentStreamRef.current.cursor;
    if (!window.Agent2Cursor.accept(cursor, ev)) return false;
    if (ev.turn_id && !AGENT2_TERMINAL[ev.type] && ev.type !== 'artifact.created') agentTurnRef.current.turnId = ev.turn_id;
    if (ev.type === 'input.required') agentTurnRef.current.waitingTurnId = ev.turn_id;
    if (ev.type === 'input.answered' || (AGENT2_TERMINAL[ev.type] && ev.type !== 'input.required')) agentTurnRef.current.waitingTurnId = '';
    setMessages(function(msgs) { return agent2Reduce(msgs, ev); });
    var p = ev.payload || {};
    // 每生成完一张图片立即按图片 ID 交付到画布（立即可选中操作，同时由 deliverOnce 避免重复落位）
    if (ev.type === 'artifact.created' && p.artifact && p.artifact.kind !== 'file' && p.artifact.url) {
      var artKey = 'img:' + (p.artifact.id || p.artifact.url);
      if (window.Agent2Cursor.deliverOnce(cursor, artKey)) {
        pushAgentImagesToCanvas({ images: [p.artifact] });
      }
    }
    if (ev.type === 'tool.finished' && p.ok && window.Agent2Cursor.deliverOnce(cursor, 'call:' + p.call_id)) {
      var resultImages = (p.result && Array.isArray(p.result.images)) ? p.result.images : [];
      var undelivered = resultImages.filter(function(im) {
        if (!im || !im.url) return false;
        return window.Agent2Cursor.deliverOnce(cursor, 'img:' + (im.id || im.url));
      });
      if (undelivered.length) {
        pushAgentImagesToCanvas({ images: undelivered });
      }
    }
    return !!AGENT2_TERMINAL[ev.type];
  }, [pushAgentImagesToCanvas]);

  // 按 seq 补拉事件。busy：这一轮仍在运行（刷新或断线后），期间锁定输入并保留停止按钮；
  // 轮次结束后如果还有后台生图未完成（例如服务重启后在恢复），继续低频轮询，补回的图片自动出现。
  const followAgentTurn = React.useCallback(async function(sessionId, busy) {
    var st = agentStreamRef.current;
    var token = ++st.followToken;
    var release = function() {
      if (!busy) return;
      busy = false;
      setMessages(function(msgs) { return msgs.filter(function(m) { return !m.a2Thinking; }); });
      setIsLoading(false);
    };
    if (busy) setIsLoading(true);
    try {
      while (st.followToken === token) {
        await agent2Sleep(busy ? 1500 : 4000);
        if (st.followToken !== token) return;
        var data;
        try {
          var pollV3 = Boolean(agentConfigResolverRef.current && agentConfigResolverRef.current.getState().enabled);
          data = pollV3
            ? await window.API.getAgent3Session(sessionId, st.cursor.floor)
            : await window.API.getAgent2Session(sessionId, st.cursor.floor);
        } catch (e) { continue; }
        if (st.followToken !== token) return;
        var ended = false;
        ((data && data.events) || []).forEach(function(ev) { if (applyAgentEvent(ev)) ended = true; });
        var running = !!(data && data.active_turn && data.active_turn.status === 'running');
        agentTurnRef.current.turnId = running ? data.active_turn.id : '';
        agentTurnRef.current.waitingTurnId = data && data.active_turn && data.active_turn.status === 'waiting_user' ? data.active_turn.id : '';
        if (ended || !running) release();
        if (!running && !(data && data.pending_jobs)) break;
      }
    } finally {
      if (st.followToken === token) release();
    }
  }, [applyAgentEvent, agentV3Active]);

  const stopAgentTurn = React.useCallback(function() {
    var turnId = agentTurnRef.current.turnId;
    if (!turnId) return;
    window.API.cancelAgent3Turn(turnId).catch(function(e) {
      window.dfToast((e && e.message) ? e.message : '停止失败', { tone: 'danger' });
    });
  }, []);

  const loadAgentSession = React.useCallback(async function(sessionId, isLegacy) {
    resetAgentCursor(sessionId);
    const cursor = agentStreamRef.current.cursor;
    const useLegacy = Boolean(isLegacy);
    const data = (!useLegacy && agentV3Active)
      ? await window.API.getAgent3Session(sessionId)
      : await window.API.getAgent2Session(sessionId);
    const events = ((data && data.events) || []).filter(function(ev) { return window.Agent2Cursor.accept(cursor, ev); });
    const active = useLegacy ? null : (data && data.active_turn);
    const running = !!(active && active.status === 'running');
    // 回放时去掉残留的"思考中"占位；这一轮仍在运行时保留，随后续接事件
    const replayed = events.reduce(agent2Reduce, []);
    const mapped = running ? replayed : replayed.filter(function(m) { return !m.a2Thinking; });
    // 历史里已有的结果不再重复交付到画布（恢复会话时另由 restoreAgentSession 放回最近一组）
    events.forEach(function(ev) {
      var p = ev.payload || {};
      if (ev.type === 'tool.finished') window.Agent2Cursor.deliverOnce(cursor, 'call:' + p.call_id);
      if (ev.type === 'artifact.created' && p.artifact) window.Agent2Cursor.deliverOnce(cursor, 'img:' + p.artifact.id);
    });
    agentTurnRef.current = {
      turnId: running ? active.id : '',
      waitingTurnId: active && active.status === 'waiting_user' ? active.id : '',
    };
    setAgentLegacyReadonly(useLegacy);
    setAgentSessionId(sessionId);
    setMessages(mapped);
    if (!useLegacy && (running || (data && data.pending_jobs))) followAgentTurn(sessionId, running);
    return mapped;
  }, [followAgentTurn, resetAgentCursor, agentV3Active]);

  const ensureAgentSession = React.useCallback(async function() {
    if (agentSessionId && !agentLegacyReadonly) return agentSessionId;
    const created = await window.API.createAgent3Session();
    setAgentLegacyReadonly(false);
    setAgentSessionId(created.id);
    return created.id;
  }, [agentSessionId, agentLegacyReadonly]);

  const openAgent3Traces = React.useCallback(async function() {
    if (!agentV3Active || agentLegacyReadonly || !agentV3IsAdmin || !agentSessionId) return;
    setTraceModal({ loading: true, data: null, error: '' });
    try {
      const data = await window.API.getAgent3Traces(agentSessionId);
      setTraceModal({ loading: false, data: data, error: '' });
    } catch (e) {
      setTraceModal({ loading: false, data: null, error: (e && e.message) || '加载轨迹失败' });
    }
  }, [agentV3Active, agentLegacyReadonly, agentV3IsAdmin, agentSessionId]);

  React.useEffect(() => {
    if (!user) return;
    if (agentEnabled && !agentV3Ready) return;
    let cancelled = false;
    if (!agentEnabled) {
      setMessages(defaultMessages);
      return;
    }
    if (!agentSessionId) {
      setMessages([]);
      return;
    }
    loadAgentSession(agentSessionId).catch(function() {
      if (cancelled) return;
      setAgentSessionId('');
      setMessages([]);
    });
    return function() { cancelled = true; };
  }, [agentEnabled, agentV3Active, agentV3Ready, user]);

  React.useEffect(() => {
    if (!agentEnabled) setDefaultMessages(messages);
  }, [agentEnabled, messages]);

  const loadAiChatHistory = React.useCallback(async () => {
    setHistoryLoading(true);
    try {
      const sessions = await window.API.listAiChats(20);
      setHistorySessions(sessions || []);
    } catch (e) {
      console.error('load ai chat history failed:', e);
      window.dfError(e, '任务记录暂时无法加载，请稍后重新打开。');
      setHistorySessions([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadAgentSessionHistory = React.useCallback(async () => {
    setHistoryLoading(true);
    try {
      if (agentV3Active) {
        const results = await Promise.allSettled([
          window.API.listAgent3Sessions(),
          window.API.listAgent2Sessions(),
        ]);
        const v3List = (results[0].status === 'fulfilled' && Array.isArray(results[0].value)) ? results[0].value : [];
        const v2List = (results[1].status === 'fulfilled' && Array.isArray(results[1].value)) ? results[1].value : [];
        if (results[0].status === 'rejected' && results[1].status === 'rejected') {
          throw results[0].reason;
        }
        const seen = {};
        const merged = [];
        v3List.forEach(function(item) {
          if (!item || !item.id || seen[item.id]) return;
          seen[item.id] = true;
          merged.push(Object.assign({}, item, { legacy: false }));
        });
        v2List.forEach(function(item) {
          if (!item || !item.id || seen[item.id]) return;
          seen[item.id] = true;
          merged.push(Object.assign({}, item, { legacy: true }));
        });
        merged.sort(function(a, b) {
          return Number(b.updated_at || b.created_at || 0) - Number(a.updated_at || a.created_at || 0);
        });
        setHistorySessions(merged);
      } else {
        setHistorySessions(await window.API.listAgent2Sessions());
      }
    } catch (e) {
      console.error('load agent session history failed:', e);
      window.dfError(e, '对话记录暂时无法加载，请稍后重新打开。');
      setHistorySessions([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [agentV3Active]);

  const openHistory = React.useCallback(() => {
    setHistoryOpen(function(prev) {
      const next = !prev;
      if (!prev) {
        if (agentEnabled) loadAgentSessionHistory();
        else loadAiChatHistory();
      }
      return next;
    });
  }, [agentEnabled, loadAgentSessionHistory, loadAiChatHistory]);

  const restoreAiChatSession = React.useCallback(async (sessionId) => {
    try {
      const data = await window.API.getAiChat(sessionId);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setCurrentAiChatId(sessionId);
      setHistoryOpen(false);
      const lastUser = (data.messages || []).filter(function(m) { return m && m.who === 'user' && m.text; }).slice(-1)[0];
      setLastSubmittedMessage(lastUser ? lastUser.text : '');
    } catch (e) {
      console.error('restore ai chat session failed:', e);
      window.dfError(e, '对话暂时无法打开，请稍后再试。');
    }
  }, []);

  const restoreAgentSession = React.useCallback(async (sessionId, isLegacy) => {
    try {
      const mapped = await loadAgentSession(sessionId, !!isLegacy);
      setHistoryOpen(false);
      // 和旧版一致：恢复时把最近一次的生成结果放回画布
      const lastCard = mapped.slice().reverse().find(function(m) { return m.type === 'agent2-tool' && (m.images || []).length > 0; });
      if (lastCard) pushAgentImagesToCanvas({ images: lastCard.images });
    } catch (e) {
      console.error('restore agent session failed:', e);
      window.dfToast((e && e.message) ? e.message : '恢复 Agent 对话失败', { tone: 'danger' });
    }
  }, [loadAgentSession, pushAgentImagesToCanvas]);

  const deleteAiChatHistory = React.useCallback(async (sessionId) => {
    if (!sessionId) return;
    try {
      await window.API.deleteAiChat(sessionId);
      setHistorySessions(function(prev) {
        return prev.filter(function(session) { return session.id !== sessionId; });
      });
      if (currentAiChatId === sessionId) {
        setMessages([]);
        setCurrentAiChatId('');
        setComposerResetKey(function(prev) { return prev + 1; });
      }
    } catch (e) {
      console.error('delete ai chat history failed:', e);
      window.dfToast((e && e.message) ? e.message : '删除失败，请稍后重试', { tone: 'danger' });
    }
  }, [currentAiChatId]);

  const deleteAgentSession = React.useCallback(async (sessionId, isLegacy) => {
    if (!sessionId) return;
    try {
      if (!isLegacy && agentV3Active) await window.API.deleteAgent3Session(sessionId);
      else await window.API.deleteAgent2Session(sessionId);
      setHistorySessions(function(prev) {
        return prev.filter(function(session) { return session.id !== sessionId; });
      });
      if (agentSessionId === sessionId) {
        setAgentLegacyReadonly(false);
        setAgentSessionId('');
        agentTurnRef.current = { turnId: '', waitingTurnId: '' };
        resetAgentCursor('');
        setMessages([]);
        setComposerResetKey(function(prev) { return prev + 1; });
      }
    } catch (e) {
      console.error('delete agent session failed:', e);
      window.dfToast((e && e.message) ? e.message : '删除失败，请稍后重试', { tone: 'danger' });
    }
  }, [agentSessionId, agentV3Active, resetAgentCursor]);

  const startNewAiChat = React.useCallback(() => {
    if (isLoading) return;
    if (agentEnabled) {
      // 新会话在发送第一条消息时才创建，避免产生空会话
      setAgentLegacyReadonly(false);
      setAgentSessionId('');
      agentTurnRef.current = { turnId: '', waitingTurnId: '' };
      resetAgentCursor('');
      setMessages([]);
      setHistoryOpen(false);
      setComposerResetKey(function(prev) { return prev + 1; });
      setGreetingResetKey(function(prev) { return prev + 1; });
      return;
    }
    setMessages([]);
    setDefaultMessages([]);
    setCurrentAiChatId('');
    setHistoryOpen(false);
    setComposerResetKey(function(prev) { return prev + 1; });
    setGreetingResetKey(function(prev) { return prev + 1; });
  }, [agentEnabled, isLoading]);

  React.useEffect(() => {
    if (!historyOpen) return;
    const handlePointerDown = function(event) {
      if (!historyWrapRef.current) return;
      if (!historyWrapRef.current.contains(event.target)) {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return function() {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [historyOpen]);

  React.useEffect(function() {
    if (!modeMenuOpen) return;
    const onDown = function(event) {
      if (modeMenuRef.current && !modeMenuRef.current.contains(event.target)) setModeMenuOpen(false);
    };
    const onKey = function(event) { if (event.key === 'Escape') setModeMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return function() {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [modeMenuOpen]);

  const materializeReferenceImages = React.useCallback(async function(refImages) {
    var refs = Array.isArray(refImages) ? refImages : [];
    return Promise.all(refs.map(async function(item, idx) {
      if (item && item.file) return item;
      var src = normalizeReferenceUrl(item && item.sourceUrl ? item.sourceUrl : item && item.previewUrl ? item.previewUrl : item && item.src ? item.src : item && item.url ? item.url : '');
      if (!src) throw new Error('参考图缺少可读取地址');
      var response = await fetch(src, { credentials: 'include' });
      if (!response.ok) throw new Error('参考图读取失败: HTTP ' + response.status);
      var blob = await response.blob();
      var ext = blob.type && blob.type.indexOf('/') > -1 ? blob.type.split('/')[1] : 'png';
      var name = String(item && item.name ? item.name : ('reference-' + (idx + 1) + '.' + ext));
      if (!/\.[a-z0-9]+$/i.test(name)) name = name + '.' + ext;
      return Object.assign({}, item || {}, {
        file: new File([blob], name, { type: blob.type || 'image/png' }),
        name: name,
        pending: false,
      });
    }));
  }, [normalizeReferenceUrl]);

  // 从当前消息列表中找出上一个 AI 生图使用的模型、尺寸、分辨率
  const getLastAiImageOptions = React.useCallback(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m && m.type === 'ai-image-generating' && m.model) {
        return {
          model: m.model,
          size: m.size,
          resolution: m.resolution,
          variant: m.variant || 'flare',
          quality: m.quality || 'auto',
          provider: m.provider,
        };
      }
    }
    return null;
  }, [messages]);

  const normalizeAiImageModel = React.useCallback(function(model) {
    const value = String(model || '').trim().toLowerCase();
    if (!value) return '';
    if (/^seedream-5[.-](?:5|0-(?:pro|flash))$/.test(value)) return 'seedream-5-5';
    if (
      value === 'nano-banana-3' || value === 'nano-banana-3-ext' || value === 'gemini-nano-banana-3' || value === 'gemini-nano-banana-3-preview' ||
      value === 'google/nano-banana-3' || value === 'google/gemini-nano-banana-3' ||
      value === 'nano-banana-2.1' || value === 'gemini-nano-banana-2.1' || value === 'gemini-nano-banana-2.1-ext'
    ) return 'nano-banana-3';
    if (value.includes('nano') || value.includes('banana') || value.includes('gemini')) return 'nano-banana-pro';
    if (/^gpt[\s_-]*image[\s_-]*2$/.test(value)) return 'gpt-image-2';
    if (value.includes('gpt') || value.includes('image')) return 'gpt-image-2.6';
    return value;
  }, []);

  const hasDoneAiImageInCurrentThread = React.useCallback(function() {
    return messages.some(function(m) {
      return m && m.type === 'ai-image-generating' && m.status === 'done' && (m.imageUrl || m.previewUrl);
    });
  }, [messages]);

  const isLikelyAiImageFollowup = React.useCallback(function(value) {
    const s = String(value || '').trim();
    if (!s) return false;
    if (s.startsWith('/')) return false;
    if (/^(为什么|怎么|如何|什么|吗|是不是|能不能解释|帮我分析)/.test(s)) return false;
    if (s.length <= 80 && /(改|换|调|变成|去掉|删除|加上|增加|减少|保留|不要|更|再|继续|上一张|这张|这个|背景|颜色|色调|风格|构图|比例|尺寸|文案|字体|清晰|高级|简约|真实|产品|人物|模特|重新生成|重画|出一版|来一版)/.test(s)) {
      return true;
    }
    return /(基于上一张|参考上一张|在上一版基础上|沿用上一版|保持.*改|只把.*改|其他不变)/.test(s);
  }, []);

  // 将 File / Blob 转为 data URL（缩略图，最长边 200px）
  const fileToThumbDataUrl = (file) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxSize = 200;
      let w = img.width, h = img.height;
      if (w > h && w > maxSize) { h = Math.round(h * maxSize / w); w = maxSize; }
      else if (h > maxSize) { w = Math.round(w * maxSize / h); h = maxSize; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')); };
    img.src = url;
  });

  // —— 发布/取消发布灵感 ——
  const handlePublishInspiration = React.useCallback(async (msg) => {
    if (!msg) return;
    setPublishDialog({ msg: msg, category: 'share_card', tags: '', submitting: false });
  }, []);

  const confirmPublishInspiration = React.useCallback(async () => {
    const dialog = publishDialog;
    const msg = dialog && dialog.msg;
    if (!msg) return;
    // 优先用 jobId（生图时记录在消息上）；历史消息恢复后没有 jobId，回退到用 image_url
    const payload = msg.jobId
      ? { job_id: msg.jobId }
      : (msg.imageUrl ? { image_url: msg.imageUrl } : null);
    if (!payload) {
      window.dfToast('这张图片暂时无法发布，请等待生成完成后再试。', { tone: 'warn' });
      return;
    }
    payload.category = dialog.category || 'share_card';
    payload.tags = String(dialog.tags || '')
      .split(/[,，、\s]+/)
      .map(function(t) { return t.trim().replace(/^#/, ''); })
      .filter(Boolean);
    setPublishDialog(function(prev) { return prev ? Object.assign({}, prev, { submitting: true }) : prev; });
    // 乐观更新（批量卡按 batchImageIndex 落到对应那张图）
    setMessages(function(msgs) { return patchMessageOrImage(msgs, msg, { inspirationPublishing: true }); });
    try {
      const res = await window.API.publishInspiration(payload);
      const post = res && res.post;
      setMessages(function(msgs) {
        return patchMessageOrImage(msgs, msg, { inspirationPostId: post ? post.id : null, inspirationPublishing: false });
      });
      setPublishDialog(null);
    } catch (e) {
      setMessages(function(msgs) { return patchMessageOrImage(msgs, msg, { inspirationPublishing: false }); });
      setPublishDialog(function(prev) { return prev ? Object.assign({}, prev, { submitting: false }) : prev; });
      window.dfToast('发布失败：' + (e.message || '未知错误'), { tone: 'danger' });
    }
  }, [publishDialog]);

  const handleUnpublishInspiration = React.useCallback(async (msg) => {
    if (!msg || !msg.inspirationPostId) return;
    if (!(await window.dfConfirm({ title: '下架这条灵感？', message: '下架后其他人将看不到这张图。', confirmText: '下架', danger: true }))) return;
    const postId = msg.inspirationPostId;
    setMessages(function(msgs) { return patchMessageOrImage(msgs, msg, { inspirationPublishing: true }); });
    try {
      await window.API.unpublishInspiration(postId);
      setMessages(function(msgs) {
        return patchMessageOrImage(msgs, msg, { inspirationPostId: null, inspirationPublishing: false });
      });
    } catch (e) {
      setMessages(function(msgs) { return patchMessageOrImage(msgs, msg, { inspirationPublishing: false }); });
      window.dfToast('下架失败：' + (e.message || '未知错误'), { tone: 'danger' });
    }
  }, []);

  // —— AI 生图核心流程（共享）——
  const runAiImageGeneration = React.useCallback(async (model, prompt, displayText, refImages, aiOptions) => {
    const batchCount = Math.max(1, Math.min(parseInt(aiOptions.batchCount) || 1, 4));
    setIsLoading(true);
    var originalPrompt = prompt || '';
    var finalPrompt = prompt || '';
    var finalRefImages = Array.isArray(refImages) ? refImages.slice() : [];

    var refPreviews = [];
    var lastSize = aiOptions.size || '1024x1024';
    var lastResolution = aiOptions.resolution || '1K';
    var variant = aiOptions.variant || 'flare';
    var quality = aiOptions.quality || 'auto';
    var provider = aiOptions.provider || 'auto';
    var activeSkill = String(aiOptions.skill || '').trim();
    var plannedPrompt = String(aiOptions.plannedPrompt || '').trim();
    var plannedPromptTrace = String(aiOptions.promptTrace || '').trim();

    try {
      var oversizedFinalRefs = listOversizedReferences(finalRefImages);
      if (oversizedFinalRefs.length) {
        throw new Error(formatOversizedReferenceAlert(oversizedFinalRefs));
      }
      try {
        refPreviews = await Promise.all(finalRefImages.map(r => fileToThumbDataUrl(r.file)));
      } catch (e) { refPreviews = []; }
    } catch (e) {
      const failedAt = Date.now();
      var prepClientId = newClientRequestId();
      var prepErr = formatAiImageError(
        '准备参考图/素材时出错：' + ((e && e.message) || '未知原因'),
        null
      );
      reportAiImageClientEvent({
        type: 'prepare_failed',
        phase: 'prepare',
        clientRequestId: prepClientId,
        model: model,
        provider: provider,
        error: (e && e.message) || String(e || ''),
        reachedServer: false,
      });
      setMessages(msgs => [...msgs, {
        who: 'ai', type: 'ai-image-generating',
        model, provider, prompt, size: lastSize, resolution: lastResolution, variant: variant, quality: quality,
        status: 'failed',
        failPhase: 'prepare',
        clientRequestId: prepClientId,
        error: prepErr,
        finalElapsed: 0, startedAt: failedAt,
        activeSkill: activeSkill,
        meta: 'AI', hasReference: refImages.length > 0, refCount: refImages.length, refPreviews: [],
        retryArgs: [model, prompt, displayText, refImages, aiOptions],
      }]);
      setIsLoading(false);
      return;
    }

    // 批量也只建一张卡：n 张图渲染在这张卡的 images 网格里
    const slots = [];
    const baseAt = Date.now();
    slots.push(baseAt);
    setMessages(msgs => [...msgs, {
      who: 'ai', type: 'ai-image-generating',
      model, provider, prompt, size: lastSize, resolution: lastResolution, variant: variant, quality: quality,
      status: activeSkill ? 'skill-planning' : 'running', startedAt: baseAt, progress: 0,
      activeSkill: activeSkill,
      meta: batchCount > 1 ? 'AI · ×' + batchCount : 'AI',
      hasReference: refImages.length > 0, refCount: refImages.length, refPreviews: [],
      batchCount: batchCount,
      images: batchCount > 1 ? [] : undefined,
      retryArgs: [model, prompt, displayText, refImages, aiOptions],
    }]);

    // 按原任务重试时，后端会复用原任务的最终提示词，不再重新跑 Skill 规划
    if (activeSkill && !plannedPrompt && !aiOptions.retryFromJobId && window.API && window.API.streamSkillPlan) {
      const primarySlotAt = slots[0];
      var streamedTrace = '';
      var plannerRefImages = (Array.isArray(finalRefImages) ? finalRefImages : []).slice(0, 3).map(function(r) { return r && r.file; }).filter(Boolean);
      try {
        await window.API.streamSkillPlan(activeSkill, finalPrompt, plannerRefImages, {
          characterIds: aiOptions.characterIds,
          onEvent: function(eventName) {
            if (eventName !== 'reset') return;
            streamedTrace = '';
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === primarySlotAt
                ? Object.assign({}, m, { promptTrace: '' })
                : m
            ));
          },
          onDelta: function(payload) {
            var delta = String((payload && payload.text) || '');
            if (!delta) return;
            streamedTrace += delta;
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === primarySlotAt
                ? Object.assign({}, m, {
                    status: 'skill-planning',
                    promptTrace: streamedTrace,
                    progress: Math.max(m.progress || 0, 8),
                  })
                : m
            ));
          },
          onDone: function(payload) {
            plannedPrompt = String((payload && payload.final_prompt) || '').trim();
            plannedPromptTrace = String((payload && payload.prompt_trace) || streamedTrace || '').trim();
            if (plannedPrompt) finalPrompt = plannedPrompt;
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === primarySlotAt
                ? Object.assign({}, m, {
                    status: 'skill-parsed',
                    resolvedPrompt: plannedPrompt || m.resolvedPrompt,
                    promptTrace: plannedPromptTrace || m.promptTrace,
                    progress: Math.max(m.progress || 0, 15),
                  })
                : m
            ));
          },
          onError: function(payload) {
            plannedPrompt = String((payload && payload.fallback_prompt) || '').trim();
            plannedPromptTrace = String((payload && payload.prompt_trace) || streamedTrace || '').trim();
            if (plannedPrompt) finalPrompt = plannedPrompt;
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === primarySlotAt
                ? Object.assign({}, m, {
                    status: 'skill-parsed',
                    resolvedPrompt: plannedPrompt || m.resolvedPrompt,
                    promptTrace: plannedPromptTrace || m.promptTrace,
                    progress: Math.max(m.progress || 0, 15),
                  })
                : m
            ));
          },
        });
      } catch (e) {
        console.warn('Skill planner stream failed, falling back to backend planner:', e);
      }
    }

    const apiBase = window.API_BASE || window.location.origin;
    const tryFlushCollected = function() {};
    const submitOne = function(slotAt, index) {
      return new Promise(function(resolve) {
        const clientRequestId = newClientRequestId();
        // 提交前就把 client 号写到卡片上，即使请求没到后端也能对照控制台
        setMessages(msgs => msgs.map(m =>
          m.type === 'ai-image-generating' && m.startedAt === slotAt
            ? Object.assign({}, m, {
                clientRequestId: clientRequestId,
                status: m.status === 'skill-planning' ? m.status : 'queued',
                progress: Math.max(m.progress || 0, 5),
              })
            : m
        ));
        const fd = new FormData();
        fd.append('model', model);
        fd.append('provider', provider);
        fd.append('prompt', finalPrompt);
        fd.append('display_prompt', String(displayText || prompt || '').trim());
        fd.append('size', aiOptions.size || '1024x1024');
        fd.append('resolution', aiOptions.resolution || '1K');
        fd.append('variant', aiOptions.variant || 'flare');
        fd.append('quality', quality);
        if (activeSkill) fd.append('skill', activeSkill);
        if (aiOptions.characterIds && aiOptions.characterIds.length) fd.append('character_ids', JSON.stringify(aiOptions.characterIds));
        if (plannedPrompt) fd.append('planned_prompt', plannedPrompt);
        if (plannedPromptTrace) fd.append('prompt_trace', plannedPromptTrace);
        if (currentAiChatId && !aiOptions.skipContext) fd.append('chat_session_id', currentAiChatId);
        fd.append('ref_previews', JSON.stringify(refPreviews));
        fd.append('client_request_id', clientRequestId);
        finalRefImages.forEach(r => fd.append('image', r.file));
        fd.append('batch_count', '1');

        pushAiImageClientEvent({
          type: 'submit_start',
          phase: 'submit',
          clientRequestId: clientRequestId,
          model: model,
          provider: provider,
          refCount: finalRefImages.length,
        });

        // 已有任务编号的失败重试走 /ai-image/retry，复用原任务的完整提示词和参考图集合
        (aiOptions.retryFromJobId
          ? window.API.retryAiImage(aiOptions.retryFromJobId, currentAiChatId)
          : postAiImageForm(apiBase, fd, { clientRequestId: clientRequestId, maxAttempts: 2, timeoutMs: 120000 }))
          .then(function(data) {
            if (data.chat_session_id) setCurrentAiChatId(data.chat_session_id);
            const jobId = data.job_id;
            if (!jobId) {
              const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
              var noJobErr = '服务器返回异常，没有生成任务编号，请稍后重试。';
              reportAiImageClientEvent({
                type: 'submit_no_job_id',
                phase: 'submit',
                clientRequestId: clientRequestId,
                model: model,
                provider: provider,
                reachedServer: true,
                error: 'response missing job_id',
              });
              setMessages(msgs => msgs.map(m =>
                m.type === 'ai-image-generating' && m.startedAt === slotAt
                  ? Object.assign({}, m, {
                      status: 'failed',
                      failPhase: 'submit',
                      error: formatAiImageError(noJobErr, null),
                      finalElapsed: finalElapsed,
                      clientRequestId: clientRequestId,
                    })
                  : m
              ));
              tryFlushCollected();
              resolve();
              return;
            }
            pushAiImageClientEvent({
              type: 'submit_accepted',
              phase: 'submit',
              clientRequestId: clientRequestId,
              jobId: jobId,
              reachedServer: true,
            });
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === slotAt
                ? Object.assign({}, m, {
                    jobId: jobId,
                    clientRequestId: clientRequestId,
                    status: activeSkill ? 'skill-parsed' : 'processing',
                    resolvedPrompt: data.resolved_prompt || m.resolvedPrompt,
                    promptTrace: data.prompt_trace || m.promptTrace,
                    progress: Math.max(m.progress || 0, 12),
                  })
                : m
            ));
            var pollFails = 0;
            const failSlot = function(errorText, extra) {
              clearInterval(pollInterval);
              const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
              var phase = (extra && extra.phase) || 'poll_or_job';
              var errText = formatAiImageError(errorText, jobId, Object.assign({ clientRequestId: clientRequestId }, extra || {}));
              reportAiImageClientEvent({
                type: 'job_failed',
                phase: phase,
                clientRequestId: clientRequestId,
                jobId: jobId,
                taskId: extra && extra.taskId,
                httpStatus: extra && extra.httpStatus,
                error: String(errorText || '').slice(0, 400),
                reachedServer: true,
              });
              setMessages(msgs => msgs.map(m =>
                m.type === 'ai-image-generating' && m.startedAt === slotAt
                  ? Object.assign({}, m, {
                      status: 'failed',
                      failPhase: phase,
                      error: errText,
                      finalElapsed: finalElapsed,
                      jobId: jobId,
                      clientRequestId: clientRequestId,
                      taskId: (extra && extra.taskId) || m.taskId,
                      refPreviews: refPreviews.length ? refPreviews : m.refPreviews,
                    })
                  : m
              ));
              loadAiChatHistory();
              tryFlushCollected();
              resolve();
            };
            const pollInterval = setInterval(function() {
              fetch(apiBase + '/ai-image/' + jobId, {
                credentials: 'include',
                headers: { 'X-Client-Request-Id': clientRequestId },
              })
                .then(function(r) {
                  if (!r.ok) {
                    pollFails += 1;
                    return r.json().catch(function() { return {}; }).then(function(errBody) {
                      var detail = (errBody && (errBody.detail || errBody.message || errBody.error)) || '';
                      if (typeof detail === 'object' && detail) detail = detail.message || JSON.stringify(detail);
                      if (isTerminalAiImagePollStatus(r.status)) {
                        failSlot(detail || ('查询任务状态失败 HTTP ' + r.status), { httpStatus: r.status });
                      }
                      return null;
                    });
                  }
                  pollFails = 0;
                  return r.json();
                })
                .then(function(statusData) {
                  if (!statusData) return;
                  setMessages(msgs => msgs.map(m =>
                    m.type === 'ai-image-generating' && m.startedAt === slotAt
                      ? Object.assign({}, m, {
                          status: statusData.status === 'failed' || statusData.status === 'done' ? statusData.status : (statusData.status || m.status),
                          progress: statusData.progress || m.progress,
                          originalPrompt: statusData.original_prompt || m.originalPrompt,
                          resolvedPrompt: statusData.resolved_prompt || m.resolvedPrompt,
                          promptTrace: statusData.prompt_trace || m.promptTrace,
                          provider: statusData.provider || m.provider,
                          providerSwitched: statusData.providerSwitched || m.providerSwitched,
                          taskId: statusData.task_id || m.taskId,
                          jobId: jobId,
                          clientRequestId: clientRequestId,
                        })
                      : m
                  ));
                  if (statusData.status === 'done' && statusData.image_url) {
                    clearInterval(pollInterval);
                    const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
                    setMessages(msgs => msgs.map(m =>
                      m.type === 'ai-image-generating' && m.startedAt === slotAt
                      ? Object.assign({}, m, { status: 'done', imageUrl: statusData.image_url, previewUrl: statusData.preview_url || statusData.image_url, finalElapsed: finalElapsed, progress: 100, refPreviews: refPreviews.length ? refPreviews : m.refPreviews, originalPrompt: statusData.original_prompt || m.originalPrompt, resolvedPrompt: statusData.resolved_prompt || m.resolvedPrompt, promptTrace: statusData.prompt_trace || m.promptTrace, variant: statusData.variant || m.variant || 'flare', jobId: jobId, taskId: statusData.task_id || m.taskId, clientRequestId: clientRequestId })
                        : m
                    ));
                    loadAiChatHistory();
                    if (onComposeComplete) {
                      onComposeComplete(null, null, [{
                        url: statusData.image_url,
                        index: index,
                        prompt: finalPrompt,
                        originalPrompt: (statusData && statusData.original_prompt) || originalPrompt || finalPrompt,
                        resolvedPrompt: (statusData && statusData.resolved_prompt) || plannedPrompt || finalPrompt,
                        promptTrace: (statusData && statusData.prompt_trace) || plannedPromptTrace || '',
                        model: model,
                        provider: (statusData && statusData.provider) || provider,
                        jobId: jobId,
                        clientRequestId: clientRequestId,
                        size: aiOptions.size || '1024x1024',
                        resolution: aiOptions.resolution || '1K',
                        variant: (statusData && statusData.variant) || aiOptions.variant || 'flare',
                        quality: quality || 'auto',
                        skill: activeSkill || '',
                        hasReference: refImages.length > 0,
                        refCount: refImages.length,
                        createdAt: Date.now(),
                      }], null, { select: batchCount === 1 });
                    }
                    tryFlushCollected();
                    resolve();
                  } else if (statusData.status === 'done' && !statusData.image_url) {
                    // done 但无图：当失败处理，避免卡片卡在完成态空白
                    failSlot('任务标记完成但未返回图片地址', { taskId: statusData.task_id, phase: 'download' });
                  } else if (statusData.status === 'failed') {
                    failSlot(statusData.error, { taskId: statusData.task_id, phase: 'generate' });
                  }
                })
                .catch(function(pollErr) {
                  pollFails += 1;
                  console.warn('[ai-image] poll error job=' + jobId + ' client=' + clientRequestId, pollErr);
                });
            }, 2000);
          })
          .catch(function(err) {
            const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
            var failPhase = (err && err.phase) || (err && err.unreached ? 'network' : 'submit');
            var submitErr = formatAiImageError(
              (err && err.message) || '提交失败',
              null,
              { clientRequestId: clientRequestId, httpStatus: err && err.httpStatus }
            );
            reportAiImageClientEvent({
              type: 'submit_failed',
              phase: failPhase,
              clientRequestId: clientRequestId,
              model: model,
              provider: provider,
              httpStatus: err && err.httpStatus,
              attempt: err && err.attempt,
              unreached: !!(err && (err.unreached || isLikelyUnreachedServerError(err))),
              reachedServer: !!(err && err.httpStatus),
              error: String((err && err.message) || '').slice(0, 500),
              refCount: finalRefImages.length,
            });
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === slotAt
                ? Object.assign({}, m, {
                    status: 'failed',
                    failPhase: failPhase,
                    error: submitErr,
                    finalElapsed: finalElapsed,
                    clientRequestId: clientRequestId,
                  })
                : m
            ));
            tryFlushCollected();
            resolve();
          });
      });
    };

    // 批量提交：一次 POST batch_count=n（一条用户消息、一次改写、一个会话），
    // 返回 n 个 job_id 后并行轮询，全部更新到同一张卡的 images 网格
    const submitBatch = function(slotAt) {
      return new Promise(function(resolve) {
        const clientRequestId = newClientRequestId();
        setMessages(msgs => msgs.map(m =>
          m.type === 'ai-image-generating' && m.startedAt === slotAt
            ? Object.assign({}, m, {
                clientRequestId: clientRequestId,
                status: m.status === 'skill-planning' ? m.status : 'queued',
                progress: Math.max(m.progress || 0, 5),
              })
            : m
        ));
        const fd = new FormData();
        fd.append('model', model);
        fd.append('provider', provider);
        fd.append('prompt', finalPrompt);
        fd.append('display_prompt', String(displayText || prompt || '').trim());
        fd.append('size', aiOptions.size || '1024x1024');
        fd.append('resolution', aiOptions.resolution || '1K');
        fd.append('variant', aiOptions.variant || 'flare');
        fd.append('quality', quality);
        if (activeSkill) fd.append('skill', activeSkill);
        if (aiOptions.characterIds && aiOptions.characterIds.length) fd.append('character_ids', JSON.stringify(aiOptions.characterIds));
        if (plannedPrompt) fd.append('planned_prompt', plannedPrompt);
        if (plannedPromptTrace) fd.append('prompt_trace', plannedPromptTrace);
        if (currentAiChatId && !aiOptions.skipContext) fd.append('chat_session_id', currentAiChatId);
        fd.append('ref_previews', JSON.stringify(refPreviews));
        fd.append('client_request_id', clientRequestId);
        finalRefImages.forEach(r => fd.append('image', r.file));
        fd.append('batch_count', String(batchCount));

        pushAiImageClientEvent({
          type: 'submit_start',
          phase: 'submit',
          clientRequestId: clientRequestId,
          model: model,
          provider: provider,
          refCount: finalRefImages.length,
          batchCount: batchCount,
        });

        postAiImageForm(apiBase, fd, { clientRequestId: clientRequestId, maxAttempts: 2, timeoutMs: 120000 })
          .then(function(data) {
            if (data.chat_session_id) setCurrentAiChatId(data.chat_session_id);
            var jobIds = Array.isArray(data.job_ids) && data.job_ids.length
              ? data.job_ids
              : (data.job_id ? [data.job_id] : []);
            if (!jobIds.length) {
              const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
              var noJobErr = '服务器返回异常，没有生成任务编号，请稍后重试。';
              reportAiImageClientEvent({
                type: 'submit_no_job_id',
                phase: 'submit',
                clientRequestId: clientRequestId,
                model: model,
                provider: provider,
                reachedServer: true,
                error: 'response missing job_ids',
              });
              setMessages(msgs => msgs.map(m =>
                m.type === 'ai-image-generating' && m.startedAt === slotAt
                  ? Object.assign({}, m, {
                      status: 'failed',
                      failPhase: 'submit',
                      error: formatAiImageError(noJobErr, null),
                      finalElapsed: finalElapsed,
                      clientRequestId: clientRequestId,
                    })
                  : m
              ));
              resolve();
              return;
            }
            pushAiImageClientEvent({
              type: 'submit_accepted',
              phase: 'submit',
              clientRequestId: clientRequestId,
              jobId: jobIds.join(','),
              reachedServer: true,
            });
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === slotAt
                ? Object.assign({}, m, {
                    jobId: jobIds[0],
                    batchId: data.batch_id || '',
                    clientRequestId: clientRequestId,
                    status: activeSkill ? 'skill-parsed' : 'processing',
                    resolvedPrompt: data.resolved_prompt || m.resolvedPrompt,
                    promptTrace: data.prompt_trace || m.promptTrace,
                    progress: Math.max(m.progress || 0, 12),
                    refPreviews: refPreviews.length ? refPreviews : m.refPreviews,
                    images: jobIds.map(function(jid) { return { jobId: jid, status: 'processing', progress: 0 }; }),
                  })
                : m
            ));

            var terminal = {};   // jobId -> {status, url, previewUrl, error}
            var pollFails = {};  // jobId -> 连续查询失败次数
            var finished = false;

            const patchImage = function(jid, patch) {
              if (finished) return;
              setMessages(msgs => msgs.map(m => {
                if (!(m.type === 'ai-image-generating' && m.startedAt === slotAt)) return m;
                var images = (m.images || []).map(function(im) {
                  return im.jobId === jid ? Object.assign({}, im, patch) : im;
                });
                var total = 0;
                images.forEach(function(im) {
                  total += (im.status === 'done' || im.status === 'failed') ? 100 : (im.progress || 0);
                });
                var agg = images.length ? Math.floor(total / images.length) : (m.progress || 0);
                return Object.assign({}, m, {
                  images: images,
                  progress: Math.max(m.progress || 0, Math.min(agg, 99)),
                  status: m.status === 'skill-parsed' ? m.status : 'processing',
                  provider: patch.provider || m.provider,
                  variant: patch.variant || m.variant || 'flare',
                  quality: patch.quality || m.quality || 'auto',
                  providerSwitched: patch.providerSwitched || m.providerSwitched,
                });
              }));
            };

            const buildBatchCanvasItem = function(jid, i, t) {
              return {
                url: t.url,
                index: i,
                prompt: finalPrompt,
                originalPrompt: (t && t.original_prompt) || originalPrompt || finalPrompt,
                resolvedPrompt: plannedPrompt || finalPrompt,
                promptTrace: plannedPromptTrace || '',
                model: model,
                provider: t.provider || provider,
                jobId: jid,
                clientRequestId: clientRequestId,
                size: aiOptions.size || '1024x1024',
                resolution: aiOptions.resolution || '1K',
                variant: (t && t.variant) || aiOptions.variant || 'flare',
                quality: quality || 'auto',
                skill: activeSkill || '',
                hasReference: refImages.length > 0,
                refCount: refImages.length,
                createdAt: Date.now(),
              };
            };

            const finishIfAllTerminal = function() {
              if (finished) return;
              if (jobIds.some(function(jid) { return !terminal[jid]; })) return;
              finished = true;
              clearInterval(pollInterval);
              const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
              var okOrdered = [];
              jobIds.forEach(function(jid, i) {
                var t = terminal[jid];
                if (t.status === 'done' && t.url) {
                  okOrdered.push(buildBatchCanvasItem(jid, i, t));
                }
              });
              var failCount = jobIds.length - okOrdered.length;
              var firstErr = null;
              jobIds.some(function(jid) {
                var t = terminal[jid];
                if (t.status === 'failed' && t.error) { firstErr = t.error; return true; }
                return false;
              });
              var cardStatus = okOrdered.length ? 'done' : 'failed';
              setMessages(msgs => msgs.map(m =>
                m.type === 'ai-image-generating' && m.startedAt === slotAt
                  ? Object.assign({}, m, {
                      status: cardStatus,
                      progress: 100,
                      finalElapsed: finalElapsed,
                      error: cardStatus === 'failed' ? formatAiImageError(firstErr || '生图失败', jobIds[0]) : null,
                      imageUrl: okOrdered.length ? okOrdered[0].url : m.imageUrl,
                    })
                  : m
              ));
              if (failCount > 0) {
                if (okOrdered.length) window.dfError({ kind: 'batch-generation', successCount: okOrdered.length, failureCount: failCount, cause: firstErr });
                var summary = okOrdered.length
                  ? ('本次 ' + jobIds.length + ' 张中有 ' + failCount + ' 张失败：' + formatAiImageError(firstErr || '未知原因', null))
                  : formatAiImageError(firstErr || '生图失败', jobIds[0]);
                reportAiImageClientEvent({
                  type: 'job_failed',
                  phase: 'generate',
                  clientRequestId: clientRequestId,
                  jobId: jobIds.join(','),
                  error: String(firstErr || '').slice(0, 400),
                  reachedServer: true,
                });
              }
              loadAiChatHistory();
              resolve();
            };

            const markTerminal = function(jid, t) {
              if (terminal[jid]) return;
              terminal[jid] = t;
              patchImage(jid, t.status === 'done'
                ? { status: 'done', url: t.url, previewUrl: t.previewUrl, progress: 100, provider: t.provider, variant: t.variant, quality: t.quality, providerSwitched: t.providerSwitched }
                : { status: 'failed', error: t.error, progress: 100, provider: t.provider, variant: t.variant, quality: t.quality, providerSwitched: t.providerSwitched });
              // 出图完成一张即刻落位到画布，用户在其余并发槽位仍在生成时即可直接点选/拖拽
              if (t.status === 'done' && t.url && onComposeComplete) {
                onComposeComplete(null, null, [buildBatchCanvasItem(jid, jobIds.indexOf(jid), t)], null, { select: jobIds.length === 1 });
              }
              finishIfAllTerminal();
            };

            const pollInterval = setInterval(function() {
              jobIds.forEach(function(jid) {
                if (terminal[jid]) return;
                fetch(apiBase + '/ai-image/' + jid, {
                  credentials: 'include',
                  headers: { 'X-Client-Request-Id': clientRequestId },
                })
                  .then(function(r) {
                    if (!r.ok) {
                      pollFails[jid] = (pollFails[jid] || 0) + 1;
                      return r.json().catch(function() { return {}; }).then(function(errBody) {
                        var detail = (errBody && (errBody.detail || errBody.message || errBody.error)) || '';
                        if (typeof detail === 'object' && detail) detail = detail.message || JSON.stringify(detail);
                        if (isTerminalAiImagePollStatus(r.status)) {
                          markTerminal(jid, { status: 'failed', error: formatAiImageError(detail || ('查询任务状态失败 HTTP ' + r.status), jid) });
                        }
                        return null;
                      });
                    }
                    pollFails[jid] = 0;
                    return r.json();
                  })
                  .then(function(sd) {
                    if (!sd) return;
                    if (sd.status === 'done' && sd.image_url) {
                      markTerminal(jid, { status: 'done', url: sd.image_url, previewUrl: sd.preview_url || sd.image_url, provider: sd.provider, variant: sd.variant, quality: sd.quality, providerSwitched: sd.providerSwitched });
                    } else if (sd.status === 'done' && !sd.image_url) {
                      markTerminal(jid, { status: 'failed', error: formatAiImageError('任务标记完成但未返回图片地址', jid), provider: sd.provider, providerSwitched: sd.providerSwitched });
                    } else if (sd.status === 'failed') {
                      markTerminal(jid, { status: 'failed', error: formatAiImageError(sd.error || '生图失败', jid), provider: sd.provider, variant: sd.variant, quality: sd.quality, providerSwitched: sd.providerSwitched });
                    } else {
                      patchImage(jid, { progress: sd.progress || 0, provider: sd.provider, variant: sd.variant, quality: sd.quality, providerSwitched: sd.providerSwitched });
                    }
                  })
                  .catch(function(pollErr) {
                    pollFails[jid] = (pollFails[jid] || 0) + 1;
                    console.warn('[ai-image] batch poll error job=' + jid + ' client=' + clientRequestId, pollErr);
                  });
              });
            }, 2000);
          })
          .catch(function(err) {
            const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
            var failPhase = (err && err.phase) || (err && err.unreached ? 'network' : 'submit');
            var submitErr = formatAiImageError(
              (err && err.message) || '提交失败',
              null,
              { clientRequestId: clientRequestId, httpStatus: err && err.httpStatus }
            );
            reportAiImageClientEvent({
              type: 'submit_failed',
              phase: failPhase,
              clientRequestId: clientRequestId,
              model: model,
              provider: provider,
              httpStatus: err && err.httpStatus,
              attempt: err && err.attempt,
              unreached: !!(err && (err.unreached || isLikelyUnreachedServerError(err))),
              reachedServer: !!(err && err.httpStatus),
              error: String((err && err.message) || '').slice(0, 500),
              refCount: finalRefImages.length,
              batchCount: batchCount,
            });
            setMessages(msgs => msgs.map(m =>
              m.type === 'ai-image-generating' && m.startedAt === slotAt
                ? Object.assign({}, m, {
                    status: 'failed',
                    failPhase: failPhase,
                    error: submitErr,
                    finalElapsed: finalElapsed,
                    clientRequestId: clientRequestId,
                  })
                : m
            ));
            resolve();
          });
      });
    };

    try {
      if (batchCount > 1) await submitBatch(slots[0]);
      else await submitOne(slots[0], 0);
    } finally {
      setIsLoading(false);
    }
  }, [currentAiChatId, loadAiChatHistory, onComposeComplete]);

  const handleSend = React.useCallback(async (text, refImages = [], aiOptions = {}) => {
    const tablesOnly = agentEnabled && (aiOptions.tables || []).length > 0;
    if ((!text.trim() && !tablesOnly) || isLoading) return;
    const activeSkill = String(aiOptions.skill || '').trim();
    const executionText = String(aiOptions.skillPrompt || text).trim();
    setLastSubmittedMessage(text);
    refImages = await materializeReferenceImages(refImages);
    const oversizedRefs = listOversizedReferences(refImages);
    if (oversizedRefs.length) {
      window.dfToast(formatOversizedReferenceAlert(oversizedRefs), { tone: 'warn', duration: 6000 });
      return;
    }

    // 计算用户消息中的参考图预览
    var userRefPreviews = [];
    var userRefMeta = [];
    if (refImages.length > 0) {
      try {
      userRefPreviews = await Promise.all(refImages.map(function(item) {
          return fileToThumbDataUrl(item.file);
        }));
      } catch (e) {
        userRefPreviews = [];
      }
      userRefMeta = refImages.map(function(item) {
        return { name: item.name || (item.file && item.file.name) || '' };
      });
    }

    // 显式 Skill 是一条直接执行的生图链路：先由 Skill planner 解读需求，
    // 再把 planned_prompt 提交给 Image API。不能让 Agent 分支提前截获它，
    // 否则 Skill 只会作为上下文参与问答/确认，永远不会进入 planner。
    if (activeSkill && aiOptions.workflow !== 'download' && !agentEnabled) {
      const skillImageOptions = Object.assign({}, aiOptions, {
        provider: 'auto',
        size: aiOptions.size || 'auto',
        resolution: aiOptions.resolution || '1K',
        quality: aiOptions.quality || 'auto',
        // Skill 只共享一次规划结果，生图仍按用户选择的并发数提交。
        batchCount: aiOptions.batchCount || 1,
        skill: activeSkill,
      });
      setMessages(msgs => [...msgs, { who: 'user', text, refPreviews: userRefPreviews, refMeta: userRefMeta, activeSkill: activeSkill, characters: aiOptions.characters }]);
      await runAiImageGeneration(
        normalizeAiImageModel(aiOptions.model || 'gpt-image-2.6') || 'gpt-image-2.6',
        executionText,
        text.trim(),
        refImages,
        skillImageOptions
      );
      return;
    }

    if (agentEnabled && aiOptions.workflow !== 'ai-image') {
      setIsLoading(true);
      agentStreamRef.current.followToken++;  // 停掉低频轮询，本轮由实时推送接管
      agentTurnRef.current.turnId = '';
      var ended = false;
      var draftCleared = false;
      var acceptSubmittedDraft = aiOptions && aiOptions.onDraftAccepted;
      var requestId = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
      var clearDraftOnce = function() {
        if (draftCleared) return;
        draftCleared = true;
        if (typeof acceptSubmittedDraft === 'function') {
          acceptSubmittedDraft();
        }
      };
      var onAgentEvent = function(ev) {
        // 仅在服务端明确接收并返回首个轮次事件（如 turn.started / input.answered）后再清空草稿，
        // 避免 POST 返回 503/409/400 时丢失用户待发文字、参考图或表格。
        if (ev && ev.payload && ev.payload.request_id === requestId && (ev.type === 'turn.started' || ev.type === 'input.answered')) clearDraftOnce();
        if (applyAgentEvent(ev)) ended = true;
      };
      var streamError = null;
      var target = null;
      var sessionId = '';
      try {
        if (agentTurnRef.current.uncertainSubmission) {
          var recovered = await reconcileAgentSubmission({
            turnRef: agentTurnRef.current,
            fetchSession: function(id, seq) { return window.API.getAgent3Session(id, seq); },
            onEvent: applyAgentEvent,
            onAccepted: clearDraftOnce,
          });
          if (recovered) {
            followAgentTurn(agentSessionId, Boolean(agentTurnRef.current.turnId));
            setIsLoading(Boolean(agentTurnRef.current.turnId));
            return;
          }
        }
        target = await prepareAgentSendTarget({
          configResolver: agentConfigResolverRef.current,
          currentSessionId: agentSessionId,
          isLegacyReadonly: agentLegacyReadonly,
          waitingTurnId: agentTurnRef.current.waitingTurnId,
          createV3Session: function() { return window.API.createAgent3Session(); },
          getActiveSessionId: function() {
            if (!agentV3ConfigLoaded) {
              try { return localStorage.getItem(AGENT3_SESSION_KEY) || ''; } catch (e) { return ''; }
            }
            return agentSessionId || '';
          },
          onConfigResolved: function(cfg) {
            setAgentV3Available(Boolean(cfg.enabled));
            setAgentV3IsAdmin(Boolean(cfg.isAdmin));
            setAgentV3ConfigLoaded(true);
          },
          onPromoteFromLegacy: function(newId) {
            setAgentLegacyReadonly(false);
            agentTurnRef.current = { turnId: '', waitingTurnId: '' };
            setAgentSessionId(newId);
            resetAgentCursor(newId);
            setMessages([]);
            window.dfToast('旧对话为只读，已在新对话中继续');
          },
          onNewSessionCreated: function(newId) {
            setAgentLegacyReadonly(false);
            setAgentSessionId(newId);
            resetAgentCursor(newId);
          },
        });
      } catch (prepErr) {
        // 配置确认失败或创建新会话失败：完整保留旧会话及输入框中的文字、参考图、表格与技能草稿，用户可直接重试
        window.dfError(prepErr, '暂时无法发起新对话，请稍后重试。');
        setIsLoading(false);
        return;
      }

      sessionId = target.sessionId;
      if (agentStreamRef.current.cursor.sessionId !== sessionId) resetAgentCursor(sessionId);
      var submission = Object.assign({}, target, { afterSeq: agentStreamRef.current.cursor.floor, requestId: requestId, onAccepted: clearDraftOnce });
      try {
        if (target.mode === 'answer') {
          agentTurnRef.current.waitingTurnId = '';
          await window.API.answerAgent3(target.waitingTurnId, text.trim(), onAgentEvent, refImages, aiOptions.tables, aiOptions.choicePayload || null, requestId);
        } else {
          await window.API.sendAgent3Message(sessionId, executionText, refImages, onAgentEvent, activeSkill, aiOptions.characterIds, aiOptions.tables, requestId);
        }
        if (!draftCleared) throw new Error('暂时没有收到提交确认');
      } catch (e) {
        streamError = e;
        var rejected = e && [400, 401, 403, 404, 409, 410, 413, 422, 429].indexOf(Number(e.httpStatus || e.status)) >= 0;
        if (!draftCleared && rejected) {
          // A definite rejection cannot acknowledge this draft, even if another tab advanced the session.
          if (target.mode === 'answer') agentTurnRef.current.waitingTurnId = target.waitingTurnId;
        } else if (!draftCleared) {
          agentTurnRef.current.uncertainSubmission = submission;
          try {
            var confirmed = await reconcileAgentSubmission({
              turnRef: agentTurnRef.current,
              fetchSession: function(id, seq) { return window.API.getAgent3Session(id, seq); },
              onEvent: function(ev) { if (applyAgentEvent(ev)) ended = true; },
              onAccepted: clearDraftOnce,
            });
            if (confirmed) streamError = null;
          } catch (lookupError) {
            // Keep the uncertainty marker: the next explicit send must reconcile first.
            streamError = lookupError;
          }
        }
      }
      if (!ended && sessionId && agentTurnRef.current.turnId) {
        // 连接中断但这一轮已在服务端运行：改为按 seq 续接，不当作失败
        followAgentTurn(sessionId, true);
        return;
      }
      if (streamError) {
        setMessages(function(msgs) {
          return agent2Reduce(msgs, { type: 'turn.failed', payload: { message: (streamError && streamError.message) || '网络异常，请稍后重试' } });
        });
      }
      setMessages(function(msgs) { return msgs.filter(function(m) { return !m.a2Thinking; }); });
      setIsLoading(false);
      // 本轮期间可能有后台补回的图片：低频检查一次，有未完成的生图就继续跟进
      if (sessionId) followAgentTurn(sessionId, false);
      return;
    }

    // ── 设为头像 ──────────────────────────────────────────────────────────────
    const trimmed = text.trimStart();
    if ((trimmed === '设为头像' || trimmed === '設置頭像') && refImages.length > 0) {
      setMessages(msgs => [...msgs, { who: 'user', text, refPreviews: userRefPreviews, refMeta: userRefMeta }]);
      setIsLoading(true);
      try {
        const apiBase = window.API_BASE || window.location.origin;
        const fd = new FormData();
        fd.append('image', refImages[0].file);
        const res = await fetch(apiBase + '/auth/avatar', { method: 'POST', body: fd, credentials: 'include' });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || '设置头像失败');
        }
        const data = await res.json();
        setMessages(msgs => [...msgs, { who: 'ai', text: '头像设置成功，刷新页面后生效。以后也可以在右上角菜单的「个人设置」里更换。' }]);
      } catch (e) {
        setMessages(msgs => [...msgs, { who: 'ai', feedbackAt: Date.now(), feedbackError: e.message, text: formatAiImageError(e.message) }]);
      }
      setIsLoading(false);
      return;
    }

    // ── 花瓣下载 ─────────────────────────────────────────────────────────────
    // 用户通过功能按钮选择“花瓣下载”，输入框只填写 URL/ID。
    const isHuabanDownloadMode = aiOptions.workflow === 'download' || aiOptions.mode === 'download';
    if (isHuabanDownloadMode) {
      const args = trimmed.trim();
      const match = args.match(/^(\S+)(?:\s+([A-Za-z0-9._-]+))?$/);
      setMessages(msgs => [...msgs, { who: 'user', text: args || text, refPreviews: userRefPreviews, refMeta: userRefMeta }]);
      if (!match) {
        setMessages(msgs => [...msgs, { who: 'ai', text: '请直接输入花瓣链接或项目 ID；如果素材有多个格式，我会让你点击选择。', meta: '花瓣下载' }]);
        return;
      }
      const normalizeHuabanSource = function(value) {
        const raw = (value || '').trim();
        if (!raw) return raw;
        if (/^https?:\/\//i.test(raw)) return raw;
        if (/^\d+$/.test(raw)) return 'https://huaban.com/pins/' + raw;
        return 'https://huaban.com/pins/' + raw.replace(/^\/+|\/+$/g, '');
      };
      const sourceUrl = normalizeHuabanSource(match[1]);
      const selectedFormat = match[2] || '';
      const fmtBytes = function(bytes) {
        var n = Number(bytes || 0);
        if (!n) return '';
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace(/\\.0$/, '') + ' KB';
        return (n / (1024 * 1024)).toFixed(1).replace(/\\.0$/, '') + ' MB';
      };
      const runProxyDownload = async function(url, format, replaceIndex) {
        setIsLoading(true);
        const isFirstCall = replaceIndex == null;
        let pendingIdx = replaceIndex;
        if (isFirstCall) {
          setMessages(msgs => {
            pendingIdx = msgs.length;
            return [...msgs, { who: 'ai', type: 'thinking', text: '正在打开花瓣页面…', meta: '花瓣下载' }];
          });
        } else {
          setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? { who: 'ai', type: 'thinking', text: '正在下载文件…', meta: '花瓣下载' } : m));
        }
        // 轮换提示文字，让用户感知进度
        const stages = isFirstCall
          ? [
              { after: 6000, text: '正在查找下载按钮…' },
              { after: 15000, text: '页面加载较慢，请耐心等待…' },
              { after: 30000, text: '还在等待花瓣页面响应，若账号失效会自动报错…' },
              { after: 60000, text: '下载代理仍在处理，稍后会给出成功或失败结果…' },
            ]
          : [
              { after: 8000, text: '文件较大，仍在下载中…' },
              { after: 20000, text: '网络较慢，请耐心等待…' },
              { after: 45000, text: '仍在等待文件流返回…' },
            ];
        let stageIdx = 0;
        let progressTimer = null;
        const scheduleNext = () => {
          if (stageIdx >= stages.length) return;
          const delay = stages[stageIdx].after - (Date.now() - startedAt);
          progressTimer = setTimeout(() => {
            const s = stages[stageIdx];
            if (s && typeof pendingIdx === 'number') {
              setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx
                ? Object.assign({}, m, { text: s.text })
                : m));
            }
            stageIdx++;
            scheduleNext();
          }, Math.max(delay, 500));
        };
        const startedAt = Date.now();
        scheduleNext();
        try {
          const res = await window.API.proxyDownload(url, format || null);
          clearTimeout(progressTimer);
          if (res.status === 'choose_format') {
            setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
              who: 'ai',
              type: 'proxy-download-choice',
              meta: '花瓣下载',
              text: res.message || '请选择下载格式',
              formats: res.formats || [],
              onChoose: function(fmt) { runProxyDownload(url, fmt, pendingIdx); },
            } : m));
          } else {
            setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
              who: 'ai',
              type: 'proxy-download-result',
              meta: '花瓣下载',
              filename: res.filename,
              format: res.format,
              sizeText: fmtBytes(res.size),
              downloadUrl: (window.API_BASE || window.location.origin) + res.download_url,
            } : m));
          }
        } catch (e) {
          clearTimeout(progressTimer);
          setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
            who: 'ai',
            feedbackAt: Date.now(), feedbackError: e.message, text: formatAiImageError(e.message),
            meta: '花瓣下载',
          } : m));
        }
        setIsLoading(false);
      };
      await runProxyDownload(sourceUrl, selectedFormat, null);
      return;
    }

    // ── AI 生图指令匹配 ────────────────────────────────────────────────────────
    // 用户通过 UI 功能面板选择模型，输入框仅作为图片描述。
    const rawTargetAiModel = aiOptions.model || ((aiOptions.mode === 'nano-banana-pro' || aiOptions.mode === 'nano-banana-3' || aiOptions.mode === 'nano-banana-2.1') ? aiOptions.mode : (aiOptions.workflow === 'ai-image' ? 'gpt-image-2.6' : ''));
    const targetAiModel = rawTargetAiModel ? (normalizeAiImageModel(rawTargetAiModel) || rawTargetAiModel) : '';
    const isAiImageMode = Boolean(targetAiModel) || aiOptions.workflow === 'ai-image';

    // 继承上一张图修改、沿用需求重新生成还是全新需求，由后端 VLM 判断。
    if (isAiImageMode) {
      const plainText = text.trim();
      if (!plainText) {
        setMessages(msgs => [...msgs,
          { who: 'user', text, refPreviews: userRefPreviews, refMeta: userRefMeta },
          { who: 'ai', text: '请输入图片描述' },
        ]);
        return;
      }
      setMessages(msgs => [...msgs, { who: 'user', text: plainText, refPreviews: userRefPreviews, refMeta: userRefMeta, characters: aiOptions.characters }]);
      await runAiImageGeneration(targetAiModel || 'gpt-image-2.6', aiOptions.quickEditPrompt || plainText, plainText, refImages, aiOptions);
      return;
    }

    // ── 当前生图会话的自然语言修改 ───────────────────────────────────────────
    // 用户说“改成红色 / 背景换白色 / 更高级一点”时，必须继续走 /ai-image，
    // 后端会结合 chat_session_id 的历史 prompt，并自动把上一张结果图作为参考图。
    if (currentAiChatId && hasDoneAiImageInCurrentThread() && isLikelyAiImageFollowup(text)) {
      const lastOpts = getLastAiImageOptions();
      const model = normalizeAiImageModel(lastOpts?.model) || 'gpt-image-2.6';
      const opts = {
        ...aiOptions,
        size: lastOpts?.size || aiOptions.size,
        resolution: lastOpts?.resolution || aiOptions.resolution,
        variant: lastOpts?.variant || aiOptions.variant || 'flare',
        quality: lastOpts?.quality || aiOptions.quality || 'auto',
        provider: aiOptions.provider,
      };
      setMessages(msgs => [...msgs, { who: 'user', text, refPreviews: userRefPreviews, refMeta: userRefMeta, characters: aiOptions.characters }]);
      await runAiImageGeneration(model, text.trim(), text.trim(), refImages, opts);
      return;
    }

    // ── 特殊品流程 ────────────────────────────────────────────────────
    const isSpecialWorkflow = aiOptions.workflow === 'special' || aiOptions.workflow === 'special_full' || aiOptions.mode === 'special' || aiOptions.mode === 'special_full';
    if (isSpecialWorkflow) {
      let isFull = aiOptions.workflow === 'special_full' || aiOptions.mode === 'special_full';
      const routeMode = aiOptions.specialRouteMode || (aiOptions.mode === 'special_full' ? 'full' : 'auto');
      const specialRouteLogs = [];
      let missingMaterialError = '';
      if (routeMode === 'full') isFull = true;
      if (routeMode === 'normal') isFull = false;
      const detectSku = text.trim().split('，')[0] ? text.trim().split('，')[0].trim() : '';
      if (detectSku) {
        if (routeMode === 'auto') {
          specialRouteLogs.push(`自动线路：检查 SKU「${detectSku}」素材库图片…`);
        }
        try {
          const detectResp = await fetch(`${window.API_BASE || window.location.origin}/special-compose/detect?sku=${encodeURIComponent(detectSku)}`, { credentials: 'include' });
          if (detectResp.ok) {
            const detectData = await detectResp.json();
            if (detectData && detectData.has_any_material === false) {
              missingMaterialError = detectData.missing_message || `素材库中未找到货号「${detectSku}」的商品图片，已停止合成，避免输出空白图。请先核对货号是否正确，或将商品图放入素材库后再试。`;
            } else if (routeMode === 'auto') {
              isFull = Boolean(detectData && detectData.has_scene);
              const found = [];
              if (detectData && detectData.banner_found) found.push('Banner');
              if (detectData && detectData.poster_found) found.push('Poster');
              if (detectData && detectData.poster1_found) found.push('Poster1');
              specialRouteLogs.push(found.length > 0
                ? `素材检测完成：发现 ${found.join('、')}，选择特殊品（完整）流程`
                : '素材检测完成：未发现 Banner / Poster / Poster1，选择普通特殊品流程');
            }
          } else if (routeMode === 'auto') {
            specialRouteLogs.push(`素材检测请求失败（HTTP ${detectResp.status}），按普通特殊品流程继续`);
          }
        } catch (detectError) {
          console.warn('Detect special materials failed:', detectError);
          if (routeMode === 'auto') {
            specialRouteLogs.push(`素材检测异常，按普通特殊品流程继续：${detectError && detectError.message ? detectError.message : '未知错误'}`);
          }
        }
      }
      const _cmdLabel  = isFull ? '特殊品（完整）' : '特殊品';
      const _endpoint  = isFull ? '/special-compose-full' : '/special-compose';
      const _pollBase  = isFull ? '/special-compose-full' : '/special-compose';
      const _errHint   = '请提供 SKU，格式：SKU，文案，时间文案';
      const _tplHint = '未找到对应的特殊品模板，请联系管理员检查 Penpot 模板配置，无需手动选择模板。';
      const displayText = text.trim();
      if (missingMaterialError) {
        setMessages(msgs => [
          ...msgs,
          { who: 'user', text: displayText, refPreviews: userRefPreviews, refMeta: userRefMeta },
          {
            who: 'ai', type: 'generating',
            status: 'failed', meta: _cmdLabel,
            error: missingMaterialError,
          },
        ]);
        return;
      }
      let templates = Array.isArray(window.TEMPLATES) ? window.TEMPLATES : [];
      let effectiveTemplate = templates.find(function(t) {
        return isFull ? t.is_special_full : (t.is_special && !t.is_special_full);
      });

      setMessages(msgs => [...msgs, { who: 'user', text: displayText, refPreviews: userRefPreviews, refMeta: userRefMeta }]);
      setIsLoading(true);
      // 先插入 generating 消息占位
      let specialMsgIdx = null;
      setMessages(msgs => {
        specialMsgIdx = msgs.length;
        return [...msgs, {
          who: 'ai', type: 'generating',
          logs: specialRouteLogs.concat([`已选择${_cmdLabel}流程，正在启动合成…`]),
          status: 'running', meta: _cmdLabel,
          startedAt: Date.now(),
        }];
      });
      try {
        const args = displayText;
        const parts = args.split('，').map(s => s.trim());
        const sku = parts[0] || '';
        const fields = { name: parts[1] || '', time: parts[2] || '' };
        if (!sku) throw new Error(_errHint);
        if (!effectiveTemplate) {
          try {
            const data = await window.API.fetchTemplates();
            templates = window.aggregateTemplates(data);
            window.TEMPLATES = templates;
            effectiveTemplate = templates.find(t => isFull ? t.is_special_full : (t.is_special && !t.is_special_full));
          } catch (err) {
            throw new Error('Penpot 模板服务暂时不可用，请稍后重试；无需手动选择模板。' + (err.message || ''));
          }
        }
        if (!effectiveTemplate) throw new Error(_tplHint);

        const frameIds = effectiveTemplate.frames ? effectiveTemplate.frames.map(f => f.id) : [effectiveTemplate.id];
        const fileId = effectiveTemplate.file_id || (effectiveTemplate.frames && effectiveTemplate.frames[0]?.file_id);
        const pageId = effectiveTemplate.page_id || (effectiveTemplate.frames && effectiveTemplate.frames[0]?.page_id);

        const resp = await fetch(_endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file_id: fileId, page_id: pageId, frame_ids: frameIds, sku, fields, export_scale: 2.0 }),
        });
        if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e.detail || resp.status); }
        const job = await resp.json();

        // 轮询 + 实时更新日志
        let done = false;
        const specialPollStartedAt = Date.now();
        let specialPollDeadline = specialPollStartedAt + 180000;
        while (Date.now() < specialPollDeadline && !done) {
          await new Promise(r => setTimeout(r, 1500));
          const s = await fetch(`${_pollBase}/${job.id}`).then(r => r.json());
          if (s.recovering) {
            specialPollDeadline = Math.min(specialPollStartedAt + 3600000, Math.max(specialPollDeadline, Date.now() + 180000));
          }
          setMessages(msgs => msgs.map((m, idx) => {
            if (idx !== specialMsgIdx) return m;
            const finishing = s.status === 'done' || s.status === 'failed';
            return { ...m, logs: specialRouteLogs.concat(s.progress || []), status: s.status,
              ...(finishing && m.startedAt ? { finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000) } : {}),
            };
          }));
          if (s.status === 'done') {
            // 优先用后端记录的 result_paths（支持变体 _v1/_v2 命名），降级到旧模式
            const buildUrls = () => {
              if (s.result_paths && s.result_paths.length > 0) {
                // result_paths 是绝对路径，提取 {job_id}/frame_xxx.png 部分
                return s.result_paths.map(p => {
                  const m = p.replace(/\\/g, '/').match(/results\/(.+)$/);
                  return m ? `/results/${m[1]}` : null;
                }).filter(Boolean);
              }
              // 降级：旧命名 frame_{i}.png
              const frameIds = s.result_frame_ids || [];
              return frameIds.map((_, i) => `/results/${job['id']}/frame_${i}.png`);
            };
            const frameNames = s.result_frame_names && s.result_frame_names.length > 0
              ? s.result_frame_names
              : (effectiveTemplate.frames && effectiveTemplate.frames.length > 0 ? effectiveTemplate.frames : [effectiveTemplate]).map(f => f.name || f.variant || '画板');
            const resultImages = Array.isArray(s.result_images) && s.result_images.length > 0
              ? s.result_images.map(function(image) {
                  return {
                    url: image.url,
                    name: image.name,
                    meta: { specialComposeSourceUrl: image.url, specialComposeDownloadUrl: image.download_url },
                    frameIndex: image.frame_index,
                  };
                })
              : buildUrls().map(function(url) { return { url }; });
            const urls = resultImages.map(function(image) { return image.url; });
            const zipUrl = `${_pollBase}/${job['id']}/download-zip?names=${encodeURIComponent(frameNames.join(','))}`;
            setMessages(msgs => msgs.map((m, idx) => {
              if (idx !== specialMsgIdx) return m;
              return { ...m, status: 'done', specialUrls: urls, penpotUrl: s.penpot_edit_url, zipUrl };
            }));
            // 构建 resultTpl 供画布预览
            if (onComposeComplete && urls.length > 0 && effectiveTemplate) {
              const base = structuredClone(effectiveTemplate);
              const baseFrames = base.frames && base.frames.length > 0 ? base.frames : [base];
              base.frames = resultImages.map((image, i) => ({
                ...(baseFrames[image.frameIndex != null ? image.frameIndex : i] || baseFrames[0]),
                name: image.name || frameNames[image.frameIndex != null ? image.frameIndex : i] || '画板',
                resultUrl: image.url,
              }));
              base._frameNames = frameNames;
              window.lastComposeJobId = job['id'];
              window.lastComposeEndpoint = _pollBase;
              window.lastComposeFrameNames = frameNames;
              onComposeComplete(null, s.penpot_edit_url, resultImages, base);
            }
            done = true;
          } else if (s.status === 'failed') {
            throw new Error(s.error || '合成失败');
          }
        }
        if (!done) throw new Error('等待合成结果超时，任务可能仍在处理，请稍后查看任务记录。');
      } catch (e) {
        setMessages(msgs => msgs.map((m, idx) => {
          if (idx !== specialMsgIdx) return m;
          return {
            ...m,
            status: 'failed',
            error: e.message,
            ...(m.startedAt ? { finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000) } : {}),
          };
        }));
      }
      setIsLoading(false);
      return;
    }

    // ── 普通消息 ─────────────────────────────────────────────────────────────
    setIsLoading(true);
    let thinkingIdx = null;
    setMessages(msgs => {
      thinkingIdx = msgs.length + 1; // +1 跳过用户消息，定位到 thinking 占位
      return [...msgs,
        { who: 'user', text, refPreviews: userRefPreviews, refMeta: userRefMeta, activeSkill: activeSkill },
        { who: 'ai', type: 'thinking', text: '...' },
      ];
    });
    try {
      const reply = await window.API.chatWithAI(
        [{ role: 'user', content: executionText }],
        { skill: activeSkill }
      );
      setMessages(msgs => msgs.map((m, i) =>
        i === thinkingIdx ? { who: 'ai', text: reply || '...', meta: 'AI' } : m
      ));
    } catch (e) {
      setMessages(msgs => msgs.map((m, i) =>
        i === thinkingIdx ? { who: 'ai', feedbackAt: Date.now(), feedbackError: e.message, text: formatAiImageError(e.message), meta: '错误' } : m
      ));
    }
    setIsLoading(false);
  }, [agentEnabled, agentV3Active, agentSessionId, applyAgentEvent, followAgentTurn, resetAgentCursor, currentAiChatId, ensureAgentSession, pushAgentImagesToCanvas, getLastAiImageOptions, hasDoneAiImageInCurrentThread, isLikelyAiImageFollowup, isLoading, loadAiChatHistory, materializeReferenceImages, normalizeAiImageModel, onComposeComplete, runAiImageGeneration, template]);

  // ── 快捷回复：点击选项按钮触发 ──────────────────────────────────────────────
  const handleQuickReply = React.useCallback(function(value, choicePayload) {
    handleSend(value, [], choicePayload ? { choicePayload: choicePayload } : {});
  }, [handleSend]);

  // ── 生图失败：重试 / 编辑后重发 ──────────────────────────────────────────
  const handleRetryAiImage = React.useCallback(function(msg) {
    if (!msg || !msg.retryArgs || isLoading) return;
    const args = msg.retryArgs.slice();
    const isBatch = Array.isArray(msg.images) && msg.images.length > 0;
    if (msg.jobId && !isBatch) {
      args[4] = Object.assign({}, args[4], { retryFromJobId: msg.jobId, batchCount: 1 });
    }
    runAiImageGeneration.apply(null, args);
  }, [isLoading, runAiImageGeneration]);
  const handleEditResend = React.useCallback(function(msg) {
    const args = msg && msg.retryArgs;
    const text = (args && (args[2] || args[1])) || (msg && msg.prompt) || '';
    const model = (args && args[0]) || (msg && msg.model) || '';
    if (text) setLocalSeed({ text: String(text), mode: normalizeAiImageModel(model) || 'gpt-image-2.6', characterIds: (args && args[4] && args[4].characterIds) || [] });
  }, [normalizeAiImageModel]);
  const handlePickSkill = React.useCallback(function(skill) {
    if (!skill || !skill.name) return;
    setLocalSeed({ text: '', skill: skill.name });
  }, []);
  const [skillUploading, setSkillUploading] = React.useState(false);
  const refreshAgentSkills = React.useCallback(function() {
    return window.API.listAgentSkills().then(function(skills) {
      setAgentSkills(Array.isArray(skills) ? skills : []);
    });
  }, []);
  const handleUploadSkill = React.useCallback(async function(file) {
    setSkillUploading(true);
    try {
      let result;
      try {
        result = await window.API.uploadAgentSkill(file, false);
      } catch (err) {
        if (err.status !== 409) throw err;
        const ok = await window.dfConfirm({ title: '覆盖同名技能？', message: err.message + '，上传后会覆盖原来的内容。', confirmText: '覆盖' });
        if (!ok) return;
        result = await window.API.uploadAgentSkill(file, true);
      }
      await refreshAgentSkills();
      const skill = result.skill || {};
      const warnings = Array.isArray(result.warnings) ? result.warnings : [];
      handlePickSkill(skill);
      window.dfToast('已添加技能「' + (skill.title || skill.name) + '」' + (warnings.length ? '。' + warnings.join('；') : ''), { tone: warnings.length ? 'warn' : 'ok', duration: warnings.length ? 6000 : 3200 });
    } catch (err) {
      window.dfToast('添加技能失败：' + ((err && err.message) || err), { tone: 'danger' });
    } finally {
      setSkillUploading(false);
    }
  }, [handlePickSkill, refreshAgentSkills]);
  const handleDeleteSkill = React.useCallback(async function(skill) {
    if (!skill || !skill.name) return;
    const ok = await window.dfConfirm({ title: '删除技能「' + (skill.title || skill.name) + '」？', message: '删除后无法恢复。', confirmText: '删除', danger: true });
    if (!ok) return;
    try {
      await window.API.deleteAgentSkill(skill.name);
      await refreshAgentSkills();
      window.dfToast('已删除技能「' + (skill.title || skill.name) + '」', { tone: 'ok' });
    } catch (err) {
      window.dfToast('删除技能失败：' + ((err && err.message) || err), { tone: 'danger' });
    }
  }, [refreshAgentSkills]);

  // 技能列表同时供欢迎页和输入框使用
  React.useEffect(() => {
    let alive = true;
    if (!window.API || !window.API.listAgentSkills) return function() { alive = false; };
    window.API.listAgentSkills()
      .then(function(skills) {
        if (!alive) return;
        setAgentSkills(Array.isArray(skills) ? skills : []);
      })
      .catch(function(err) { console.warn('Load agent skills failed:', err); });
    return function() { alive = false; };
  }, []);
  const handleComposerSeedConsumed = React.useCallback(function() {
    setLocalSeed(null);
    if (onSeedConsumed) onSeedConsumed();
  }, [onSeedConsumed]);

  // ── 画布快捷编辑生图请求监听 ──────────────────────────────────────────────
  const lastQuickEditKeyRef = React.useRef(null);
  React.useEffect(() => {
    if (!quickEditRequest || !quickEditRequest.prompt) return;
    if (quickEditRequest.key && quickEditRequest.key === lastQuickEditKeyRef.current) return;
    lastQuickEditKeyRef.current = quickEditRequest.key;

    const promptText = String(quickEditRequest.prompt).trim();
    if (!promptText) return;
    const displayText = String(quickEditRequest.displayPrompt || '').trim() || promptText;

    const rawImg = quickEditRequest.image;
    const src = rawImg && (rawImg.src || rawImg.url || '');
    const refs = src ? [{
      sourceUrl: src,
      previewUrl: src,
      src: src,
      name: (rawImg && rawImg.name) || 'reference.png',
    }] : [];

    handleSend(displayText, refs, {
      workflow: 'ai-image',
      // 带坐标标记的完整提示词只用于生图，不显示在聊天框
      quickEditPrompt: promptText,
      model: 'gpt-image-2.6',
      provider: 'auto',
      quality: 'auto',
      size: 'auto',
      resolution: '1K',
    });
  }, [quickEditRequest, handleSend]);

  const handleParseTable = React.useCallback(async (file, filename, imageType) => {
    // Add user message showing file was uploaded
    setMessages(msgs => [...msgs, { who: 'user', text: '已上传 ' + filename, file: filename, imageType: imageType }]);
    setIsLoading(true);
    try {
      const result = await window.API.parseTable(file, templateFields, imageType);
      // Add AI message with parse result
      setMessages(msgs => [...msgs, {
        who: 'ai',
        type: 'parse-result',
        data: result,
        meta: '解析了 ' + result.products.length + ' 个产品',
        fields: templateFields
      }]);
    } catch (e) {
      setMessages(msgs => [...msgs, { who: 'ai', feedbackAt: Date.now(), feedbackError: e.message, text: formatAiImageError(e.message), meta: '错误' }]);
    }
    setIsLoading(false);
  }, [isLoading, templateFields]);

  const handleSmartDistribute = React.useCallback(async (file, filename, mode) => {
    const distributeMode = mode === 'patch' ? 'patch' : 'full';
    const modeLabel = distributeMode === 'patch' ? '增量铺货' : '全量铺货';
    const pendingId = 'smart-distribute-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    setMessages(msgs => [
      ...msgs,
      { who: 'user', type: 'file-attach', text: filename, file: filename },
      { who: 'ai', type: 'smart-distribute-loading', id: pendingId, fileName: filename, meta: modeLabel, modeLabel: modeLabel, startedAt: Date.now() }
    ]);
    setIsLoading(true);
    try {
      const result = await window.API.smartDistribute(file, { mode: distributeMode });
      // 每个 job 组装独立 JSON（只包该 job），自动复制第一个
      var jobJsons = (result.jobs || []).map(function(job) {
        var source = Object.assign({}, result.source || {});
        if (job.batchType) source.batchType = job.batchType;
        if (job.batchLabel) source.batchLabel = job.batchLabel;
        var single = {
          schemaVersion: result.schemaVersion,
          mode: result.mode,
          source: source,
          defaults: result.defaults,
          summary: job.summary || {},
          jobs: [job],
        };
        var str = '';
        try { str = JSON.stringify(single, null, 2); } catch(e) { str = ''; }
        return str;
      });
      var autoCopied = false;
      if (jobJsons.length > 0 && jobJsons[0]) {
        try {
          autoCopied = await copyTextToClipboard(jobJsons[0]);
        } catch(e) {
          autoCopied = false;
        }
      }
      setMessages(msgs => msgs.map(function(m) {
        return m.id === pendingId ? {
          who: 'ai',
          type: 'smart-distribute',
          data: result,
          jobJsons: jobJsons,
          meta: '智能铺货',
          copied: autoCopied,
        } : m;
      }));
    } catch (e) {
      setMessages(msgs => msgs.map(function(m) {
        return m.id === pendingId ? { who: 'ai', feedbackAt: Date.now(), feedbackError: e.message, text: formatAiImageError(e.message), meta: '错误' } : m;
      }));
    }
    setIsLoading(false);
  }, [isLoading]);

  const handleCompose = React.useCallback(async (template, parseResult) => {
    if (!template || !parseResult) return;
    // Build slots from products with image_path
    const slots = {};
    parseResult.products.forEach((p, i) => {
      if (p.image_path) {
        slots['product_' + (i + 1)] = {
          image_path: p.image_path,
          name: p.name || null,
          price: p.price || null,
          tag: p.tag || null,
          spec: p.spec || null,
        };
      }
    });
    if (Object.keys(slots).length === 0) return;
    setIsLoading(true);
    // Add generating message
    let msgId = null;
    setMessages(msgs => {
      msgId = msgs.length;
      return [...msgs, {
        who: 'ai',
        type: 'generating',
        jobId: null,
        logs: ['正在启动合成任务...'],
        meta: '模板合成',
        startedAt: Date.now(),
      }];
    });
    try {
      const job = await window.API.createCompose({
        file_id: template.file_id,
        template_frame_id: template.id,
        page_id: template.page_id,
        slots: slots,
        export_scale: 2.0,
      });
      // Poll for status
      const pollInterval = setInterval(async () => {
        try {
          const status = await window.API.getCompose(job.id);
          // Update logs
          setMessages(msgs => msgs.map((m, i) => {
            if (i !== msgId) return m;
            const finishing = status.status === 'done' || status.status === 'failed';
            return {
              ...m,
              jobId: job.id,
              status: status.status,
              logs: status.progress || [],
              resultPath: status.result_path,
              penpotUrl: status.penpot_edit_url || m.penpotUrl,
              error: status.error,
              ...(finishing && m.startedAt ? { finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000) } : {}),
            };
          }));
          // Stop polling if done or failed
          if (status.status === 'done' || status.status === 'failed') {
            clearInterval(pollInterval);
            setIsLoading(false);
            if (status.status === 'done' && onComposeComplete) {
              onComposeComplete(job.id, status.penpot_edit_url);
            }
          }
        } catch (e) {
          clearInterval(pollInterval);
          setIsLoading(false);
          setMessages(msgs => msgs.map((m, i) => {
            if (i !== msgId) return m;
            return { ...m, status: 'failed', error: e.message };
          }));
        }
      }, 1000);
    } catch (e) {
      setMessages(msgs => msgs.map((m, i) => {
        if (i !== msgId) return m;
        return { ...m, status: 'failed', error: e.message };
      }));
      setIsLoading(false);
    }
  }, [templateFields]);

  const toggleAgentMode = React.useCallback(function() {
    if (isLoading) return;
    setHistoryOpen(false);
    setAgentEnabled(function(prev) {
      if (prev) {
        setMessages(defaultMessages);
      }
      return !prev;
    });
  }, [defaultMessages, isLoading]);

  const historyControl = (
    <div ref={historyWrapRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={openHistory}
        title={agentEnabled ? 'Agent 历史对话' : '历史对话'}
        aria-label="历史对话"
        style={{
          height: 28,
          width: 24,
          display: 'inline-grid',
          placeItems: 'center',
          padding: 0,
          borderRadius: 7,
          background: historyOpen ? 'var(--panel-2)' : 'transparent',
          border: '1px solid ' + (historyOpen ? 'var(--line)' : 'transparent'),
          color: historyOpen ? 'var(--ink)' : 'var(--ink-3)',
          cursor: 'pointer',
          fontSize: 11,
        }}
        onMouseEnter={(e) => { if (!historyOpen) { e.currentTarget.style.background = 'var(--panel-2)'; e.currentTarget.style.color = 'var(--ink)'; } }}
        onMouseLeave={(e) => { if (!historyOpen) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--ink-3)'; } }}
      >
        <I.file size={14}/>
      </button>

      {historyOpen && (
        <div style={{
          position: 'absolute',
          top: 30,
          right: 0,
          width: 196,
          maxHeight: 288,
          overflowY: 'auto',
          borderRadius: 12,
          background: 'var(--panel)',
          border: '1px solid var(--line)',
          boxShadow: '0 10px 24px rgba(15, 23, 42, 0.08)',
          zIndex: 30,
          padding: 6,
        }}>
          <div className="mono" style={{
            padding: '6px 8px 7px',
            fontSize: 11,
            color: 'var(--ink-3)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}>{agentEnabled ? 'Agent chats' : 'AI chats'}</div>
          {historyLoading && (
            <div style={{ padding: '8px', fontSize: 11, color: 'var(--ink-3)' }}>加载中...</div>
          )}
          {!historyLoading && historySessions.length === 0 && (
            <div style={{ padding: '8px', fontSize: 11, color: 'var(--ink-3)' }}>暂无历史对话</div>
          )}
          {!historyLoading && historySessions.map(function(session) {
            var activeId = agentEnabled ? agentSessionId : currentAiChatId;
            var title = session.title || '未命名对话';
            var metaLine = agentEnabled && session.updated_at
              ? new Date(session.updated_at * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
              : '';
            return (
              <div
                key={session.id}
                onMouseEnter={() => setHoveredHistoryId(session.id)}
                onMouseLeave={() => {
                  setHoveredHistoryId(function(prev) { return prev === session.id ? '' : prev; });
                  setConfirmDeleteId(function(prev) { return prev === session.id ? '' : prev; });
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 0',
                }}
              >
                <button
                  onClick={() => {
                    if (agentEnabled) restoreAgentSession(session.id, !!session.legacy);
                    else restoreAiChatSession(session.id);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    padding: '8px 9px',
                    borderRadius: 8,
                    background: activeId === session.id ? 'var(--panel-2)' : 'transparent',
                    border: '1px solid ' + (activeId === session.id ? 'var(--line-2)' : 'transparent'),
                    color: activeId === session.id ? 'var(--ink)' : 'var(--ink-2)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                  title={title}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>{title}</span>
                    {session.legacy && (
                      <span style={{
                        flexShrink: 0,
                        fontSize: 10,
                        lineHeight: '16px',
                        padding: '0 5px',
                        borderRadius: 999,
                        border: '1px solid var(--line-2)',
                        color: 'var(--ink-3)',
                        background: 'var(--panel-2)',
                      }}>旧版</span>
                    )}
                  </div>
                  {metaLine && (
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 3 }}>
                      {metaLine}
                    </div>
                  )}
                </button>
                {(hoveredHistoryId === session.id || confirmDeleteId === session.id) && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (confirmDeleteId !== session.id) { setConfirmDeleteId(session.id); return; }
                      setConfirmDeleteId('');
                      if (agentEnabled) deleteAgentSession(session.id, !!session.legacy);
                      else deleteAiChatHistory(session.id);
                    }}
                    title={confirmDeleteId === session.id ? '再点一次删除' : '删除'}
                    aria-label={confirmDeleteId === session.id ? '确认删除' : '删除'}
                    style={{
                      height: 22,
                      minWidth: 22,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 6,
                      padding: confirmDeleteId === session.id ? '0 7px' : 0,
                      background: confirmDeleteId === session.id ? 'var(--danger)' : 'transparent',
                      border: 'none',
                      color: confirmDeleteId === session.id ? 'white' : 'var(--ink-3)',
                      fontSize: 11,
                      cursor: 'pointer',
                    }}
                  >
                    {confirmDeleteId === session.id ? '删除' : <I.trash size={11}/>}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'var(--panel)',
      borderLeft: '1px solid var(--line)',
      position: 'relative',
    }}>
      {/* Header */}
      <div style={{
        height: 44, flexShrink: 0,
        display: 'flex', alignItems: 'center',
        padding: '0 10px 0 12px', gap: 2,
        borderBottom: '1px solid var(--line)',
      }}>
        <div ref={modeMenuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setModeMenuOpen(v => !v)}
            aria-haspopup="menu"
            aria-expanded={modeMenuOpen}
            title="切换模式"
            style={{
              height: 28,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '0 6px 0 8px',
              marginLeft: -6,
              borderRadius: 7,
              background: modeMenuOpen ? 'var(--panel-2)' : 'transparent',
              border: 'none',
              color: 'var(--ink)',
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: '-0.01em',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { if (!modeMenuOpen) e.currentTarget.style.background = 'var(--panel-2)'; }}
            onMouseLeave={(e) => { if (!modeMenuOpen) e.currentTarget.style.background = 'transparent'; }}
          >
            {agentEnabled
              ? <I.route size={14} style={{ color: 'var(--ink-2)', marginRight: 2 }}/>
              : <I.sparkles size={14} style={{ color: 'var(--ink-2)', marginRight: 2 }}/>}
            {agentEnabled ? 'Agent' : 'AI助手'}
            <I.chevronDown size={12} style={{ color: 'var(--ink-3)', transform: modeMenuOpen ? 'rotate(180deg)' : 'none' }}/>
          </button>
          {modeMenuOpen && (
            <div role="menu" className="df-pop-in" style={{
              position: 'absolute',
              top: 34,
              left: -6,
              width: 168,
              borderRadius: 11,
              background: 'var(--panel)',
              border: '1px solid var(--line)',
              boxShadow: 'var(--shadow-pop)',
              zIndex: 30,
              padding: 4,
            }}>
              {[{ key: 'chat', label: 'AI助手', icon: I.sparkles, on: !agentEnabled }, { key: 'agent', label: 'Agent', icon: I.route, on: agentEnabled }].map(function(opt) {
                const OptIcon = opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={opt.on}
                    onClick={() => {
                      setModeMenuOpen(false);
                      if (!opt.on) toggleAgentMode();
                    }}
                    style={{
                      width: '100%',
                      height: 32,
                      padding: '0 8px',
                      borderRadius: 7,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: opt.on ? 'var(--panel-2)' : 'transparent',
                      border: 'none',
                      color: opt.on ? 'var(--ink)' : 'var(--ink-2)',
                      fontSize: 12,
                      fontWeight: opt.on ? 600 : 400,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => { if (!opt.on) e.currentTarget.style.background = 'var(--panel-2)'; }}
                    onMouseLeave={(e) => { if (!opt.on) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <OptIcon size={14} style={{ color: 'var(--ink-2)' }}/>
                      {opt.label}
                    </span>
                    {opt.on && <I.check size={12}/>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {agentEnabled && agentV3Active && !agentLegacyReadonly && agentV3IsAdmin && agentSessionId && (
          <button
            type="button"
            onClick={openAgent3Traces}
            title="查看本会话 Agent 执行轨迹与参考图编译详情"
            style={{
              height: 20,
              padding: '0 6px',
              marginLeft: 4,
              borderRadius: 6,
              border: '1px solid var(--line-2)',
              background: 'transparent',
              color: 'var(--ink-3)',
              fontSize: 10,
              cursor: 'pointer',
            }}
          >轨迹</button>
        )}
        <div style={{ flex: 1 }}/>
        {historyControl}
        <button
          type="button"
          onClick={startNewAiChat}
          disabled={isLoading}
          title={isLoading ? '生成中暂不可新建对话' : (agentEnabled ? '新建 Agent 对话' : '新对话')}
          aria-label="新对话"
          style={{
            marginLeft: -2,
            height: 28,
            width: 24,
            display: 'inline-grid',
            placeItems: 'center',
            padding: 0,
            borderRadius: 7,
            background: 'transparent',
            border: '1px solid transparent',
            color: 'var(--ink-3)',
            fontSize: 11,
            cursor: isLoading ? 'not-allowed' : 'pointer',
            opacity: isLoading ? 0.5 : 1,
            flexShrink: 0,
          }}
          onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.background = 'var(--panel-2)'; e.currentTarget.style.color = 'var(--ink)'; } }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--ink-3)'; }}
        >
          {/* 光学对齐：+ 号笔画不围合，需比文件图标大一号才显得等大；同时降低描边保持线宽一致 */}
          <I.plus size={18} stroke={1.2}/>
        </button>
      </div>

      {publishDialog && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 90,
          background: 'rgba(15,23,42,0.24)',
          display: 'grid',
          placeItems: 'center',
        }}>
          <div style={{
            width: 360,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: 14,
            background: 'var(--panel)',
            border: '1px solid var(--line-2)',
            boxShadow: '0 18px 50px rgba(15,23,42,0.18)',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'grid', placeItems: 'center' }}>
                <I.sparkles size={14}/>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>发布到灵感</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>选择分类，标签可选，方便后续检索。</div>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', marginBottom: 7 }}>分类</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {CHAT_INSPIRATION_CATEGORIES.map(function(cat) {
                  const active = publishDialog.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={publishDialog.submitting}
                      onClick={function() { setPublishDialog(function(prev) { return prev ? Object.assign({}, prev, { category: cat.id }) : prev; }); }}
                      style={{
                        height: 28,
                        padding: '0 10px',
                        borderRadius: 999,
                        border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line-2)'),
                        background: active ? 'var(--ink)' : 'var(--panel-2)',
                        color: active ? 'white' : 'var(--ink-2)',
                        fontSize: 11,
                        cursor: publishDialog.submitting ? 'default' : 'pointer',
                      }}
                    >{cat.label}</button>
                  );
                })}
              </div>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>标签（可选）</span>
              <input
                value={publishDialog.tags}
                disabled={publishDialog.submitting}
                placeholder="例如：鞋类, 小红书, 夏季活动"
                onChange={function(e) { setPublishDialog(function(prev) { return prev ? Object.assign({}, prev, { tags: e.target.value }) : prev; }); }}
                style={{
                  height: 34,
                  borderRadius: 9,
                  border: '1px solid var(--line-2)',
                  background: 'var(--panel-2)',
                  color: 'var(--ink)',
                  outline: 'none',
                  padding: '0 10px',
                  fontSize: 12,
                }}
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
              <button
                type="button"
                disabled={publishDialog.submitting}
                onClick={function() { setPublishDialog(null); }}
                style={{ height: 32, padding: '0 13px', borderRadius: 8, border: '1px solid var(--line-2)', background: 'var(--panel)', color: 'var(--ink-2)', fontSize: 12, cursor: publishDialog.submitting ? 'default' : 'pointer' }}
              >取消</button>
              <button
                type="button"
                disabled={publishDialog.submitting}
                onClick={confirmPublishInspiration}
                style={{ height: 32, padding: '0 15px', borderRadius: 8, border: '1px solid var(--ink)', background: 'var(--ink)', color: 'white', fontSize: 12, fontWeight: 600, cursor: publishDialog.submitting ? 'default' : 'pointer', opacity: publishDialog.submitting ? 0.7 : 1 }}
              >{publishDialog.submitting ? '发布中…' : '确认发布'}</button>
            </div>
          </div>
        </div>
      )}

      {traceModal && (
        <div
          onClick={() => setTraceModal(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1200,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(820px, 92vw)', maxHeight: '82vh',
              background: 'var(--panel)', border: '1px solid var(--line)',
              borderRadius: 14, boxShadow: 'var(--shadow-pop)',
              display: 'flex', flexDirection: 'column', overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>Agent v3 执行轨迹（管理员视图）</span>
              <button type="button" onClick={() => setTraceModal(null)} style={{ border: 'none', background: 'transparent', color: 'var(--ink-3)', cursor: 'pointer', fontSize: 12 }}>关闭</button>
            </div>
            <div style={{ padding: 14, overflow: 'auto', fontSize: 11, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: 'var(--ink-2)' }}>
              {traceModal.loading ? '正在加载轨迹…' : traceModal.error ? traceModal.error : JSON.stringify(traceModal.data, null, 2)}
            </div>
          </div>
        </div>
      )}

      <ChatReturned messages={messages} template={template} onCompose={handleCompose} isGenerating={isLoading} user={user} greetingKey={greetingResetKey} onQuickReply={handleQuickReply} agentEnabled={agentEnabled} onPublishInspiration={handlePublishInspiration} onUnpublishInspiration={handleUnpublishInspiration} onRetry={handleRetryAiImage} onEditResend={handleEditResend} agentSkills={agentSkills} onPickSkill={handlePickSkill} onUploadSkill={handleUploadSkill} onDeleteSkill={handleDeleteSkill} skillUploading={skillUploading}/>

      {agentEnabled && agentLegacyReadonly && (
        <div style={{
          margin: '0 12px 6px',
          padding: '7px 10px',
          borderRadius: 9,
          border: '1px solid var(--line-2)',
          background: 'var(--panel-2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 11,
          color: 'var(--ink-3)',
        }}>
          <span>历史旧版对话（只读），直接发消息将自动开启新对话</span>
          <button
            type="button"
            onClick={startNewAiChat}
            style={{
              flexShrink: 0,
              height: 22,
              padding: '0 8px',
              borderRadius: 6,
              border: '1px solid var(--line-2)',
              background: 'var(--panel)',
              color: 'var(--ink-2)',
              fontSize: 11,
              cursor: 'pointer',
            }}
          >开启新对话</button>
        </div>
      )}

      <Composer
        onSend={handleSend}
        onStop={agentEnabled ? stopAgentTurn : undefined}
        onParseTable={handleParseTable}
        onSmartDistribute={handleSmartDistribute}
        isLoading={isLoading}
        template={template}
        lastSubmittedMessage={lastSubmittedMessage}
        agentEnabled={agentEnabled}
        onToggleAgent={toggleAgentMode}
        resetKey={composerResetKey}
        onRequestSpecialTemplate={onRequestSpecialTemplate}
        seedPrompt={localSeed || seedPrompt}
        onSeedConsumed={handleComposerSeedConsumed}
        canvasReferenceSelection={canvasReferenceSelection}
        agentSkills={agentSkills}
        preferences={user && user.preferences}
      />
    </div>
  );
};

window.Chat = Chat;
