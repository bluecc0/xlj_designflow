// Polls /health every 30s and renders compact status icons.

const STATUS_COLORS = {
  loading: 'var(--warn)',
  ok: 'var(--ok)',
  err: 'var(--danger)',
};

const StatusIcon = ({ title, fetchUrl, okKey, icon: Icon, renderDetail, placement = 'bottom' }) => {
  const [status, setStatus] = React.useState('loading'); // 'loading' | 'ok' | 'err'
  const [payload, setPayload] = React.useState(null);
  const [open, setOpen] = React.useState(false);
  const wrapRef = React.useRef(null);

  React.useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch(fetchUrl);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!alive) return;
        setPayload(data);
        if (okKey) {
          setStatus(data[okKey]?.connected ? 'ok' : 'err');
        } else {
          setStatus(data.status === 'ok' ? 'ok' : 'err');
        }
      } catch {
        if (alive) {
          setPayload(null);
          setStatus('err');
        }
      }
    };
    check();
    const iv = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [fetchUrl, okKey]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current || wrapRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const color = STATUS_COLORS[status] || STATUS_COLORS.err;
  const pulse = status === 'loading';
  const text = status === 'loading' ? '检测中' : status === 'ok' ? '正常' : '异常';
  const detail = renderDetail ? renderDetail(payload) : null;
  const clickable = Boolean(detail);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <button
        title={title + '：' + text}
        aria-label={title + '：' + text}
        onClick={clickable ? () => setOpen(v => !v) : undefined}
        style={{
          width: 28,
          height: 28,
          borderRadius: 7,
          background: open ? 'var(--accent-soft)' : 'var(--panel-2)',
          border: '1px solid ' + (open ? 'var(--accent)' : 'var(--line-2)'),
          display: 'grid',
          placeItems: 'center',
          position: 'relative',
          color: 'var(--ink-2)',
          cursor: clickable ? 'pointer' : 'default',
        }}
      >
        <span
          style={{ display: 'grid', placeItems: 'center' }}
        >
          <Icon size={13} stroke={2}/>
        </span>
        <span
          style={{
            position: 'absolute',
            right: 4,
            bottom: 4,
            width: 6,
            height: 6,
            borderRadius: 99,
            background: color,
            boxShadow: '0 0 0 2px ' + (open ? 'var(--accent-soft)' : 'var(--panel-2)'),
            transition: 'background 300ms',
          }}
        />
        {pulse && (
          <span
            style={{
              position: 'absolute',
              right: 2,
              bottom: 2,
              width: 10,
              height: 10,
              borderRadius: 99,
              background: color,
              opacity: 0.22,
              animation: 'statusPulse 1.6s ease-in-out infinite',
            }}
          />
        )}
      </button>
      {open && detail && (
        <div style={{
          position: 'absolute',
          ...(placement === 'top'
            ? { bottom: 'calc(100% + 8px)', top: 'auto' }
            : { top: 'calc(100% + 8px)' }),
          right: 0,
          minWidth: 180,
          padding: 10,
          borderRadius: 8,
          background: 'var(--panel)',
          border: '1px solid var(--line)',
          boxShadow: '0 10px 24px rgba(0,0,0,0.12)',
          zIndex: 30,
        }}>
          {detail}
        </div>
      )}
      <style>{`@keyframes statusPulse{0%,100%{transform:scale(1);opacity:.22}50%{transform:scale(1.7);opacity:0}}`}</style>
    </div>
  );
};

const InspirationCurveIcon = () => {
  const groupRef = React.useRef(null);
  const pathRef = React.useRef(null);
  const particlesRef = React.useRef([]);

  React.useEffect(function() {
    const group = groupRef.current;
    const path = pathRef.current;
    const particles = particlesRef.current.filter(Boolean);
    if (!group || !path || !particles.length) return;

    const config = {
      amplitude: 9.2,
      petalCount: 2,
      curveScale: 3.25,
      particleCount: particles.length,
      trailSpan: 0.42,
      durationMs: 4600,
      rotationDurationMs: 28000,
      pulseDurationMs: 4200,
      strokeWidth: 5.5,
      rotate: true,
      point: function(progress, detailScale, cfg) {
        const t = progress * Math.PI * 2;
        const petals = Math.round(cfg.petalCount);
        const radius = cfg.amplitude * detailScale * Math.cos(petals * t);
        return {
          x: 50 + radius * Math.cos(t) * cfg.curveScale,
          y: 50 + radius * Math.sin(t) * cfg.curveScale,
        };
      },
    };
    const normalizeProgress = function(progress) {
      return ((progress % 1) + 1) % 1;
    };
    const buildPath = function(detailScale, steps) {
      return Array.from({ length: steps + 1 }, function(_, index) {
        const point = config.point(index / steps, detailScale, config);
        return (index === 0 ? 'M' : 'L') + ' ' + point.x.toFixed(2) + ' ' + point.y.toFixed(2);
      }).join(' ');
    };
    const getDetailScale = function(time) {
      const pulseProgress = (time % config.pulseDurationMs) / config.pulseDurationMs;
      const pulseAngle = pulseProgress * Math.PI * 2;
      return 0.52 + ((Math.sin(pulseAngle + 0.55) + 1) / 2) * 0.48;
    };
    const getParticle = function(index, progress, detailScale) {
      const tailOffset = index / (config.particleCount - 1);
      const point = config.point(
        normalizeProgress(progress - tailOffset * config.trailSpan),
        detailScale,
        config
      );
      const fade = Math.pow(1 - tailOffset, 0.56);
      return {
        x: point.x,
        y: point.y,
        radius: 0.9 + fade * 2.7,
        opacity: 0.04 + fade * 0.96,
      };
    };

    const startedAt = performance.now();
    let raf = 0;
    const render = function(now) {
      const time = now - startedAt;
      const progress = (time % config.durationMs) / config.durationMs;
      const detailScale = getDetailScale(time);
      const rotation = -((time % config.rotationDurationMs) / config.rotationDurationMs) * 360;

      group.setAttribute('transform', 'rotate(' + rotation.toFixed(2) + ' 50 50)');
      path.setAttribute('d', buildPath(detailScale, 220));
      particles.forEach(function(node, index) {
        const particle = getParticle(index, progress, detailScale);
        node.setAttribute('cx', particle.x.toFixed(2));
        node.setAttribute('cy', particle.y.toFixed(2));
        node.setAttribute('r', (particle.radius * 0.78).toFixed(2));
        node.setAttribute('opacity', particle.opacity.toFixed(3));
      });
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return function() { cancelAnimationFrame(raf); };
  }, []);

  return (
    <span className="inspiration-curve-icon" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 100 100" fill="none" style={{ display: 'block' }}>
        <defs>
          <linearGradient id="inspirationIconGradient" x1="16" y1="18" x2="84" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06b6d4"/>
            <stop offset="50%" stopColor="#3b82f6"/>
            <stop offset="100%" stopColor="#8b5cf6"/>
          </linearGradient>
        </defs>
        <g ref={groupRef} className="inspiration-curve-icon__dots">
          <path ref={pathRef} stroke="url(#inspirationIconGradient)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.14"/>
          {Array.from({ length: 64 }).map(function(_, i) {
            return <circle key={i} ref={function(node) { particlesRef.current[i] = node; }} fill="url(#inspirationIconGradient)"/>;
          })}
        </g>
      </svg>
    </span>
  );
};

const UserMenu = ({ user, onSwitchUser, onNavigate, onUserChange }) => {
  const [open, setOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [quota, setQuota] = React.useState(null);
  const [quotaLoading, setQuotaLoading] = React.useState(false);
  const wrapRef = React.useRef(null);
  React.useEffect(() => {
    setQuota(null);
  }, [user && user.id]);
  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    if (window.API && typeof window.API.getMyQuota === 'function') {
      setQuotaLoading(true);
      window.API.getMyQuota()
        .then((data) => { if (alive) setQuota(data); })
        .catch(() => {})
        .finally(() => { if (alive) setQuotaLoading(false); });
    }
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { alive = false; document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);
  const name = user.nickname || user.username || '';
  const itemStyle = {
    width: '100%', height: 32, padding: '0 10px', borderRadius: 7, display: 'flex', alignItems: 'center', gap: 8,
    fontSize: 12, color: 'var(--ink-2)', textAlign: 'left',
  };
  const hover = (e, on) => { e.currentTarget.style.background = on ? 'var(--panel-2)' : 'transparent'; };
  const logout = async () => {
    setOpen(false);
    const ok = await window.dfConfirm({ title: '退出登录？', message: '退出后需要重新输入用户名和密码。', confirmText: '退出登录' });
    if (ok) onSwitchUser();
  };
  return (
    <div ref={wrapRef} style={{ position: 'relative', marginLeft: 6 }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="账号"
        style={{
          height: 30, padding: '0 8px 0 3px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 7,
          background: open ? 'var(--panel-2)' : 'transparent', border: '1px solid ' + (open ? 'var(--line)' : 'var(--line-2)'),
        }}
      >
        <UserAvatar user={user} size={22} radius={6}/>
        <span style={{ fontSize: 12, color: 'var(--ink)', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        <I.chevronDown size={11} style={{ color: 'var(--ink-3)' }}/>
      </button>
      {open && (
        <div role="menu" style={{
          position: 'absolute', top: 'calc(100% + 6px)', right: 0, minWidth: 224, padding: 6, zIndex: 60,
          borderRadius: 10, background: 'var(--panel)', border: '1px solid var(--line)', boxShadow: '0 10px 24px rgba(0,0,0,0.12)',
        }}>
          <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--line-2)', marginBottom: 4 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{name}</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>{user.role === 'admin' ? '管理员' : '成员'}{user.nickname ? ' · ' + user.username : ''}</div>
          </div>
          <div style={{ padding: '7px 10px 8px', borderBottom: '1px solid var(--line-2)', marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>今日可用额度</span>
              <span style={{
                fontSize: 12,
                fontWeight: 600,
                color: quota && quota.exceeded ? '#dc2626' : 'var(--ink)',
                whiteSpace: 'nowrap',
              }}>
                {!quota && quotaLoading
                  ? '加载中…'
                  : !quota
                  ? '-'
                  : quota.limit_cny != null
                  ? (quota.exceeded ? '¥0.00（已用完）' : '¥' + Number(quota.remaining_cny || 0).toFixed(2))
                  : '不限'}
              </span>
            </div>
            {quota && quota.limit_cny != null && (
              <div style={{ marginTop: 6, height: 4, borderRadius: 99, background: 'var(--line-2)', overflow: 'hidden' }}>
                <div style={{
                  width: Math.min(100, Number(quota.usage_pct || 0)) + '%',
                  height: '100%',
                  borderRadius: 99,
                  background: quota.exceeded ? '#dc2626' : (Number(quota.usage_pct || 0) >= 80 ? '#d97706' : '#0f766e'),
                }}/>
              </div>
            )}
            {quota && (
              <div style={{ fontSize: 10.5, color: 'var(--ink-3)', marginTop: 5 }}>
                {quota.limit_cny != null
                  ? '已用 ¥' + Number(quota.used_cny || 0).toFixed(2) + ' / 每日上限 ¥' + Number(quota.limit_cny).toFixed(2)
                  : '今日已用 ¥' + Number(quota.used_cny || 0).toFixed(2)}
              </div>
            )}
          </div>
          {onUserChange && (
            <button type="button" role="menuitem" style={itemStyle} onMouseEnter={e => hover(e, true)} onMouseLeave={e => hover(e, false)}
              onClick={() => { setOpen(false); setSettingsOpen(true); }}>
              <I.settings size={13}/>
              个人设置
            </button>
          )}
          {user.role === 'admin' && onNavigate && (
            <button type="button" role="menuitem" style={itemStyle} onMouseEnter={e => hover(e, true)} onMouseLeave={e => hover(e, false)}
              onClick={() => { setOpen(false); onNavigate('#/admin'); }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
              管理后台
            </button>
          )}
          <button type="button" role="menuitem" style={itemStyle} onMouseEnter={e => hover(e, true)} onMouseLeave={e => hover(e, false)} onClick={logout}>
            <I.user size={13}/>
            退出登录 / 切换账号
          </button>
        </div>
      )}
      {settingsOpen && (
        <PersonalSettingsModal user={user} onUserChange={onUserChange} onClose={() => setSettingsOpen(false)}/>
      )}
    </div>
  );
};

const TopBar = ({ user, onSwitchUser, onUserChange, currentView, onNavigate, onOpenInspiration, inspirationOpen }) => {
  const isAgentPage = typeof window !== 'undefined' && /\/ui\/agent\.html(?:$|\?)/.test(window.location.href);

  React.useEffect(function() {
    if (document.getElementById('inspiration-flow-style')) return;
    const style = document.createElement('style');
    style.id = 'inspiration-flow-style';
    style.textContent = `
.inspiration-flow {
  position: relative;
  border-radius: 8px;
}
.inspiration-flow__inner {
  display: inline-flex;
  align-items: center;
  gap: 2;
  height: 100%;
  width: 100%;
  padding: 0 10px 0 2px;
  border-radius: 7px;
  background: var(--panel);
  cursor: pointer;
  flex-shrink: 0;
  border: none;
  outline: none;
  position: relative;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  transition: none;
}
.inspiration-flow__inner:hover,
.inspiration-flow__inner:focus,
.inspiration-flow__inner:active,
.inspiration-flow__inner:focus-visible,
.inspiration-flow__inner:focus-within {
  background: var(--panel);
  outline: none;
}
.inspiration-flow__text {
  font-size: 13px;
  font-weight: 600;
  background: linear-gradient(90deg, #06b6d4 0%, #3b82f6 50%, #8b5cf6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.inspiration-curve-icon {
  width: 30px;
  height: 30px;
  display: inline-grid;
  place-items: center;
}
`;
    document.head.appendChild(style);
  }, []);
const fmtBalance = (n) => {
  if (typeof n !== 'number') return '';
  return Math.min(n, 99.99).toFixed(2);
};
const renderAiProviderDetail = function(data) {
  const info = data && data.ai_provider;
  if (!info) return null;
  const apimart = info.apimart || info;
  const adobe = info.adobe2api || {};
  const sub2api = info.sub2api || {};
  const hasBalance = typeof apimart.remain_balance !== 'undefined';
  const line = function(name, node) {
    if (!node || (node.configured === false && !node.connected && !node.message)) return null;
    let state = '未配置';
    if (node.configured === false) state = '未配置';
    else if (node.throttled) state = '受限';
    else if (node.connected) state = '正常';
    else state = '异常';
    return name + ' ' + state;
  };
  const parts = [
    line('APIMart', apimart),
    line('订阅', sub2api),
    line('Adobe', adobe),
  ].filter(Boolean);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>
        {parts.length ? parts.join(' · ') : '智能路由'}
        {hasBalance ? ` · 余额 $${fmtBalance(apimart.remain_balance)}` : ''}
      </div>
      {(apimart.message || adobe.message || sub2api.message) && (
        <div style={{ fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.45 }}>
          {window.DesignflowFeedback.message(apimart.message || adobe.message || sub2api.message, '图片服务暂时不可用，请稍后再试。')}
        </div>
      )}
    </div>
  );
};
window.renderAiProviderDetail = renderAiProviderDetail;


  return (
    <div style={{
      height: 48, flexShrink: 0,
      display: 'flex', alignItems: 'center',
      padding: '0 14px', gap: 16,
      background: 'var(--panel)',
      borderBottom: '1px solid var(--line)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180 }}>
        <div style={{
          width: 22, height: 22, borderRadius: 6,
          background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.28 0.04 275) 100%)',
          display: 'grid', placeItems: 'center',
          color: 'white',
        }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M4 20 V6 M4 6 C10 6, 10 14, 16 14 C22 14, 22 6, 20 6"/>
          </svg>
        </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>XLJ Studio</span>
            <span style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: '0.02em', marginTop: 1 }}>|  鑫乐纪AI视觉创作平台</span>
          </div>
      </div>

      <div style={{ flex: 1 }}/>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {isAgentPage && (
          <a
            href="/ui/"
            style={{
              height: 28,
              padding: '0 10px',
              borderRadius: 7,
              background: 'var(--panel-2)',
              border: '1px solid var(--line-2)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--ink-2)',
              textDecoration: 'none',
              fontSize: 12,
              flexShrink: 0,
            }}
          >
            <I.sparkles size={12}/>
            <span>主工作台</span>
          </a>
        )}
        {user && (
          <div className="inspiration-flow" style={{ height: 30, flexShrink: 0 }}>
            <button
              onClick={onOpenInspiration}
              title="灵感"
              className="inspiration-flow__inner"
            >
              <InspirationCurveIcon/>
              <span className="inspiration-flow__text">灵感</span>
            </button>
          </div>
        )}
        {user && <UserMenu user={user} onSwitchUser={onSwitchUser} onNavigate={onNavigate} onUserChange={onUserChange}/>}
      </div>
    </div>
  );
};

window.TopBar = TopBar;
window.StatusIcon = StatusIcon;
