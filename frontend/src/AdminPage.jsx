// Admin operations console. This page is only rendered for admin users.

const ADMIN_ACTIONS = {
  login: ['登录', '#16a36a'],
  compose: ['模板合成', '#4f5ee8'],
  special_compose: ['特殊品合成', '#4f5ee8'],
  ai_image: ['AI 生图', '#db7b20'],
  ps_expand: ['Loom AI 扩图', '#0d9488'],
  agent_chat: ['Agent 对话', '#2878d0'],
  inspiration_publish: ['发布灵感', '#0f8b78'],
  inspiration_unpublish: ['下架灵感', '#d64545'],
  inspiration_describe: ['灵感反推', '#0891b2'],
  ai_image_layer_extract: ['智能分层', '#7c4fd4'],
  ai_image_vectorize: ['图片矢量化', '#2563bd'],
  ai_image_upscale: ['高清放大', '#c45b21'],
  grid_promotional: ['智能铺货', '#4f46c8'],
  admin_alert_acknowledge: ['确认异常', '#bd741d'],
  user_quota_update: ['调整每日限额', '#0f766e'],
  user_ps_clients_update: ['绑定 PS 设备', '#0d9488'],
  skill_upload: ['上传技能', '#0f8b78'],
  skill_delete: ['删除技能', '#d64545'],
};

// Agent 模式：使用层（会话、轮次）+ 产出层（它发起的生图、特殊品任务，已计入任务总量）
function AdminAgentUsage({ usage }) {
  if (!usage) return null;
  var items = [
    ['使用人数', usage.users], ['会话', usage.sessions], ['对话轮次', usage.turns],
    ['失败 / 停止轮次', (usage.failed_turns || 0) + ' / ' + (usage.cancelled_turns || 0)],
    ['生图任务', usage.images], ['出图成功', usage.images_done], ['特殊品任务', usage.special],
    ['每轮平均出图', usage.images_per_turn == null ? '-' : usage.images_per_turn],
  ];
  return (
    <section className="df-admin-card df-admin-section">
      <div className="df-admin-cardhead">
        <span className="df-admin-cardtitle">Agent 模式</span>
        <span className="df-admin-cardmeta">用户每发一条需求算一轮；生图、特殊品任务已计入上方任务总量</span>
      </div>
      <div className="df-admin-agentstats">
        {items.map(function(item) {
          return <div className="df-admin-detailcard" key={item[0]}><span>{item[0]}</span><strong>{item[1] == null ? 0 : item[1]}</strong></div>;
        })}
      </div>
    </section>
  );
}

const ADMIN_TASK_TYPES = {
  ai_image: 'AI 生图',
  agent_image: '旧版 Agent 生图',
  compose: '模板合成',
  special: '特殊品',
  ps_expand: 'Loom AI 扩图',
};

const ADMIN_PROVIDERS = {
  auto: '智能路由',
  apimart: '默认线路 (APIMart)',
  'apimart-nb3-ext': 'APIMart (NB3 Ext)',
  sub2api: '订阅线路 (Sub2API)',
  adobe2api: 'Adobe 线路 (Firefly)',
  bfl: 'BFL 线路',
  blf: 'BFL 线路',
  tuzi: '兔子线路',
  wokey: 'Wokey 线路',
  penpot: 'Penpot',
  local: '本地处理',
  ps_expand: 'Photoshop 原生扩图',
};

const ADMIN_STATUS = {
  pending: ['等待中', 'neutral'],
  queued: ['排队中', 'neutral'],
  processing: ['处理中', 'active'],
  running: ['运行中', 'active'],
  done: ['已完成', 'success'],
  failed: ['失败', 'danger'],
  cancelled: ['已取消', 'neutral'],
  active: ['进行中', 'active'],
};

const ADMIN_CSS = `
  .df-admin, .df-admin * { box-sizing: border-box; }
  .df-admin {
    --admin-bg: #f5f5f2;
    --admin-surface: #ffffff;
    --admin-ink: #171916;
    --admin-muted: #73786f;
    --admin-faint: #a7aba4;
    --admin-line: #e3e5df;
    --admin-line-strong: #d4d7cf;
    --admin-green: #1ca66a;
    --admin-green-soft: #eaf7f0;
    --admin-red: #d44747;
    --admin-red-soft: #fff0ef;
    --admin-amber: #bd741d;
    --admin-amber-soft: #fff6e8;
    height: 100vh;
    display: grid;
    grid-template-columns: 218px minmax(0, 1fr);
    overflow: hidden;
    color: var(--admin-ink);
    background: var(--admin-bg);
    font-family: Inter, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .df-admin button, .df-admin input, .df-admin select { font: inherit; }
  .df-admin-sidebar {
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 18px 12px 14px;
    background: #1a1c19;
    color: #f8f8f5;
  }
  .df-admin-brand { padding: 4px 10px 22px; }
  .df-admin-brandmark { width: 30px; height: 30px; margin-bottom: 12px; }
  .df-admin-brandname { font-size: 15px; font-weight: 700; letter-spacing: -.025em; }
  .df-admin-brandmeta { margin-top: 3px; font-size: 11px; color: #8e938a; letter-spacing: .14em; text-transform: uppercase; }
  .df-admin-navlabel { padding: 0 10px 7px; color: #777c73; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; }
  .df-admin-nav { display: flex; flex-direction: column; gap: 3px; }
  .df-admin-navbutton {
    width: 100%; height: 38px; display: flex; align-items: center; gap: 10px;
    padding: 0 10px; border: 0; border-radius: 7px; color: #aeb3aa;
    background: transparent; cursor: pointer; text-align: left; font-size: 12px;
    transition: color 120ms, background 120ms;
  }
  .df-admin-navbutton:hover { color: #fff; background: #242723; }
  .df-admin-navbutton.is-active { color: #fff; background: #2b2e2a; }
  .df-admin-navbutton.is-active::after {
    content: ""; width: 5px; height: 5px; margin-left: auto; border-radius: 50%; background: #d7ff60;
  }
  .df-admin-navbutton svg { flex: 0 0 auto; }
  .df-admin-sidebarfoot { margin-top: auto; padding: 12px 8px 0; border-top: 1px solid #2d302c; }
  .df-admin-userline { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; }
  .df-admin-avatar {
    width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
    color: #151714; background: #d7ff60; font-size: 11px; font-weight: 700;
  }
  .df-admin-username { min-width: 0; font-size: 12px; color: #f5f5f2; overflow: hidden; text-overflow: ellipsis; }
  .df-admin-role { margin-top: 1px; color: #7f847b; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; }
  .df-admin-back {
    width: 100%; height: 32px; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    border: 1px solid #343733; border-radius: 7px;
    color: #aeb3aa; background: transparent; cursor: pointer; font-size: 11px;
  }
  .df-admin-back:hover { color: #fff; border-color: #555a52; }
  .df-admin-main { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  .df-admin-header {
    height: 66px; flex: 0 0 auto; display: flex; align-items: center; gap: 16px;
    padding: 0 26px; background: rgba(255,255,255,.88); border-bottom: 1px solid var(--admin-line);
    backdrop-filter: blur(12px);
  }
  .df-admin-title { font-size: 18px; font-weight: 680; letter-spacing: -.03em; }
  .df-admin-subtitle { margin-top: 2px; color: var(--admin-muted); font-size: 11px; }
  .df-admin-headtools { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .df-admin-control {
    height: 32px; padding: 0 10px; border: 1px solid var(--admin-line);
    border-radius: 7px; background: #fff; color: var(--admin-ink); outline: none; font-size: 11px;
  }
  .df-admin-control::placeholder { color: var(--admin-faint); }
  .df-admin-control:focus-visible, input.df-admin-control:focus, select.df-admin-control:focus {
    border-color: #b9bdb3; box-shadow: 0 0 0 3px rgba(23,25,22,.06);
  }
  button.df-admin-control, a.df-admin-control {
    display: inline-flex; align-items: center; gap: 6px; cursor: pointer; text-decoration: none; white-space: nowrap;
  }
  button.df-admin-control:hover, a.df-admin-control:hover { border-color: var(--admin-line-strong); background: #fafaf8; }
  .df-admin-control:disabled { opacity: .45; cursor: not-allowed; }
  button.df-admin-control:disabled:hover { border-color: var(--admin-line); background: #fff; }
  /* 下拉框用自绘箭头：原生箭头紧贴右边框，且各浏览器位置不一 */
  select.df-admin-control {
    appearance: none; -webkit-appearance: none; cursor: pointer;
    padding-right: 30px; text-overflow: ellipsis;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2373786f' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 11px center; background-size: 10px 6px;
  }
  select.df-admin-control:hover { border-color: var(--admin-line-strong); }
  .df-admin input[type="checkbox"] { width: 14px; height: 14px; margin: 0; accent-color: #1c1e1b; cursor: pointer; }
  .df-admin-updated { color: var(--admin-faint); font-size: 11px; }
  .df-admin-scroll { flex: 1; min-height: 0; overflow: auto; padding: 22px 26px 42px; }
  .df-admin-content { width: min(1460px, 100%); margin: 0 auto; }
  .df-admin-alert {
    display: flex; align-items: center; gap: 10px; min-height: 42px; margin-bottom: 14px;
    padding: 8px 12px; border-radius: 8px; color: #814515;
    background: var(--admin-amber-soft); border: 1px solid #f0d7b4; font-size: 12px;
  }
  .df-admin-alertdot { width: 7px; height: 7px; flex: 0 0 auto; border-radius: 50%; background: #dc8529; }
  .df-admin-alertclose {
    width: 26px; height: 26px; flex: 0 0 auto; display: grid; place-items: center;
    padding: 0; border: 0; border-radius: 6px; color: #9a6b3d; background: transparent; cursor: pointer;
  }
  .df-admin-alertclose:hover { color: #69431f; background: rgba(189,116,29,.09); }
  .df-admin-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .df-admin-metric {
    min-height: 126px; padding: 17px 18px; border: 1px solid var(--admin-line);
    border-radius: 10px; background: var(--admin-surface);
  }
  .df-admin-metrichead { display: flex; align-items: center; justify-content: space-between; color: var(--admin-muted); font-size: 11px; }
  .df-admin-metricdot { width: 7px; height: 7px; border-radius: 50%; background: var(--metric-color, #9b9f98); }
  .df-admin-metricvalue { margin-top: 18px; font-size: 24px; font-weight: 680; line-height: 1; letter-spacing: -.055em; font-variant-numeric: tabular-nums; }
  .df-admin-metricfoot { margin-top: 10px; color: var(--admin-faint); font-size: 11px; }
  .df-admin-metricfoot strong { color: var(--admin-muted); font-weight: 550; }
  .df-admin-health {
    margin-top: 10px; padding: 16px 18px 17px; border: 1px solid var(--admin-line);
    border-radius: 10px; background: var(--admin-surface);
  }
  .df-admin-healthtop { display: flex; align-items: center; gap: 10px; }
  .df-admin-healthmark {
    width: 8px; height: 8px; flex: 0 0 auto;
    border-radius: 50%; background: var(--admin-green);
    box-shadow: 0 0 0 3px var(--admin-green-soft);
  }
  .df-admin-healthmark.is-warning { background: var(--admin-amber); box-shadow: 0 0 0 3px var(--admin-amber-soft); }
  .df-admin-healthmark.is-degraded { background: var(--admin-red); box-shadow: 0 0 0 3px var(--admin-red-soft); }
  .df-admin-healthmark.is-unknown { background: #b9bdb6; box-shadow: 0 0 0 3px #f0f1ed; }
  .df-admin-healthname { font-size: 12px; font-weight: 650; }
  .df-admin-healthmeta { color: var(--admin-faint); font-size: 11px; }
  .df-admin-healthrate { margin-left: auto; color: var(--admin-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .df-admin-healthrail {
    display: grid; grid-template-columns: repeat(72, minmax(2px, 1fr)); gap: 3px;
    height: 27px; margin-top: 14px;
  }
  .df-admin-healthbar { min-width: 2px; border-radius: 2px; background: #dfe2dc; }
  .df-admin-healthbar.is-healthy { background: #55bc91; }
  .df-admin-healthbar.is-warning { background: #e7ad42; }
  .df-admin-healthbar.is-degraded { background: #df6b59; }
  .df-admin-healthfoot { display: flex; align-items: center; gap: 12px; margin-top: 9px; color: var(--admin-faint); font-size: 11px; }
  .df-admin-healthfoot span { display: inline-flex; align-items: center; gap: 4px; }
  .df-admin-healthfoot i { width: 5px; height: 5px; border-radius: 50%; background: #dfe2dc; }
  .df-admin-healthfoot .is-healthy i { background: #55bc91; }
  .df-admin-healthfoot .is-warning i { background: #e7ad42; }
  .df-admin-healthfoot .is-degraded i { background: #df6b59; }
  .df-admin-grid { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(270px, .8fr); gap: 10px; margin-top: 10px; }
  .df-admin-card {
    min-width: 0; border: 1px solid var(--admin-line); border-radius: 10px;
    background: var(--admin-surface); overflow: hidden;
  }
  .df-admin-cardhead { min-height: 48px; display: flex; align-items: center; gap: 10px; padding: 0 16px; border-bottom: 1px solid var(--admin-line); }
  .df-admin-cardtitle { font-size: 12px; font-weight: 630; }
  .df-admin-cardmeta { color: var(--admin-faint); font-size: 11px; }
  .df-admin-cardaction { margin-left: auto; color: var(--admin-muted); border: 0; background: none; cursor: pointer; font-size: 11px; }
  .df-admin-cardaction:hover { color: var(--admin-ink); }
  .df-admin-chart { height: 218px; display: flex; align-items: stretch; gap: 8px; padding: 22px 18px 12px; }
  .df-admin-baritem { min-width: 0; flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: stretch; gap: 6px; }
  .df-admin-bartrack { height: 158px; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; border-radius: 4px 4px 2px 2px; background: #f0f1ed; }
  .df-admin-bar { background: #2563eb; transition: height 180ms; }
  .df-admin-bar.is-ai { background: #2563eb; }
  .df-admin-bar.is-agent { background: #5f6fe8; }
  .df-admin-bar.is-compose { background: #55bc91; }
  .df-admin-bar.is-special { background: #e7ad42; }
  .df-admin-bar.is-expand { background: #0d9488; }
  .df-admin-barlabel { color: var(--admin-faint); text-align: center; font-size: 11px; white-space: nowrap; }
  .df-admin-legend { display: inline-flex; align-items: center; gap: 9px; flex-wrap: wrap; }
  .df-admin-legend span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
  .df-admin-legend i { width: 5px; height: 5px; border-radius: 50%; background: #2563eb; }
  .df-admin-legend .is-ai i { background: #2563eb; }
  .df-admin-legend .is-agent i { background: #5f6fe8; }
  .df-admin-legend .is-compose i { background: #55bc91; }
  .df-admin-legend .is-special i { background: #e7ad42; }
  .df-admin-legend .is-expand i { background: #0d9488; }
  .df-admin-breakdown { padding: 7px 16px 13px; }
  .df-admin-breakrow { padding: 11px 0; border-bottom: 1px solid #eff0ec; }
  .df-admin-breakrow:last-child { border-bottom: 0; }
  .df-admin-breaktop { display: flex; align-items: center; justify-content: space-between; font-size: 11px; }
  .df-admin-breakvalue { font-weight: 650; font-variant-numeric: tabular-nums; }
  .df-admin-progress { height: 3px; margin-top: 8px; border-radius: 9px; overflow: hidden; background: #eeefeb; }
  .df-admin-progress > span { display: block; height: 100%; background: #292c28; }
  .df-admin-section { margin-top: 10px; }
  .df-admin-agentstats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; padding: 4px 16px 16px; }
  .df-admin-agentstats strong { display: block; margin-top: 4px; font-size: 18px; font-variant-numeric: tabular-nums; }
  .df-admin-agentstats span { font-size: 11px; color: var(--admin-faint); }
  .df-admin-sourcetag { margin-left: 5px; padding: 1px 5px; border-radius: 4px; background: #eef0fd; color: #4b58c9; font-size: 10px; }
  .df-admin-split { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
  .df-admin-overviewtriple { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-top: 10px; }
  .df-admin-ranking { padding: 7px 16px 12px; }
  .df-admin-ranking.df-admin-scroll-y { max-height: 244px; overflow-y: auto; overflow-x: hidden; }
  .df-admin-scroll-y::-webkit-scrollbar { width: 4px; }
  .df-admin-scroll-y::-webkit-scrollbar-track { background: transparent; }
  .df-admin-scroll-y::-webkit-scrollbar-thumb { background: #dcdfd8; border-radius: 99px; }
  .df-admin-scroll-y::-webkit-scrollbar-thumb:hover { background: #b8bcb2; }
  .df-admin-rankrow { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; align-items: center; gap: 9px; min-height: 45px; border-bottom: 1px solid #eff0ec; }
  .df-admin-rankrow:last-child { border-bottom: 0; }
  .df-admin-rankno { color: var(--admin-faint); font: 11px "JetBrains Mono", monospace; }
  .df-admin-rankname { overflow: hidden; font-size: 11px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .df-admin-rankmeta { margin-top: 2px; color: var(--admin-faint); font-size: 11px; }
  .df-admin-rankvalue { font-size: 15px; font-weight: 680; font-variant-numeric: tabular-nums; }
  .df-admin-rankunit { margin-left: 3px; color: var(--admin-faint); font-size: 11px; font-weight: 400; }
  .df-admin-tablewrap { overflow: auto; }
  .df-admin-table { width: 100%; border-collapse: collapse; font-size: 11px; }
  .df-admin-table th {
    height: 38px; padding: 0 12px; color: var(--admin-muted); background: #fafaf8;
    border-bottom: 1px solid var(--admin-line); text-align: left; font-size: 11px; font-weight: 550; white-space: nowrap;
  }
  .df-admin-table td { height: 45px; padding: 7px 12px; border-bottom: 1px solid #eff0ec; vertical-align: middle; }
  .df-admin-table tbody tr:last-child td { border-bottom: 0; }
  .df-admin-table tbody tr.is-clickable { cursor: pointer; }
  .df-admin-table tbody tr.is-clickable:hover { background: #fafaf8; }
  .df-admin-status {
    display: inline-flex; align-items: center; gap: 5px; height: 21px; padding: 0 7px;
    border-radius: 99px; color: #666c63; background: #f1f2ef; white-space: nowrap; font-size: 11px;
  }
  .df-admin-status::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: #9ba097; }
  .df-admin-status.is-success { color: #157a4e; background: var(--admin-green-soft); }
  .df-admin-status.is-success::before { background: var(--admin-green); }
  .df-admin-status.is-danger { color: #a73535; background: var(--admin-red-soft); }
  .df-admin-status.is-danger::before { background: var(--admin-red); }
  .df-admin-status.is-active { color: #976018; background: var(--admin-amber-soft); }
  .df-admin-status.is-active::before { background: var(--admin-amber); animation: adminPulse 1.4s infinite; }
  @keyframes adminPulse { 50% { opacity: .35; } }
  .df-admin-mono { font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace; font-size: 11px; }
  .df-admin-muted { color: var(--admin-muted); }
  .df-admin-faint { color: var(--admin-faint); }
  .df-admin-nowrap { white-space: nowrap; }
  .df-admin-actions { white-space: nowrap; }
  .df-admin-actions .df-admin-linkbutton + .df-admin-linkbutton { margin-left: 10px; }
  .df-admin-ellipsis { max-width: 330px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .df-admin-empty { min-height: 150px; display: grid; place-items: center; color: var(--admin-faint); font-size: 11px; }
  .df-admin-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
  .df-admin-search { position: relative; min-width: 220px; flex: 1; max-width: 400px; }
  .df-admin-search svg { position: absolute; left: 10px; top: 9px; color: var(--admin-faint); pointer-events: none; }
  .df-admin-search input { width: 100%; padding-left: 31px; }
  .df-admin-pageinfo { margin-left: auto; color: var(--admin-faint); font-size: 11px; }
  .df-admin-pagebutton { width: 32px; padding: 0; justify-content: center; }
  .df-admin-servicegrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .df-admin-service { min-height: 146px; padding: 16px; border: 1px solid var(--admin-line); border-radius: 10px; background: #fff; }
  .df-admin-servicetop { display: flex; align-items: flex-start; gap: 10px; }
  .df-admin-serviceicon { width: 31px; height: 31px; display: grid; place-items: center; border-radius: 8px; color: #555b53; background: #f1f2ee; }
  .df-admin-servicename { font-size: 12px; font-weight: 620; }
  .df-admin-servicedesc { margin-top: 3px; color: var(--admin-faint); font-size: 11px; }
  .df-admin-servicestate { margin-left: auto; width: 8px; height: 8px; border-radius: 50%; background: #a7aba4; }
  .df-admin-servicestate.is-up { background: var(--admin-green); box-shadow: 0 0 0 4px var(--admin-green-soft); }
  .df-admin-servicestate.is-down { background: var(--admin-red); box-shadow: 0 0 0 4px var(--admin-red-soft); }
  .df-admin-servicestate.is-warn { background: var(--admin-amber); box-shadow: 0 0 0 4px var(--admin-amber-soft); }
  .df-admin-servicebody { margin-top: 18px; color: var(--admin-muted); font-size: 11px; line-height: 1.65; word-break: break-all; }
  .df-admin-probelist { max-height: 410px; overflow: auto; padding: 0 16px; }
  .df-admin-probe {
    min-height: 54px; display: grid; grid-template-columns: 10px minmax(120px, 1fr) 110px 82px 38px;
    align-items: center; gap: 10px; border-bottom: 1px solid #eff0ec;
  }
  .df-admin-probe:last-child { border-bottom: 0; }
  .df-admin-probedot { width: 7px; height: 7px; border-radius: 50%; background: #a7aba4; }
  .df-admin-probedot.is-done { background: var(--admin-green); box-shadow: 0 0 0 3px var(--admin-green-soft); }
  .df-admin-probedot.is-failed { background: var(--admin-red); box-shadow: 0 0 0 3px var(--admin-red-soft); }
  .df-admin-probedot.is-running { background: var(--admin-amber); box-shadow: 0 0 0 3px var(--admin-amber-soft); }
  .df-admin-probetime { font-size: 11px; font-weight: 610; font-variant-numeric: tabular-nums; }
  .df-admin-probemeta { color: var(--admin-faint); font-size: 11px; font-variant-numeric: tabular-nums; }
  .df-admin-probethumb {
    width: 36px; height: 36px; display: block; overflow: hidden;
    border: 1px solid var(--admin-line); border-radius: 6px; background: #eff0ec;
  }
  .df-admin-probethumb img { width: 100%; height: 100%; display: block; object-fit: cover; }
  .df-admin-probenoimage { width: 36px; height: 36px; border-radius: 6px; background: #f1f2ee; }
  .df-admin-probeerror {
    margin-top: 3px; overflow: hidden; color: #a73535; font-size: 11px;
    text-overflow: ellipsis; white-space: nowrap;
  }
  .df-admin-form {
    display: grid; grid-template-columns: 1fr 1fr 1fr 100px 145px auto auto; gap: 8px; align-items: center;
    padding: 14px; border-bottom: 1px solid var(--admin-line); background: #fafaf8;
  }
  .df-admin-modalmask {
    position: fixed; inset: 0; z-index: 320; background: rgba(15, 23, 42, 0.34);
    backdrop-filter: blur(2px); display: grid; place-items: center; padding: 16px;
  }
  .df-admin-modal {
    width: 440px; max-width: 100%; background: #ffffff; border: 1px solid var(--admin-line);
    border-radius: 14px; box-shadow: 0 22px 54px rgba(15, 23, 42, 0.2); overflow: hidden;
  }
  .df-admin-modalhead {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 16px 20px 12px; border-bottom: 1px solid var(--admin-line);
  }
  .df-admin-modaltitle { font-size: 14px; font-weight: 600; color: var(--admin-ink); }
  .df-admin-modalclose {
    width: 28px; height: 28px; border-radius: 8px; border: 0; background: transparent;
    color: var(--admin-muted); font-size: 18px; line-height: 1; cursor: pointer; display: grid; place-items: center;
  }
  .df-admin-modalclose:hover { background: #f3f4f2; color: var(--admin-ink); }
  .df-admin-modalbody { padding: 16px 20px; display: flex; flex-direction: column; gap: 14px; }
  .df-admin-quotauser {
    padding: 12px 14px; border-radius: 10px; background: #f8f9f7; border: 1px solid var(--admin-line);
    display: flex; flex-direction: column; gap: 8px;
  }
  .df-admin-quotainputwrap {
    display: flex; align-items: center; border: 1px solid var(--admin-line); border-radius: 9px;
    background: #fff; padding: 0 12px; height: 40px; transition: border-color .15s, box-shadow .15s;
  }
  .df-admin-quotainputwrap:focus-within {
    border-color: #0f766e; box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.12);
  }
  .df-admin-quotaprefix { font-size: 14px; font-weight: 600; color: var(--admin-muted); margin-right: 6px; }
  .df-admin-quotainput {
    flex: 1; min-width: 0; border: 0; outline: none; background: transparent;
    font-size: 14px; font-weight: 600; color: var(--admin-ink); font-family: inherit;
  }
  .df-admin-quotasuffix { font-size: 12px; color: var(--admin-muted); margin-left: 6px; white-space: nowrap; }
  .df-admin-quotachips { display: flex; flex-wrap: wrap; gap: 6px; }
  .df-admin-quotachip {
    height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--admin-line);
    background: #fff; color: var(--admin-ink); font-size: 11px; font-weight: 500; cursor: pointer;
    transition: all .12s;
  }
  .df-admin-quotachip:hover { border-color: #9ca3af; background: #f8f9f7; }
  .df-admin-quotachip.is-active {
    border-color: #0f766e; background: #ecfdf5; color: #0f766e; font-weight: 600;
  }
  .df-admin-quotahint {
    font-size: 11px; color: var(--admin-muted); line-height: 1.55;
    padding: 9px 11px; border-radius: 8px; background: #fafaf8; border: 1px dashed var(--admin-line);
  }
  .df-admin-modalfoot {
    display: flex; align-items: center; justify-content: flex-end; gap: 8px;
    padding: 12px 20px 16px; border-top: 1px solid var(--admin-line); background: #fafaf8;
  }
  .df-admin-useridentity strong { display: block; font-size: 11px; }
  .df-admin-useridentity span { display: block; margin-top: 3px; color: var(--admin-faint); font: 11px "JetBrains Mono", monospace; }
  .df-admin-primary { justify-content: center; color: #fff; background: #1c1e1b; border-color: #1c1e1b; cursor: pointer; }
  /* 提高优先级：否则会被 button.df-admin-control:hover 的白底盖掉，变成白底白字 */
  button.df-admin-primary:hover { color: #fff; background: #2a2d29; border-color: #2a2d29; }
  button.df-admin-primary:disabled:hover { background: #1c1e1b; border-color: #1c1e1b; }
  .df-admin-linkbutton { padding: 2px 1px; border: 0; background: none; color: #4f5ee8; cursor: pointer; font-size: 11px; }
  .df-admin-linkbutton:hover { color: #3341c9; text-decoration: underline; text-underline-offset: 2px; }
  .df-admin-linkbutton:disabled { opacity: .4; cursor: not-allowed; text-decoration: none; }
  .df-admin-dangerbutton { color: var(--admin-red); }
  .df-admin-dangerbutton:hover { color: #b03030; }
  .df-admin-error { padding: 10px 12px; margin-bottom: 10px; border-radius: 7px; color: #a73535; background: var(--admin-red-soft); font-size: 11px; }
  .df-admin-drawerbackdrop { position: fixed; inset: 0; z-index: 90; background: rgba(18,20,17,.16); }
  .df-admin-drawer {
    position: fixed; z-index: 91; top: 0; right: 0; bottom: 0; width: min(620px, 94vw);
    padding: 22px; overflow: auto; background: #fff; box-shadow: -18px 0 50px rgba(20,22,19,.12);
  }
  .df-admin-drawerhead { display: flex; align-items: center; gap: 10px; padding-bottom: 17px; border-bottom: 1px solid var(--admin-line); }
  .df-admin-drawertitle { font-size: 15px; font-weight: 680; }
  .df-admin-drawerclose { margin-left: auto; width: 30px; padding: 0; justify-content: center; }
  .df-admin-detailgrid { display: grid; grid-template-columns: 110px 1fr; gap: 12px; padding: 17px 0; font-size: 11px; border-bottom: 1px solid var(--admin-line); }
  .df-admin-detailgrid dt { color: var(--admin-faint); }
  .df-admin-detailgrid dd { margin: 0; color: var(--admin-ink); word-break: break-word; }
  .df-admin-detailsection { padding: 17px 0; border-bottom: 1px solid var(--admin-line); }
  .df-admin-detailsection:last-child { border-bottom: 0; }
  .df-admin-detailtitle { margin-bottom: 10px; color: var(--admin-muted); font-size: 11px; font-weight: 650; letter-spacing: .12em; text-transform: uppercase; }
  .df-admin-detailcards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .df-admin-detailcard { min-width: 0; padding: 10px; border: 1px solid var(--admin-line); border-radius: 8px; background: #fafaf8; }
  .df-admin-detailcard span { display: block; color: var(--admin-faint); font-size: 11px; }
  .df-admin-detailcard strong { display: block; margin-top: 5px; overflow: hidden; color: var(--admin-ink); font-size: 11px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .df-admin-prompt { margin-top: 8px; padding: 11px 12px; border: 1px solid var(--admin-line); border-radius: 8px; background: #fafaf8; }
  .df-admin-prompt:first-of-type { margin-top: 0; }
  .df-admin-promptlabel { margin-bottom: 6px; color: var(--admin-faint); font-size: 11px; }
  .df-admin-prompttext { color: var(--admin-ink); font-size: 11px; line-height: 1.7; white-space: pre-wrap; word-break: break-word; }
  .df-admin-resultimage { display: block; width: 100%; max-height: 320px; object-fit: contain; border: 1px solid var(--admin-line); border-radius: 8px; background: #f5f5f2; }
  .df-admin-references { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 12px; }
  .df-admin-reference { min-width: 0; color: inherit; text-decoration: none; }
  .df-admin-referencepreview { display: flex; align-items: center; justify-content: center; height: 128px; background: #f5f5f2; border-radius: 6px; overflow: hidden; font-size: 12px; color: var(--admin-muted); }
  .df-admin-referencepreview img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .df-admin-referencename { margin-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .df-admin-detailactions { display: flex; gap: 7px; margin-top: 9px; }
  .df-admin-raw summary { margin-top: 12px; color: var(--admin-muted); cursor: pointer; font-size: 11px; }
  .df-admin-code { margin-top: 14px; padding: 12px; border-radius: 8px; color: #d8ddd4; background: #20231f; font: 11px/1.6 "JetBrains Mono", monospace; white-space: pre-wrap; word-break: break-all; }
  @media (max-width: 1050px) {
    .df-admin { grid-template-columns: 74px minmax(0, 1fr); }
    .df-admin-brandname, .df-admin-brandmeta, .df-admin-navlabel, .df-admin-navbutton span, .df-admin-userline > div:last-child, .df-admin-back span { display: none; }
    .df-admin-brand { padding-left: 10px; }
    .df-admin-navbutton { justify-content: center; }
    .df-admin-navbutton.is-active::after { display: none; }
    .df-admin-back { display: grid; place-items: center; }
    .df-admin-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .df-admin-agentstats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .df-admin-servicegrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .df-admin-form { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 760px) {
    .df-admin { grid-template-columns: 1fr; grid-template-rows: 52px minmax(0, 1fr); }
    .df-admin-sidebar {
      min-width: 0; flex-direction: row; align-items: center; gap: 6px;
      padding: 6px 8px; overflow: hidden; border-bottom: 1px solid #2d302c;
    }
    .df-admin-brand, .df-admin-navlabel, .df-admin-userline { display: none; }
    .df-admin-nav { min-width: 0; flex: 1; flex-direction: row; overflow-x: auto; scrollbar-width: none; }
    .df-admin-nav::-webkit-scrollbar { display: none; }
    .df-admin-navbutton { width: auto; min-width: max-content; height: 38px; padding: 0 10px; }
    .df-admin-navbutton span { display: inline; }
    .df-admin-sidebarfoot { margin: 0; padding: 0; border: 0; }
    .df-admin-back { width: auto; min-width: max-content; padding: 0 10px; }
    .df-admin-back span { display: inline; }
    .df-admin-header { height: auto; min-height: 66px; flex-wrap: wrap; padding: 10px 14px; }
    .df-admin-headtools { gap: 5px; }
    .df-admin-updated { display: none; }
    .df-admin-scroll { padding: 14px; }
    .df-admin-grid, .df-admin-split, .df-admin-overviewtriple { grid-template-columns: 1fr; }
    .df-admin-servicegrid { grid-template-columns: 1fr; }
    .df-admin-probe { grid-template-columns: 10px minmax(100px, 1fr) 74px 38px; }
    .df-admin-probecompleted { display: none; }
    .df-admin-form { grid-template-columns: 1fr; }
    .df-admin-toolbar { flex-wrap: wrap; }
    .df-admin-search { min-width: 100%; max-width: none; }
    .df-admin-detailcards { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 520px) {
    .df-admin-metrics { grid-template-columns: 1fr; }
    .df-admin-title { font-size: 15px; }
    .df-admin-subtitle { display: none; }
    .df-admin-headtools { margin-left: 0; }
    .df-admin-healthtop {
      display: grid; grid-template-columns: 24px minmax(0, 1fr) auto;
      column-gap: 9px; row-gap: 3px;
    }
    .df-admin-healthmark { grid-row: 1 / 3; }
    .df-admin-healthname, .df-admin-healthrate { white-space: nowrap; }
    .df-admin-healthrate { margin-left: 0; }
    .df-admin-healthmeta { grid-column: 2 / 4; }
    .df-admin-healthrail { gap: 2px; }
    .df-admin-healthfoot > span:last-child { display: none; }
  }
`;

function adminFormatTime(ts, includeSeconds) {
  if (!ts) return '-';
  var d = new Date(Number(ts) * 1000);
  var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
  var date = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  var time = pad(d.getHours()) + ':' + pad(d.getMinutes());
  if (includeSeconds) time += ':' + pad(d.getSeconds());
  return date + ' ' + time;
}

function adminFormatAge(seconds) {
  var value = Math.max(0, Number(seconds || 0));
  if (value < 60) return Math.round(value) + ' 秒';
  if (value < 3600) return Math.floor(value / 60) + ' 分钟';
  if (value < 86400) return (value / 3600).toFixed(value < 7200 ? 1 : 0) + ' 小时';
  return Math.floor(value / 86400) + ' 天';
}

function adminActionMeta(action) {
  return ADMIN_ACTIONS[action] || [action || '未知操作', '#777d74'];
}

function adminProviderLabel(provider) {
  return ADMIN_PROVIDERS[provider] || provider || '历史数据未记录';
}

function adminUserLabel(item) {
  return item && (item.display_name || item.username || item.user_id || item.id) || '未知用户';
}

function adminRangeLabel(hours) {
  if (Number(hours) === 0) return '所有时间';
  if (Number(hours) <= 24) return '今天';
  if (Number(hours) <= 168) return '近 7 天';
  return '近 30 天';
}

function adminJsonText(value) {
  if (value == null || value === '') return '-';
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value, null, 2); } catch (e) { return String(value); }
}

function adminPromptText(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'string') return value;
  return adminJsonText(value);
}

function adminHasContent(value) {
  if (value == null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

function adminCanPreviewImage(url) {
  if (!url) return false;
  var clean = String(url).split('?')[0].split('#')[0].toLowerCase();
  return /\.(png|jpe?g|webp|gif|svg|avif)$/.test(clean);
}

function AdminStatusBadge({ status }) {
  var meta = ADMIN_STATUS[status] || [status || '未知', 'neutral'];
  return <span className={'df-admin-status is-' + meta[1]}>{meta[0]}</span>;
}

function adminStatusText(status) {
  return (ADMIN_STATUS[status] || [status || '未知'])[0];
}

function AdminMetric({ label, value, foot, color }) {
  return (
    <div className="df-admin-metric" style={{ '--metric-color': color || '#92978e' }}>
      <div className="df-admin-metrichead"><span>{label}</span><span className="df-admin-metricdot" /></div>
      <div className="df-admin-metricvalue">{value}</div>
      <div className="df-admin-metricfoot">{foot}</div>
    </div>
  );
}

function AdminEmpty({ text }) {
  return <div className="df-admin-empty">{text || '暂无数据'}</div>;
}

function AdminTrendChart({ series, hours }) {
  var list = series || [];
  var max = Math.max.apply(null, [1].concat(list.map(function(item) { return item.total || 0; })));
  return (
    <div className="df-admin-chart">
      {list.map(function(item, index) {
        var imageHeight = Math.max(item.ai_image ? 3 : 0, Math.round((item.ai_image || 0) * 142 / max));
        var agentHeight = Math.max(item.agent_image ? 3 : 0, Math.round((item.agent_image || 0) * 142 / max));
        var composeHeight = Math.max(item.compose ? 3 : 0, Math.round((item.compose || 0) * 142 / max));
        var specialHeight = Math.max(item.special ? 3 : 0, Math.round((item.special || 0) * 142 / max));
        var expandHeight = Math.max(item.ps_expand ? 3 : 0, Math.round((item.ps_expand || 0) * 142 / max));
        var d = new Date(item.timestamp * 1000);
        var label = hours !== 0 && hours <= 48
          ? String(d.getHours()).padStart(2, '0') + ':00'
          : (d.getMonth() + 1) + '/' + d.getDate();
        return (
          <div className="df-admin-baritem" key={index} title={'共 ' + item.total + ' · AI 生图 ' + item.ai_image + ' · 旧版 Agent ' + item.agent_image + ' · 模板合成 ' + item.compose + ' · 特殊品 ' + item.special + ' · Loom AI 扩图 ' + (item.ps_expand || 0)}>
            <div className="df-admin-bartrack">
              <span className="df-admin-bar is-expand" style={{ height: expandHeight }} />
              <span className="df-admin-bar is-special" style={{ height: specialHeight }} />
              <span className="df-admin-bar is-compose" style={{ height: composeHeight }} />
              <span className="df-admin-bar is-agent" style={{ height: agentHeight }} />
              <span className="df-admin-bar is-ai" style={{ height: imageHeight }} />
            </div>
            <div className="df-admin-barlabel">{label}</div>
          </div>
        );
      })}
    </div>
  );
}

function AdminHealthTimeline({ timeline, summary, breakdown, hours }) {
  var list = timeline || [];
  var rate = summary && summary.success_rate;
  var activeTypes = (breakdown || []).filter(function(item) { return item.total > 0; }).length;
  var overallState = 'unknown';
  if (summary && summary.total) {
    if (summary.failed > 0 && Number(rate || 0) < 90) overallState = 'degraded';
    else if (summary.failed > 0 || summary.active > 0) overallState = 'warning';
    else overallState = 'healthy';
  }
  var allTime = Number(hours) === 0;
  var start = list.length
    ? new Date(Number(list[0].timestamp) * 1000)
    : new Date(Date.now() - Number(hours || 24) * 3600 * 1000);
  var end = new Date();
  var dateLabel = (allTime ? '全部历史 · ' : '')
    + (start.getMonth() + 1) + '月' + start.getDate() + '日 - '
    + (end.getMonth() + 1) + '月' + end.getDate() + '日';
  return (
    <section className="df-admin-health">
      <div className="df-admin-healthtop">
        <span className={'df-admin-healthmark is-' + overallState} aria-label={'健康状态：' + overallState} />
        <span className="df-admin-healthname">任务健康轨迹</span>
        <span className="df-admin-healthmeta">{activeTypes} 类业务 · {dateLabel}</span>
        <span className="df-admin-healthrate">{rate == null ? '暂无已结束任务' : rate + '% 健康率'}</span>
      </div>
      <div className="df-admin-healthrail">
        {list.map(function(item, index) {
          var d = new Date(item.timestamp * 1000);
          var title = (d.getMonth() + 1) + '-' + d.getDate() + ' '
            + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
            + ' · 共 ' + item.total + ' · 成功 ' + item.done + ' · 失败 ' + item.failed + ' · 处理中 ' + item.active;
          return <span className={'df-admin-healthbar is-' + item.state} key={index} title={title} />;
        })}
      </div>
      <div className="df-admin-healthfoot">
        <span className="is-healthy"><i />正常</span>
        <span className="is-warning"><i />波动</span>
        <span className="is-degraded"><i />异常</span>
        <span><i />无任务</span>
        <span style={{ marginLeft: 'auto' }}>基于持久化任务结果，不代表服务商 SLA</span>
      </div>
    </section>
  );
}

function AdminUserRanking({ items, hours }) {
  var ranking = items || [];
  return (
    <section className="df-admin-card">
      <div className="df-admin-cardhead">
        <span className="df-admin-cardtitle">用户生图排行</span>
        <span className="df-admin-cardmeta">{adminRangeLabel(hours)}{ranking.length ? (' · 共 ' + ranking.length + ' 人') : ''}</span>
      </div>
      {ranking.length ? (
        <div className="df-admin-ranking df-admin-scroll-y">
          {ranking.map(function(item, index) {
            var imgCount = Number(item.image_count || 0);
            var expandCount = Number(item.ps_expand_count || 0);
            var showExpandPrimary = imgCount === 0 && expandCount > 0;
            return (
              <div className="df-admin-rankrow" key={item.user_id}>
                <span className="df-admin-rankno">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <div className="df-admin-rankname">{adminUserLabel(item)}</div>
                  <div className="df-admin-rankmeta">
                    {item.username || item.user_id} · 合成 {item.compose_count || 0} · 扩图 {expandCount}
                  </div>
                </div>
                <strong className="df-admin-rankvalue">
                  {showExpandPrimary ? expandCount : imgCount}
                  <span className="df-admin-rankunit">{showExpandPrimary ? '扩图' : '次'}</span>
                </strong>
              </div>
            );
          })}
        </div>
      ) : <AdminEmpty text="当前周期暂无生图任务" />}
    </section>
  );
}

function AdminServiceCard({ name, desc, connected, configured, probing, throttled, detail, icon }) {
  var stateClass = '';
  var stateText = '连接异常';
  if (configured === false) {
    stateClass = '';
    stateText = '未配置';
  } else if (probing) {
    stateClass = '';
    stateText = '正在探测';
  } else if (throttled) {
    stateClass = 'is-warn';
    stateText = '受限/限流';
  } else if (connected) {
    stateClass = 'is-up';
    stateText = '运行正常';
  } else {
    stateClass = 'is-down';
    stateText = '连接异常';
  }
  return (
    <div className="df-admin-service">
      <div className="df-admin-servicetop">
        <span className="df-admin-serviceicon">{icon || <I.settings size={15} />}</span>
        <div>
          <div className="df-admin-servicename">{name}</div>
          <div className="df-admin-servicedesc">{desc}</div>
        </div>
        <span className={'df-admin-servicestate ' + stateClass} />
      </div>
      <div className="df-admin-servicebody">
        {stateText}
        {detail ? <><br />{detail}</> : null}
      </div>
    </div>
  );
}

function AdminQuotaModal({ item, busy, serverError, onClose, onSave }) {
  var initialVal = item && item.daily_cost_limit_cny != null ? String(item.daily_cost_limit_cny) : '';
  var [raw, setRaw] = React.useState(initialVal);
  var [localErr, setLocalErr] = React.useState('');

  React.useEffect(function() {
    var onKey = function(e) {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return function() { window.removeEventListener('keydown', onKey); };
  }, [busy, onClose]);

  if (!item) return null;

  var presets = [
    { label: '不限制', value: '' },
    { label: '¥0 暂停付费', value: '0' },
    { label: '¥5', value: '5' },
    { label: '¥10', value: '10' },
    { label: '¥20', value: '20' },
    { label: '¥50', value: '50' },
    { label: '¥100', value: '100' },
  ];

  var hasCurrentLimit = item.daily_cost_limit_cny !== null && item.daily_cost_limit_cny !== undefined;
  var todayCost = Number(item.today_cost_cny || 0);
  var pct = hasCurrentLimit ? Math.min(100, Number(item.today_usage_pct || 0)) : 0;
  var barColor = item.today_quota_exceeded ? '#dc2626' : (pct >= 80 ? '#d97706' : '#0f766e');

  var submit = function(e) {
    if (e) e.preventDefault();
    if (busy) return;
    var trimmed = String(raw == null ? '' : raw).trim();
    var limitVal = null;
    if (trimmed !== '') {
      var parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setLocalErr('请输入大于等于 0 的数字，或留空表示不限制');
        return;
      }
      if (parsed > 1000000) {
        setLocalErr('限额数值过大，请重新输入');
        return;
      }
      limitVal = Math.round(parsed * 100) / 100;
    }
    setLocalErr('');
    onSave(item, limitVal);
  };

  return (
    <div className="df-admin-modalmask" onMouseDown={function(e) { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <form className="df-admin-modal" role="dialog" aria-modal="true" aria-label="设置每日付费额度" noValidate onSubmit={submit}>
        <div className="df-admin-modalhead">
          <span className="df-admin-modaltitle">设置每日付费额度</span>
          <button type="button" className="df-admin-modalclose" disabled={busy} onClick={onClose} aria-label="关闭">×</button>
        </div>
        <div className="df-admin-modalbody">
          <div className="df-admin-quotauser">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--admin-ink)' }}>{adminUserLabel(item)}</div>
                <div style={{ fontSize: 11, color: 'var(--admin-muted)', marginTop: 2 }}>{item.username} · {item.role === 'admin' ? '管理员' : '普通用户'}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: 'var(--admin-muted)' }}>今日已用 / 当前上限</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2, color: item.today_quota_exceeded ? '#dc2626' : 'var(--admin-ink)' }}>
                  ¥{todayCost.toFixed(2)} / {hasCurrentLimit ? ('¥' + Number(item.daily_cost_limit_cny).toFixed(2)) : '不限'}
                </div>
              </div>
            </div>
            {hasCurrentLimit ? (
              <div style={{ height: 5, borderRadius: 99, background: 'rgba(15,23,42,0.08)', overflow: 'hidden' }}>
                <div style={{ width: pct + '%', height: '100%', background: barColor, borderRadius: 99 }} />
              </div>
            ) : null}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--admin-ink)', marginBottom: 6 }}>
              每日付费上限（人民币）
            </label>
            <div className="df-admin-quotainputwrap">
              <span className="df-admin-quotaprefix">¥</span>
              <input
                className="df-admin-quotainput"
                type="number"
                min="0"
                step="0.01"
                autoFocus
                disabled={busy}
                value={raw}
                placeholder="留空表示不限制"
                onChange={function(e) { setRaw(e.target.value); setLocalErr(''); }}
              />
              <span className="df-admin-quotasuffix">元 / 天</span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: 'var(--admin-muted)', marginBottom: 6 }}>快捷选择</div>
            <div className="df-admin-quotachips">
              {presets.map(function(p) {
                var active = String(raw).trim() === p.value || (p.value !== '' && String(raw).trim() !== '' && Number(raw) === Number(p.value));
                return (
                  <button
                    key={p.label}
                    type="button"
                    disabled={busy}
                    className={'df-admin-quotachip' + (active ? ' is-active' : '')}
                    onClick={function() { setRaw(p.value); setLocalErr(''); }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {(localErr || serverError) ? <div className="df-admin-error" style={{ margin: 0 }}>{localErr || serverError}</div> : null}

          <div className="df-admin-quotahint">
            • 达到上限后将拦截付费生图、高分辨率、扩图、分层等按量计费请求。<br/>
            • 免费订阅线路与本地操作（抠图 / 放大 / 矢量化）不计入限额，超额后仍可继续使用。<br/>
            • 设为 0 表示暂停付费请求，留空表示不限制；每日 00:00 自动重置。
          </div>
        </div>
        <div className="df-admin-modalfoot">
          <button type="button" className="df-admin-control" disabled={busy} onClick={onClose}>取消</button>
          <button type="submit" className="df-admin-control df-admin-primary" disabled={busy}>
            {busy ? '保存中…' : '保存限额'}
          </button>
        </div>
      </form>
    </div>
  );
}

function parsePsClientIdsText(text) {
  var parts = String(text || '').replace(/\r\n/g, '\n').replace(/[，、；;]/g, ',').split(/[\n,]+/);
  var result = [];
  var seen = {};
  parts.forEach(function(p) {
    var clean = String(p || '').trim().slice(0, 128);
    if (!clean) return;
    var key = clean.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    result.push(clean);
  });
  return result;
}

function AdminPsClientsModal({ item, knownClients, busy, serverError, onClose, onSave }) {
  var initialList = Array.isArray(item && item.ps_client_ids) ? item.ps_client_ids : [];
  var [raw, setRaw] = React.useState(initialList.join('\n'));
  var [localErr, setLocalErr] = React.useState('');

  React.useEffect(function() {
    var onKey = function(e) {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return function() { window.removeEventListener('keydown', onKey); };
  }, [busy, onClose]);

  if (!item) return null;

  var selectedList = parsePsClientIdsText(raw);
  var selectedSet = {};
  selectedList.forEach(function(cid) { selectedSet[cid.toLowerCase()] = true; });

  var toggleClient = function(clientId) {
    if (busy) return;
    var key = String(clientId || '').trim().toLowerCase();
    if (!key) return;
    var next;
    if (selectedSet[key]) {
      next = selectedList.filter(function(c) { return c.toLowerCase() !== key; });
    } else {
      next = selectedList.concat([clientId]);
    }
    setRaw(next.join('\n'));
    setLocalErr('');
  };

  var submit = function(e) {
    if (e) e.preventDefault();
    if (busy) return;
    setLocalErr('');
    onSave(item, parsePsClientIdsText(raw));
  };

  var candidates = Array.isArray(knownClients) ? knownClients : [];

  return (
    <div className="df-admin-modalmask" onMouseDown={function(e) { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <form className="df-admin-modal" style={{ width: 490 }} role="dialog" aria-modal="true" aria-label="绑定 Photoshop 扩图设备" noValidate onSubmit={submit}>
        <div className="df-admin-modalhead">
          <span className="df-admin-modaltitle">绑定 Photoshop 扩图设备</span>
          <button type="button" className="df-admin-modalclose" disabled={busy} onClick={onClose} aria-label="关闭">×</button>
        </div>
        <div className="df-admin-modalbody">
          <div className="df-admin-quotauser">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--admin-ink)' }}>{adminUserLabel(item)}</div>
                <div style={{ fontSize: 11, color: 'var(--admin-muted)', marginTop: 2 }}>{item.username} · {item.id}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: 'var(--admin-muted)' }}>已绑定设备 / 累计扩图</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2, color: 'var(--admin-ink)' }}>
                  {selectedList.length} 台 · {item.total_ps_expand || 0} 次
                </div>
              </div>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--admin-ink)', marginBottom: 6 }}>
              设备标识列表（每行一个或用逗号分隔）
            </label>
            <textarea
              className="df-admin-control"
              rows={3}
              disabled={busy}
              value={raw}
              placeholder="例如：xljsh-05-010010:yc"
              onChange={function(e) { setRaw(e.target.value); setLocalErr(''); }}
              style={{
                width: '100%',
                height: 'auto',
                padding: '8px 10px',
                lineHeight: 1.55,
                resize: 'vertical',
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 11,
              }}
            />
          </div>

          {candidates.length ? (
            <div>
              <div style={{ fontSize: 11, color: 'var(--admin-muted)', marginBottom: 6 }}>
                近期出现过的 PS 扩图设备（点击快速加入 / 移除）
              </div>
              <div className="df-admin-quotachips" style={{ maxHeight: 150, overflowY: 'auto' }}>
                {candidates.map(function(c) {
                  var cid = c.client_id;
                  var active = !!selectedSet[cid.toLowerCase()];
                  var boundOther = c.match_source === 'explicit' && c.user_id && c.user_id !== item.id;
                  var tag = '';
                  if (boundOther) {
                    tag = ' · 已绑:' + (c.display_name || c.username || c.user_id);
                  } else if (c.match_source === 'auto' && c.user_id) {
                    tag = c.user_id === item.id ? ' · 自动匹配' : (' · 自动:' + (c.display_name || c.username || c.user_id));
                  }
                  return (
                    <button
                      key={cid}
                      type="button"
                      disabled={busy || boundOther}
                      title={cid + '（共 ' + (c.count || 0) + ' 次）' + tag}
                      className={'df-admin-quotachip' + (active ? ' is-active' : '')}
                      style={boundOther ? { opacity: 0.45, cursor: 'not-allowed', fontFamily: '"JetBrains Mono", monospace', fontSize: 10.5 } : { fontFamily: '"JetBrains Mono", monospace', fontSize: 10.5 }}
                      onClick={function() { toggleClient(cid); }}
                    >
                      {cid} ({c.count || 0}){tag}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {(localErr || serverError) ? <div className="df-admin-error" style={{ margin: 0 }}>{localErr || serverError}</div> : null}

          <div className="df-admin-quotahint">
            • 支持完整设备标识（如 <span className="df-admin-mono">xljsh-05-010010:yc</span>）或系统用户名/主机名，忽略大小写。<br/>
            • 保存后立即生效，历史与新增 PS 扩图统计（任务中心、操作日志、运营概览）会自动归并到此账号。<br/>
            • 未显式绑定的设备会默认按冒号后的系统用户名自动匹配登录用户名。
          </div>
        </div>
        <div className="df-admin-modalfoot">
          <button type="button" className="df-admin-control" disabled={busy} onClick={onClose}>取消</button>
          <button type="submit" className="df-admin-control df-admin-primary" disabled={busy}>
            {busy ? '保存中…' : '保存绑定'}
          </button>
        </div>
      </form>
    </div>
  );
}

function AdminUserManagement({ currentUser, users, psExpandClients, onReload, showTestUsers, onToggleShowTest }) {
  var [form, setForm] = React.useState({ username: '', displayName: '', role: 'user', password: '', isTest: false, dailyLimit: '' });
  var [busy, setBusy] = React.useState(false);
  var [error, setError] = React.useState('');
  var [quotaModalUser, setQuotaModalUser] = React.useState(null);
  var [quotaModalError, setQuotaModalError] = React.useState('');
  var [psClientModalUser, setPsClientModalUser] = React.useState(null);
  var [psClientModalError, setPsClientModalError] = React.useState('');

  var createUser = function() {
    if (!form.username.trim() || !form.password.trim() || busy) return;
    var rawLimit = String(form.dailyLimit || '').trim();
    var limitVal = null;
    if (rawLimit !== '') {
      var parsed = Number(rawLimit);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError('每日限额必须是大于等于 0 的数字（留空表示不限制）');
        return;
      }
      limitVal = Math.round(parsed * 100) / 100;
    }
    setBusy(true); setError('');
    window.API.createAdminUser(form.username.trim(), form.role, form.password.trim(), form.displayName.trim(), form.isTest, limitVal)
      .then(function() {
        setForm({ username: '', displayName: '', role: 'user', password: '', isTest: false, dailyLimit: '' });
        return onReload();
      })
      .catch(function(err) { setError(err.message || '创建失败'); })
      .finally(function() { setBusy(false); });
  };

  var updateRole = function(item) {
    if (busy || item.id === currentUser.id) return;
    var role = item.role === 'admin' ? 'user' : 'admin';
    window.dfConfirm({ title: '调整账号角色', message: '将「' + adminUserLabel(item) + '」调整为' + (role === 'admin' ? '管理员' : '普通用户') + '？' }).then(function(ok) {
      if (!ok) return;
      setBusy(true); setError('');
      window.API.updateAdminUser(item.id, { role: role })
        .then(onReload)
        .catch(function(err) { setError(err.message || '更新失败'); })
        .finally(function() { setBusy(false); });
    });
  };

  var toggleTestStatus = function(item) {
    if (busy) return;
    var nextState = !item.is_test;
    window.dfConfirm({ title: nextState ? '标记为测试账号' : '恢复为正常账号', message: '将「' + adminUserLabel(item) + '」' + (nextState ? '标记为测试账号（将不计入后台统计与任务列表）' : '恢复为正常账号（将计入后台统计与任务列表）') + '？' }).then(function(ok) {
      if (!ok) return;
      setBusy(true); setError('');
      window.API.updateAdminUser(item.id, { is_test: nextState })
        .then(onReload)
        .catch(function(err) { setError(err.message || '测试标记更新失败'); })
        .finally(function() { setBusy(false); });
    });
  };

  var resetPassword = function(item) {
    if (busy) return;
    window.dfConfirm({ title: '重置密码', message: '重置「' + adminUserLabel(item) + '」的密码？该用户下次登录时需要设置新密码。', confirmText: '重置', danger: true }).then(function(ok) {
      if (!ok) return;
      setBusy(true); setError('');
      window.API.resetAdminUserPassword(item.id)
        .then(function() { window.dfToast('密码已重置。该用户下次登录时会设置新密码。', { tone: 'ok' }); })
        .catch(function(err) { setError(err.message || '重置失败'); })
        .finally(function() { setBusy(false); });
    });
  };

  var updateDisplayName = function(item) {
    if (busy) return;
    var nextName = window.prompt('设置后台展示的真实姓名或昵称。留空则恢复显示登录用户名。', item.display_name || '');
    if (nextName == null) return;
    setBusy(true); setError('');
    window.API.updateAdminUser(item.id, { display_name: nextName.trim() })
      .then(onReload)
      .catch(function(err) { setError(err.message || '展示名称更新失败'); })
      .finally(function() { setBusy(false); });
  };

  var openDailyLimitModal = function(item) {
    if (busy) return;
    setError('');
    setQuotaModalError('');
    setQuotaModalUser(item);
  };

  var saveDailyLimit = function(item, limitVal) {
    if (busy) return;
    setBusy(true); setError(''); setQuotaModalError('');
    window.API.updateAdminUser(item.id, { daily_cost_limit_cny: limitVal })
      .then(function() {
        setQuotaModalUser(null);
        setQuotaModalError('');
        window.dfToast(
          limitVal == null
            ? '已取消「' + adminUserLabel(item) + '」的每日费用上限'
            : '已将「' + adminUserLabel(item) + '」的每日上限设为 ¥' + limitVal.toFixed(2),
          { tone: 'ok' }
        );
        return onReload();
      })
      .catch(function(err) {
        var msg = (err && err.message) || '每日限额更新失败';
        setQuotaModalError(msg);
        setError(msg);
      })
      .finally(function() { setBusy(false); });
  };

  var openPsClientsModal = function(item) {
    if (busy) return;
    setError('');
    setPsClientModalError('');
    setPsClientModalUser(item);
  };

  var savePsClients = function(item, clientIds) {
    if (busy) return;
    setBusy(true); setError(''); setPsClientModalError('');
    window.API.updateAdminUser(item.id, { ps_client_ids: clientIds })
      .then(function() {
        setPsClientModalUser(null);
        setPsClientModalError('');
        window.dfToast(
          clientIds.length
            ? '已为「' + adminUserLabel(item) + '」绑定 ' + clientIds.length + ' 台 PS 扩图设备'
            : '已清空「' + adminUserLabel(item) + '」的 PS 设备绑定',
          { tone: 'ok' }
        );
        return onReload();
      })
      .catch(function(err) {
        var msg = (err && err.message) || 'PS 设备绑定更新失败';
        setPsClientModalError(msg);
        setError(msg);
      })
      .finally(function() { setBusy(false); });
  };

  var deleteUser = function(item) {
    if (busy || item.id === currentUser.id) return;
    window.dfConfirm({ title: '删除用户', message: '删除用户「' + adminUserLabel(item) + '」？该操作不会删除其历史任务。', confirmText: '删除', danger: true }).then(function(ok) {
      if (!ok) return;
      setBusy(true); setError('');
      window.API.deleteAdminUser(item.id)
        .then(onReload)
        .catch(function(err) { setError(err.message || '删除失败'); })
        .finally(function() { setBusy(false); });
    });
  };

  var unmappedPsClients = (psExpandClients || []).filter(function(c) { return !c.mapped; });

  return (
    <div>
      {error ? <div className="df-admin-error">{error}</div> : null}
      {unmappedPsClients.length ? (
        <div className="df-admin-alert" style={{ marginBottom: 10 }}>
          <span className="df-admin-alertdot" />
          <span>
            发现 {unmappedPsClients.length} 台未匹配项目账号的 PS 扩图设备：
            <strong className="df-admin-mono" style={{ marginLeft: 4 }}>
              {unmappedPsClients.map(function(c) { return c.client_id + ' (' + c.count + '次)'; }).join('、')}
            </strong>
            ，可在下方对应成员行点击「PS 设备」完成绑定。
          </span>
        </div>
      ) : null}
      <div className="df-admin-card">
        <div className="df-admin-cardhead">
          <span className="df-admin-cardtitle">账号与权限</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: 11, color: 'var(--admin-muted)', cursor: 'pointer' }}>
              <input type="checkbox" checked={!!showTestUsers} onChange={function(e) { if (onToggleShowTest) onToggleShowTest(e.target.checked); }} />
              显示测试账号
            </label>
            <span className="df-admin-cardmeta">{users.length} 个账号</span>
          </div>
        </div>
        <div className="df-admin-form">
          <input className="df-admin-control" value={form.username} placeholder="登录用户名"
            onChange={function(e) { setForm(Object.assign({}, form, { username: e.target.value })); }} />
          <input className="df-admin-control" value={form.displayName} placeholder="真实姓名 / 昵称（可选）"
            onChange={function(e) { setForm(Object.assign({}, form, { displayName: e.target.value })); }} />
          <input className="df-admin-control" type="password" value={form.password} placeholder="初始密码"
            onChange={function(e) { setForm(Object.assign({}, form, { password: e.target.value })); }} />
          <select className="df-admin-control" value={form.role}
            onChange={function(e) { setForm(Object.assign({}, form, { role: e.target.value })); }}>
            <option value="user">普通用户</option>
            <option value="admin">管理员</option>
          </select>
          <input className="df-admin-control" type="number" min="0" step="0.01" value={form.dailyLimit}
            placeholder="每日限额(元，空=不限)"
            onChange={function(e) { setForm(Object.assign({}, form, { dailyLimit: e.target.value })); }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: 11, color: 'var(--admin-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={form.isTest} onChange={function(e) { setForm(Object.assign({}, form, { isTest: e.target.checked })); }} />
            测试账号（不入统计）
          </label>
          <button className="df-admin-control df-admin-primary" disabled={busy} onClick={createUser}>新增账号</button>
        </div>
        <div className="df-admin-tablewrap">
          <table className="df-admin-table">
            <thead><tr><th>展示名称</th><th>角色 / 标记</th><th>今日用量 / 每日限额</th><th>任务</th><th>AI 生图</th><th>PS 扩图</th><th>最近活动</th><th>加入时间</th><th>操作</th></tr></thead>
            <tbody>
              {users.map(function(item) {
                var isSelf = item.id === currentUser.id;
                var hasLimit = item.daily_cost_limit_cny !== null && item.daily_cost_limit_cny !== undefined;
                var todayCost = Number(item.today_cost_cny || 0);
                var limitVal = hasLimit ? Number(item.daily_cost_limit_cny) : null;
                var exceeded = !!item.today_quota_exceeded;
                var pct = hasLimit ? Math.min(100, Number(item.today_usage_pct || 0)) : 0;
                var barColor = exceeded ? '#dc2626' : (pct >= 80 ? '#d97706' : '#0f766e');
                var boundClients = Array.isArray(item.ps_client_ids) ? item.ps_client_ids : [];
                return (
                  <tr key={item.id}>
                    <td className="df-admin-useridentity">
                      <strong>{adminUserLabel(item)}{isSelf ? ' · 当前' : ''}</strong>
                      <span>{item.username} · {item.id}</span>
                      {boundClients.length ? (
                        <span style={{ color: '#0f766e' }} title={'已绑定 PS 设备：' + boundClients.join(', ')}>
                          PS: {boundClients.join(', ')}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      {item.role === 'admin' ? '管理员' : '普通用户'}
                      {item.is_test ? (
                        <span style={{ marginLeft: '6px', color: '#d97706', background: '#fef3c7', padding: '1px 5px', borderRadius: '3px', fontSize: 11, fontWeight: 600 }}>测试</span>
                      ) : null}
                    </td>
                    <td className="df-admin-nowrap">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 12 }}>
                        <span style={{ fontWeight: 600, color: exceeded ? '#dc2626' : 'var(--admin-ink)' }}>
                          ¥{todayCost.toFixed(2)}
                        </span>
                        <span style={{ color: 'var(--admin-muted)' }}>
                          / {hasLimit ? ('¥' + limitVal.toFixed(2)) : '不限'}
                        </span>
                        {exceeded ? (
                          <span style={{ color: '#dc2626', background: '#fee2e2', padding: '1px 5px', borderRadius: '3px', fontSize: 10, fontWeight: 600 }}>已超限</span>
                        ) : null}
                      </div>
                      {hasLimit ? (
                        <div style={{ marginTop: 4, width: 108, height: 4, borderRadius: 99, background: 'rgba(15,23,42,0.08)', overflow: 'hidden' }}>
                          <div style={{ width: pct + '%', height: '100%', background: barColor, borderRadius: 99 }} />
                        </div>
                      ) : null}
                    </td>
                    <td>{item.total_jobs || 0}</td>
                    <td>{item.total_ai_images || 0}</td>
                    <td>{item.total_ps_expand || 0}</td>
                    <td className="df-admin-muted df-admin-nowrap">{item.last_action ? adminActionMeta(item.last_action.action)[0] + ' · ' + adminFormatTime(item.last_action.created_at) : '-'}</td>
                    <td className="df-admin-muted df-admin-nowrap">{adminFormatTime(item.created_at)}</td>
                    <td className="df-admin-actions">
                      <button className="df-admin-linkbutton" disabled={busy} onClick={function() { openPsClientsModal(item); }}>PS 设备</button>
                      <button className="df-admin-linkbutton" disabled={busy} onClick={function() { openDailyLimitModal(item); }}>设限额</button>
                      <button className="df-admin-linkbutton" disabled={busy} onClick={function() { updateDisplayName(item); }}>编辑名称</button>
                      <button className="df-admin-linkbutton" disabled={isSelf || busy} onClick={function() { toggleTestStatus(item); }}>{item.is_test ? '设为正常' : '设为测试'}</button>
                      <button className="df-admin-linkbutton" disabled={isSelf || busy} onClick={function() { updateRole(item); }}>切角色</button>
                      <button className="df-admin-linkbutton" disabled={busy} onClick={function() { resetPassword(item); }}>重置密码</button>
                      <button className="df-admin-linkbutton df-admin-dangerbutton" disabled={isSelf || busy} onClick={function() { deleteUser(item); }}>删除</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {quotaModalUser ? (
        <AdminQuotaModal
          item={quotaModalUser}
          busy={busy}
          serverError={quotaModalError}
          onClose={function() { setQuotaModalUser(null); setQuotaModalError(''); }}
          onSave={saveDailyLimit}
        />
      ) : null}
      {psClientModalUser ? (
        <AdminPsClientsModal
          item={psClientModalUser}
          knownClients={psExpandClients}
          busy={busy}
          serverError={psClientModalError}
          onClose={function() { setPsClientModalUser(null); setPsClientModalError(''); }}
          onSave={savePsClients}
        />
      ) : null}
    </div>
  );
}

function AdminReferenceImage({ image, index }) {
  var [failed, setFailed] = React.useState(false);
  var label = image.label || ('参考图 ' + (index + 1));
  return (
    <a className="df-admin-reference" href={image.url} target="_blank" rel="noreferrer" title={label + (image.name ? ' · ' + image.name : '') + '（查看原图）'}>
      <div className="df-admin-referencepreview">
        {failed ? <span>图片暂不可用</span> : <img src={image.url} alt={label} loading="lazy" onError={function() { setFailed(true); }} />}
      </div>
      <div className="df-admin-referencename">{label}</div>
      {image.name ? <div className="df-admin-referencename df-admin-faint">{image.name}</div> : null}
    </a>
  );
}

function AdminTaskDrawer({ task, detail, loading, error, onClose }) {
  if (!task) return null;
  var data = detail || task;
  var request = data.request || {};
  var prompts = data.prompts || {};
  var result = data.result || {};
  var referenceCount = data.reference_count;
  if (referenceCount == null && data.has_reference) referenceCount = '已使用，历史数量未记录';
  if (referenceCount == null) referenceCount = 0;
  var duration = Number(data.updated_at || data.created_at || 0) - Number(data.created_at || 0);
  var promptEntries = [
    ['用户原始 Prompt', prompts.original],
    ['模型最终 Prompt', prompts.resolved],
    ['实际提交 Prompt', prompts.submitted],
  ].filter(function(entry) {
    return adminHasContent(entry[1]);
  });
  var referenceNames = Array.isArray(request.reference_names) ? request.reference_names : [];
  var referenceImages = Array.isArray(request.reference_images) ? request.reference_images : [];
  var resultUrl = result.image_url || data.image_url || '';
  var canPreviewResult = adminCanPreviewImage(resultUrl);
  var penpotUrl = data.penpot_edit_url || result.penpot_edit_url || '';
  var hasResultActions = (!!resultUrl && !canPreviewResult) || !!penpotUrl;
  return (
    <>
      <div className="df-admin-drawerbackdrop" onClick={onClose} />
      <aside className="df-admin-drawer">
        <div className="df-admin-drawerhead">
          <div>
            <div className="df-admin-drawertitle">任务详情</div>
            <div className="df-admin-cardmeta">{ADMIN_TASK_TYPES[task.task_type] || task.task_type}</div>
          </div>
          <button className="df-admin-control df-admin-drawerclose" aria-label="关闭任务详情" title="关闭" onClick={onClose}><I.close size={14} /></button>
        </div>
        <dl className="df-admin-detailgrid">
          <dt>任务 ID</dt><dd className="df-admin-mono">{data.id}</dd>
          <dt>状态</dt><dd><AdminStatusBadge status={data.status} /></dd>
          <dt>用户</dt><dd>{adminUserLabel(data)} <span className="df-admin-faint">· {data.user_id || '-'}</span></dd>
          <dt>创建时间</dt><dd>{adminFormatTime(data.created_at, true)}</dd>
          <dt>最后更新</dt><dd>{adminFormatTime(data.updated_at || data.created_at, true)}</dd>
          <dt>运行耗时</dt><dd>{Number(data.duration_ms || 0) > 0 ? (Number(data.duration_ms) / 1000).toFixed(1) + ' 秒' : (duration > 0 ? adminFormatAge(duration) : '-')}</dd>
        </dl>
        {loading ? <AdminEmpty text="正在读取完整任务快照…" /> : null}
        {error ? <div className="df-admin-error">{error}</div> : null}
        {!loading && !error ? (
          <>
            <section className="df-admin-detailsection">
              <div className="df-admin-detailtitle">执行配置</div>
              <div className="df-admin-detailcards">
                <div className="df-admin-detailcard"><span>渠道</span><strong>{adminProviderLabel(data.provider || request.provider)}</strong></div>
                <div className="df-admin-detailcard"><span>模型</span><strong>{data.model || request.model || '-'}</strong></div>
                <div className="df-admin-detailcard"><span>尺寸 / 清晰度</span><strong>{[data.size || request.size, data.resolution || request.resolution].filter(Boolean).join(' · ') || '-'}</strong></div>
                <div className="df-admin-detailcard"><span>参考图</span><strong>{referenceCount ? referenceCount + (typeof referenceCount === 'number' ? ' 张' : '') : '未使用'}</strong></div>
                <div className="df-admin-detailcard"><span>批次</span><strong>{request.batch_count ? (Number(request.batch_index || 0) + 1) + ' / ' + request.batch_count : '-'}</strong></div>
                <div className="df-admin-detailcard"><span>Skill</span><strong>{request.skill || '-'}</strong></div>
              </div>
            </section>
            {promptEntries.length ? (
              <section className="df-admin-detailsection">
                <div className="df-admin-detailtitle">Prompt 链路</div>
                {promptEntries.map(function(entry) {
                  return <div className="df-admin-prompt" key={entry[0]}><div className="df-admin-promptlabel">{entry[0]}</div><div className="df-admin-prompttext">{adminPromptText(entry[1])}</div></div>;
                })}
                {adminHasContent(prompts.trace) ? (
                  <details className="df-admin-raw"><summary>查看 Prompt 规划过程</summary><div className="df-admin-code">{adminJsonText(prompts.trace)}</div></details>
                ) : null}
              </section>
            ) : null}
            {(data.has_reference || referenceNames.length || referenceImages.length) ? (
              <section className="df-admin-detailsection">
                <div className="df-admin-detailtitle">参考图信息</div>
                <dl className="df-admin-detailgrid" style={{ paddingTop: 0 }}>
                  <dt>手动附加</dt><dd>{request.manual_reference_count == null ? '历史数据未记录' : request.manual_reference_count + ' 张'}</dd>
                  <dt>上下文继承</dt><dd>{request.context_reference_count == null ? '历史数据未记录' : request.context_reference_count + ' 张'}</dd>
                  <dt>文件</dt><dd>{referenceNames.length ? referenceNames.join('、') : '历史数据未记录'}</dd>
                </dl>
                {referenceImages.length ? (
                  <div className="df-admin-references">
                    {referenceImages.map(function(image, index) { return <AdminReferenceImage image={image} index={index} key={data.id + image.url} />; })}
                  </div>
                ) : <div className="df-admin-faint">此历史任务未保留可查看的参考图</div>}
              </section>
            ) : null}
            {data.task_type === 'ps_expand' ? (
              <section className="df-admin-detailsection">
                <div className="df-admin-detailtitle">扩图执行详情</div>
                <dl className="df-admin-detailgrid" style={{ paddingTop: 0 }}>
                  {request.client_id ? <><dt>来源设备</dt><dd className="df-admin-mono">{request.client_id}</dd></> : null}
                  <dt>原始状态</dt><dd className="df-admin-mono">{data.raw_status || result.raw_status || data.status || '-'}</dd>
                  <dt>执行节点</dt><dd className="df-admin-mono">{request.worker_id || result.worker_id || '-'}</dd>
                  <dt>变体产出</dt><dd>{(result.outputs_count != null ? result.outputs_count : '-') + ' / ' + (result.requested_variants != null ? result.requested_variants : '-') + ' 张' + (result.variants_complete === false ? '（不完整）' : '')}</dd>
                  {request.client_request_id ? <><dt>请求 ID</dt><dd className="df-admin-mono">{request.client_request_id}</dd></> : null}
                  {result.variant_warning ? <><dt>变体提示</dt><dd>{result.variant_warning}</dd></> : null}
                </dl>
              </section>
            ) : null}
            <section className="df-admin-detailsection">
              <div className="df-admin-detailtitle">结果与诊断</div>
              {canPreviewResult ? <img className="df-admin-resultimage" src={resultUrl} alt="任务结果" /> : null}
              {hasResultActions ? (
                <div className="df-admin-detailactions">
                  {resultUrl && !canPreviewResult ? <a className="df-admin-control" href={resultUrl} target="_blank" rel="noreferrer">打开结果</a> : null}
                  {penpotUrl ? <a className="df-admin-control" href={penpotUrl} target="_blank" rel="noreferrer">打开 Penpot</a> : null}
                </div>
              ) : null}
              {data.error ? <div className="df-admin-code">{data.error}</div> : null}
              {data.progress_log && data.progress_log.length ? <div className="df-admin-code">{adminJsonText(data.progress_log)}</div> : null}
              <details className="df-admin-raw"><summary>查看完整请求与落库快照</summary><div className="df-admin-code">{adminJsonText(data)}</div></details>
            </section>
          </>
        ) : null}
      </aside>
    </>
  );
}

function adminFormatBytes(value) {
  var bytes = Number(value || 0);
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function AdminSkillDrawer({ skill, detail, loading, error, onClose, onShowTasks }) {
  if (!skill) return null;
  var usage = skill.usage || {};
  var manifest = detail && detail.manifest || {};
  var warnings = manifest.warnings || skill.warnings || [];
  var skipped = manifest.skipped_files || skill.skipped_files || [];
  var files = detail && detail.files || [];
  return (
    <>
      <div className="df-admin-drawerbackdrop" onClick={onClose} />
      <aside className="df-admin-drawer">
        <div className="df-admin-drawerhead">
          <div>
            <div className="df-admin-drawertitle">{skill.title || skill.name}</div>
            <div className="df-admin-cardmeta">用户技能</div>
          </div>
          <button className="df-admin-control df-admin-drawerclose" aria-label="关闭技能详情" title="关闭" onClick={onClose}><I.close size={14} /></button>
        </div>
        <dl className="df-admin-detailgrid">
          <dt>上传用户</dt><dd>{adminUserLabel(skill)} <span className="df-admin-faint">· {skill.user_id}</span></dd>
          <dt>技能标识</dt><dd className="df-admin-mono">{skill.name}</dd>
          <dt>描述</dt><dd>{skill.description || '-'}</dd>
          <dt>原始文件</dt><dd>{skill.original_filename || '-'}</dd>
          <dt>上传时间</dt><dd>{adminFormatTime(skill.uploaded_at, true)}</dd>
          <dt>使用情况</dt><dd>
            共 {usage.total || 0} 次 · 失败 {usage.failed || 0} 次{usage.last_used_at ? ' · 最近 ' + adminFormatTime(usage.last_used_at, true) : ''}
            {usage.total ? <button className="df-admin-linkbutton" style={{ marginLeft: 8 }} onClick={function() { onShowTasks(skill); }}>查看相关任务 →</button> : null}
          </dd>
        </dl>
        {warnings.length || skipped.length ? (
          <section className="df-admin-detailsection">
            <div className="df-admin-detailtitle">上传时的提示</div>
            {warnings.map(function(text, index) { return <div className="df-admin-faint" key={index} style={{ lineHeight: 1.8 }}>· {text}</div>; })}
            {skipped.length ? <div className="df-admin-code">{'已跳过的文件：\n' + skipped.join('\n')}</div> : null}
          </section>
        ) : null}
        <section className="df-admin-detailsection">
          <div className="df-admin-detailtitle">文件内容（{skill.file_count} 个 · {adminFormatBytes(skill.total_bytes)}）</div>
          {loading ? <AdminEmpty text="正在读取技能文件…" /> : null}
          {error ? <div className="df-admin-error">{error}</div> : null}
          {files.map(function(file) {
            return (
              <details className="df-admin-raw" key={file.path} open={file.path === 'SKILL.md'}>
                <summary>{file.path} <span className="df-admin-faint">· {adminFormatBytes(file.size)}</span></summary>
                <div className="df-admin-code">{file.content}</div>
              </details>
            );
          })}
        </section>
      </aside>
    </>
  );
}

function AdminPage({ user, onBack }) {
  var [view, setView] = React.useState('overview');
  var [rangeHours, setRangeHours] = React.useState(720);
  var [overview, setOverview] = React.useState(null);
  var [health, setHealth] = React.useState(null);
  var [serviceProbes, setServiceProbes] = React.useState([]);
  var [users, setUsers] = React.useState([]);
  var [psExpandClients, setPsExpandClients] = React.useState([]);
  var [tasks, setTasks] = React.useState([]);
  var [taskTotal, setTaskTotal] = React.useState(0);
  var [taskOffset, setTaskOffset] = React.useState(0);
  var [taskFilters, setTaskFilters] = React.useState({ search: '', taskType: '', status: '', userId: '', provider: '', reference: '', skill: '', source: '' });
  var [skills, setSkills] = React.useState([]);
  var [memories, setMemories] = React.useState([]);
  var [selectedSkill, setSelectedSkill] = React.useState(null);
  var [skillDetail, setSkillDetail] = React.useState(null);
  var [skillDetailLoading, setSkillDetailLoading] = React.useState(false);
  var [skillDetailError, setSkillDetailError] = React.useState('');
  var [selectedTask, setSelectedTask] = React.useState(null);
  var [taskDetail, setTaskDetail] = React.useState(null);
  var [taskDetailLoading, setTaskDetailLoading] = React.useState(false);
  var [taskDetailError, setTaskDetailError] = React.useState('');
  var [operations, setOperations] = React.useState([]);
  var [operationTotal, setOperationTotal] = React.useState(0);
  var [operationOffset, setOperationOffset] = React.useState(0);
  var [operationFilters, setOperationFilters] = React.useState({ action: '', userId: '' });
  var [expandedOperations, setExpandedOperations] = React.useState({});
  var [loading, setLoading] = React.useState(false);
  var [error, setError] = React.useState('');
  var [updatedAt, setUpdatedAt] = React.useState(null);

  var [showTestUsers, setShowTestUsers] = React.useState(false);
  var [costCenter, setCostCenter] = React.useState(null);
  var [costFilters, setCostFilters] = React.useState({
    hours: 168,
    granularity: 'day',
    userId: '',
    model: '',
    category: 'all',
    currency: 'CNY',
    costMode: 'actual',
    includeTest: false,
  });
  var [expandedMemberCost, setExpandedMemberCost] = React.useState({});
  var [pricingOpen, setPricingOpen] = React.useState(false);
  var [pricingItems, setPricingItems] = React.useState([]);
  var [pricingEdits, setPricingEdits] = React.useState({});
  var [pricingSavingKey, setPricingSavingKey] = React.useState('');
  var [pricingNotice, setPricingNotice] = React.useState('');
  var [newPricing, setNewPricing] = React.useState({
    category: 'image',
    model_key: '',
    price_1k: '0.04',
    price_1_5k: '0.05',
    price_2k: '0.06',
    price_4k: '0.08',
    price_8k: '',
    input_per_1m: '1.0',
    output_per_1m: '4.0',
    note: '',
  });

  var loadUsers = React.useCallback(function(includeTest) {
    var queryInclude = includeTest !== undefined ? includeTest : showTestUsers;
    return window.API.getAdminUsers(queryInclude).then(function(data) {
      setUsers(data.users || []);
      setPsExpandClients(data.ps_expand_clients || []);
      return data.users || [];
    });
  }, [showTestUsers]);

  var handleToggleShowTestUsers = function(nextVal) {
    setShowTestUsers(nextVal);
    loadUsers(nextVal);
  };

  var loadOverview = React.useCallback(function(silent) {
    if (!silent) setLoading(true);
    setError('');
    return Promise.all([
      window.API.getAdminOverview(rangeHours),
      silent
        ? Promise.resolve(null)
        : window.API.fetchDeepHealth().catch(function() { return null; }),
    ]).then(function(result) {
      setOverview(result[0]);
      if (result[1]) setHealth(result[1]);
      setUpdatedAt(Date.now());
    }).catch(function(err) {
      setError(err.message || '运营数据加载失败');
    }).finally(function() {
      if (!silent) setLoading(false);
    });
  }, [rangeHours]);

  var loadServiceProbes = React.useCallback(function() {
    return window.API.getAdminServiceProbes('sub2api', 48)
      .then(function(data) { setServiceProbes(data.probes || []); })
      .catch(function(err) { setError(err.message || '服务探测记录加载失败'); });
  }, []);

  var loadTasks = React.useCallback(function() {
    setLoading(true); setError('');
    return window.API.getAdminTasks({
      limit: 50, offset: taskOffset, search: taskFilters.search,
      taskType: taskFilters.taskType, status: taskFilters.status, userId: taskFilters.userId,
      provider: taskFilters.provider, reference: taskFilters.reference, skill: taskFilters.skill,
      source: taskFilters.source,
    }).then(function(data) {
      setTasks(data.tasks || []); setTaskTotal(data.total || 0); setUpdatedAt(Date.now());
    }).catch(function(err) {
      setError(err.message || '任务加载失败');
    }).finally(function() { setLoading(false); });
  }, [taskOffset, taskFilters]);

  var loadOperations = React.useCallback(function() {
    setLoading(true); setError('');
    return window.API.getAdminOperations(100, operationOffset, operationFilters.action, operationFilters.userId)
      .then(function(data) {
        setOperations(data.operations || []); setOperationTotal(data.total || 0); setUpdatedAt(Date.now());
      }).catch(function(err) {
        setError(err.message || '审计日志加载失败');
      }).finally(function() { setLoading(false); });
  }, [operationOffset, operationFilters]);

  React.useEffect(function() {
    loadUsers().catch(function() {});
  }, [loadUsers]);

  React.useEffect(function() {
    if (view === 'overview' || view === 'services') loadOverview(false);
  }, [view, loadOverview]);

  React.useEffect(function() {
    if (view === 'services') loadServiceProbes();
  }, [view, loadServiceProbes]);

  React.useEffect(function() {
    if (view !== 'tasks') return;
    setLoading(true);  // 防抖等待期间也显示加载中，不先闪出“没有匹配的任务”
    var timer = window.setTimeout(loadTasks, 220);
    return function() { window.clearTimeout(timer); };
  }, [view, loadTasks]);

  React.useEffect(function() {
    if (view === 'audit') loadOperations();
  }, [view, loadOperations]);

  var loadSkills = React.useCallback(function() {
    setLoading(true); setError('');
    return window.API.getAdminSkills()
      .then(function(data) { setSkills(data.skills || []); setUpdatedAt(Date.now()); })
      .catch(function(err) { setError(err.message || '用户技能加载失败'); })
      .finally(function() { setLoading(false); });
  }, []);

  React.useEffect(function() {
    if (view === 'skills') loadSkills();
  }, [view, loadSkills]);

  var loadMemories = React.useCallback(function() {
    setLoading(true); setError('');
    return window.API.getAdminMemories()
      .then(function(data) {
        var rows = [];
        (data.users || []).forEach(function(group) {
          (group.memories || []).forEach(function(m) { rows.push(Object.assign({ user_id: group.user_id, username: group.username }, m)); });
        });
        rows.sort(function(a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
        setMemories(rows); setUpdatedAt(Date.now());
      })
      .catch(function(err) { setError(err.message || '用户记忆加载失败'); })
      .finally(function() { setLoading(false); });
  }, []);

  React.useEffect(function() {
    if (view === 'memories') loadMemories();
  }, [view, loadMemories]);

  var loadCostCenter = React.useCallback(function() {
    setLoading(true); setError('');
    return window.API.getAdminCostCenter({
      hours: costFilters.hours,
      granularity: costFilters.granularity,
      userId: costFilters.userId,
      model: costFilters.model,
      category: costFilters.category,
      includeTest: costFilters.includeTest,
      costMode: costFilters.costMode,
    })
      .then(function(data) { setCostCenter(data); setUpdatedAt(Date.now()); })
      .catch(function(err) { setError(err.message || '成本中心数据加载失败'); })
      .finally(function() { setLoading(false); });
  }, [costFilters.hours, costFilters.granularity, costFilters.userId, costFilters.model, costFilters.category, costFilters.includeTest, costFilters.costMode]);

  React.useEffect(function() {
    if (view === 'cost') loadCostCenter();
  }, [view, loadCostCenter]);

  var loadCostPricing = React.useCallback(function() {
    return window.API.getAdminCostPricing()
      .then(function(data) {
        var list = data.items || [];
        setPricingItems(list);
        var edits = {};
        list.forEach(function(it) {
          var k = it.category + ':' + it.model_key;
          var p1 = it.price_1k != null ? it.price_1k : (it.unit_price != null ? it.unit_price : 0.04);
          edits[k] = {
            price_1k: String(p1),
            price_1_5k: String(it.price_1_5k != null ? it.price_1_5k : Number((p1 * 1.25).toFixed(4))),
            price_2k: String(it.price_2k != null ? it.price_2k : Number((p1 * 1.5).toFixed(4))),
            price_4k: String(it.price_4k != null ? it.price_4k : Number((p1 * 2.0).toFixed(4))),
            price_8k: it.price_8k != null ? String(it.price_8k) : '',
            input_per_1m: it.input_per_1m != null ? String(it.input_per_1m) : '1.0',
            output_per_1m: it.output_per_1m != null ? String(it.output_per_1m) : '4.0',
            note: it.note || '',
          };
        });
        setPricingEdits(edits);
      })
      .catch(function(err) { setError(err.message || '模型价格列表加载失败'); });
  }, []);

  React.useEffect(function() {
    if (view === 'cost' && pricingOpen) loadCostPricing();
  }, [view, pricingOpen, loadCostPricing]);

  var handleSavePricing = function(item) {
    var k = item.category + ':' + item.model_key;
    var draft = pricingEdits[k] || {};
    setPricingSavingKey(k);
    setPricingNotice('');
    setError('');
    var payload = {
      category: item.category,
      model_key: item.model_key,
      note: draft.note || '',
      sync_history: true,
    };
    if (item.category === 'llm') {
      payload.input_per_1m = Number(draft.input_per_1m || 0);
      payload.output_per_1m = Number(draft.output_per_1m || 0);
    } else {
      payload.price_1k = Number(draft.price_1k || 0);
      payload.price_1_5k = Number(draft.price_1_5k || 0);
      payload.price_2k = Number(draft.price_2k || 0);
      payload.price_4k = Number(draft.price_4k || 0);
      if (String(draft.price_8k == null ? '' : draft.price_8k).trim() !== '') {
        payload.price_8k = Number(draft.price_8k);
      }
    }
    return window.API.saveAdminCostPricing(payload)
      .then(function(res) {
        setPricingNotice('已保存「' + item.model_key + '」单价，并同步重算 ' + (res.synced_count || 0) + ' 条非上游直出历史记录');
        return Promise.all([loadCostPricing(), loadCostCenter()]);
      })
      .catch(function(err) { setError(err.message || '保存模型价格失败'); })
      .finally(function() { setPricingSavingKey(''); });
  };

  var handleAddNewPricing = function(e) {
    e.preventDefault();
    if (!String(newPricing.model_key || '').trim()) return;
    var k = '__new__';
    setPricingSavingKey(k);
    setPricingNotice('');
    setError('');
    var payload = {
      category: newPricing.category,
      model_key: String(newPricing.model_key).trim(),
      note: newPricing.note || '后台手动登记',
      sync_history: true,
    };
    if (newPricing.category === 'llm') {
      payload.input_per_1m = Number(newPricing.input_per_1m || 0);
      payload.output_per_1m = Number(newPricing.output_per_1m || 0);
    } else {
      payload.price_1k = Number(newPricing.price_1k || 0);
      payload.price_1_5k = Number(newPricing.price_1_5k || 0);
      payload.price_2k = Number(newPricing.price_2k || 0);
      payload.price_4k = Number(newPricing.price_4k || 0);
      if (String(newPricing.price_8k == null ? '' : newPricing.price_8k).trim() !== '') {
        payload.price_8k = Number(newPricing.price_8k);
      }
    }
    return window.API.saveAdminCostPricing(payload)
      .then(function(res) {
        setPricingNotice('已新增并保存「' + payload.model_key + '」单价，同步更新 ' + (res.synced_count || 0) + ' 条历史记录');
        setNewPricing(Object.assign({}, newPricing, { model_key: '', note: '' }));
        return Promise.all([loadCostPricing(), loadCostCenter()]);
      })
      .catch(function(err) { setError(err.message || '新增模型价格失败'); })
      .finally(function() { setPricingSavingKey(''); });
  };

  React.useEffect(function() {
    if (!selectedSkill) { setSkillDetail(null); setSkillDetailError(''); return; }
    var cancelled = false;
    setSkillDetail(null); setSkillDetailError(''); setSkillDetailLoading(true);
    window.API.getAdminSkillDetail(selectedSkill.user_id, selectedSkill.name)
      .then(function(data) { if (!cancelled) setSkillDetail(data.skill || null); })
      .catch(function(err) { if (!cancelled) setSkillDetailError(err.message || '技能详情加载失败'); })
      .finally(function() { if (!cancelled) setSkillDetailLoading(false); });
    return function() { cancelled = true; };
  }, [selectedSkill]);

  // 详情抽屉支持 Esc 关闭
  React.useEffect(function() {
    if (!selectedTask && !selectedSkill) return;
    var onKey = function(e) {
      if (e.key !== 'Escape') return;
      setSelectedTask(null);
      setSelectedSkill(null);
    };
    window.addEventListener('keydown', onKey);
    return function() { window.removeEventListener('keydown', onKey); };
  }, [selectedTask, selectedSkill]);

  React.useEffect(function() {
    if (!selectedTask) {
      setTaskDetail(null);
      setTaskDetailError('');
      setTaskDetailLoading(false);
      return;
    }
    var cancelled = false;
    setTaskDetail(null);
    setTaskDetailError('');
    setTaskDetailLoading(true);
    window.API.getAdminTaskDetail(selectedTask.task_type, selectedTask.id)
      .then(function(data) {
        if (!cancelled) setTaskDetail(data.task || null);
      })
      .catch(function(err) {
        if (!cancelled) setTaskDetailError(err.message || '任务详情加载失败');
      })
      .finally(function() {
        if (!cancelled) setTaskDetailLoading(false);
      });
    return function() { cancelled = true; };
  }, [selectedTask]);

  React.useEffect(function() {
    if (view !== 'overview') return;
    var timer = window.setInterval(function() { loadOverview(true); }, 30000);
    return function() { window.clearInterval(timer); };
  }, [view, loadOverview]);

  var setTaskFilter = function(key, value) {
    setTaskOffset(0);
    setTaskFilters(function(prev) { return Object.assign({}, prev, { [key]: value }); });
  };

  var navItems = [
    ['overview', '运营总览', I.grid],
    ['cost', '成本中心', I.zap],
    ['tasks', '任务中心', I.layers],
    ['services', '服务状态', I.zap],
    ['users', '用户权限', I.user],
    ['skills', '用户技能', I.wand],
    ['memories', '用户记忆', I.bookmark],
    ['audit', '审计日志', I.file],
  ];
  var viewTitles = {
    overview: ['运营总览', '任务健康、异常和使用趋势'],
    cost: ['成本中心', '按成员、时间与模型维度统计调用与费用'],
    tasks: ['任务中心', '跨业务查询所有持久化任务'],
    services: ['服务状态', '本机资源与外部依赖连通性'],
    users: ['用户权限', '账号、角色和使用情况'],
    skills: ['用户技能', '用户上传的技能、使用情况和原始内容'],
    memories: ['用户记忆', 'Agent 为每个用户记下的长期偏好和信息'],
    audit: ['审计日志', '关键操作与请求上下文'],
  };

  var doRefresh = function() {
    if (view === 'cost') return loadCostCenter();
    if (view === 'tasks') return loadTasks();
    if (view === 'audit') return loadOperations();
    if (view === 'users') return loadUsers();
    if (view === 'skills') return loadSkills();
    if (view === 'memories') return loadMemories();
    if (view === 'services') return Promise.all([loadOverview(false), loadServiceProbes()]);
    return loadOverview(false);
  };

  var summary = overview && overview.summary || {};
  var previous = overview && overview.previous_summary || {};
  var currentAdminUser = users.find(function(item) { return item.id === (user && user.id); }) || user || {};
  var successRate = summary.success_rate == null ? '-' : summary.success_rate + '%';
  var volumeFoot = summary.volume_change == null
    ? '上一周期暂无可比数据'
    : <><strong>{summary.volume_change >= 0 ? '+' : ''}{summary.volume_change}%</strong> 较上一周期同时段</>;
  var successFoot = summary.success_rate_change == null
    ? '仅统计已结束任务'
    : <><strong>{summary.success_rate_change >= 0 ? '+' : ''}{summary.success_rate_change}pp</strong> 较上一周期同时段</>;

  var aiProvider = health && health.ai_provider || {};
  var apimartProvider = aiProvider.apimart || aiProvider;
  var services = [
    { name: 'XLJ Studio 后端', desc: 'FastAPI 应用', connected: !!(health && health.status === 'ok'), detail: health && health.version, icon: <I.logo size={13} style={{ width: 20, height: 20 }} /> },
    { name: 'Penpot', desc: '模板与合成引擎', connected: !!(health && health.penpot && health.penpot.connected), detail: health && health.penpot && health.penpot.url, icon: <I.layers size={15} /> },
    { name: '产品素材库', desc: '本地产品图资源', connected: !!(health && health.library && health.library.connected), detail: health && health.library && ((health.library.folders || []).length + ' 个目录 · ' + health.library.path), icon: <I.folder size={15} /> },
    { name: '默认生图线路', desc: 'APIMart', connected: !!apimartProvider.connected, configured: !!apimartProvider.configured, detail: apimartProvider.message || apimartProvider.url, icon: <I.image size={15} /> },
    { name: '订阅生图线路', desc: 'CLIProxyAPI · 每小时生图探测', connected: !!(aiProvider.sub2api && aiProvider.sub2api.connected), configured: !!(aiProvider.sub2api && aiProvider.sub2api.configured), probing: !!(aiProvider.sub2api && aiProvider.sub2api.last_probe && aiProvider.sub2api.last_probe.status === 'running'), detail: aiProvider.sub2api && (aiProvider.sub2api.message || aiProvider.sub2api.url), icon: <I.zap size={15} /> },
    { name: 'Adobe 生图线路', desc: 'adobe2api · Firefly', connected: !!(aiProvider.adobe2api && aiProvider.adobe2api.connected), configured: !!(aiProvider.adobe2api && aiProvider.adobe2api.configured), throttled: !!(aiProvider.adobe2api && aiProvider.adobe2api.throttled), detail: aiProvider.adobe2api && (aiProvider.adobe2api.message || aiProvider.adobe2api.url), icon: <I.image size={15} /> },
  ];

  var renderOverview = function() {
    if (!overview) return <AdminEmpty text={loading ? '正在加载运营数据…' : '运营数据暂不可用'} />;
    var stale = overview && overview.stale_tasks || [];
    var staleAlertKey = overview && overview.stale_alert_key || '';
    var showStaleAlert = stale.length > 0 && !overview.stale_alert_acknowledged;
    var maxBreakdown = Math.max.apply(null, [1].concat((overview && overview.breakdown || []).map(function(item) { return item.total || 0; })));
    return (
      <>
        {showStaleAlert ? (
          <div className="df-admin-alert">
            <span className="df-admin-alertdot" />
            检测到 {stale.length} 个任务超过 10 分钟仍未结束，建议先进入任务中心核对。
            <button className="df-admin-cardaction" onClick={function() { setTaskFilter('status', 'active'); setView('tasks'); }}>查看任务 →</button>
            <button className="df-admin-alertclose" aria-label="关闭异常提示" title="关闭"
              onClick={function() {
                window.API.acknowledgeAdminStaleAlert(staleAlertKey)
                  .then(function() {
                    setOverview(function(prev) {
                      return Object.assign({}, prev, { stale_alert_acknowledged: true });
                    });
                  })
                  .catch(function(err) { setError(err.message || '异常确认失败'); });
              }}><I.close size={13} /></button>
          </div>
        ) : null}
        <div className="df-admin-metrics">
          <AdminMetric label="任务成功率" value={successRate} foot={successFoot} color="#1ca66a" />
          <AdminMetric label="任务总量" value={summary.total || 0} foot={volumeFoot} color="#20231f" />
          <AdminMetric label="正在处理" value={summary.active || 0} foot={'上一周期 ' + (previous.active || 0)} color="#bd741d" />
          <AdminMetric label="失败任务" value={summary.failed || 0} foot={'上一周期 ' + (previous.failed || 0)} color="#d44747" />
        </div>
        <AdminHealthTimeline
          timeline={overview.health_timeline}
          summary={summary}
          breakdown={overview.breakdown}
          hours={overview.range_hours}
        />
        <div className="df-admin-grid">
          <section className="df-admin-card">
            <div className="df-admin-cardhead">
              <span className="df-admin-cardtitle">使用趋势</span>
              <span className="df-admin-cardmeta df-admin-legend">
                <span className="is-ai"><i />AI 生图</span><span className="is-agent"><i />旧版 Agent</span><span className="is-compose"><i />模板合成</span><span className="is-special"><i />特殊品</span><span className="is-expand"><i />Loom AI 扩图</span>
              </span>
            </div>
            <AdminTrendChart series={overview.series} hours={overview.range_hours} />
          </section>
          <section className="df-admin-card">
            <div className="df-admin-cardhead">
              <span className="df-admin-cardtitle">业务构成</span>
              <span className="df-admin-cardmeta">{overview.active_users || 0} 位活跃用户</span>
            </div>
            <div className="df-admin-breakdown">
              {(overview.breakdown || []).map(function(item) {
                var barColor = item.type === 'ps_expand' ? '#0d9488' : (item.type === 'agent_image' ? '#5f6fe8' : (item.type === 'compose' ? '#55bc91' : (item.type === 'special' ? '#e7ad42' : '#2563eb')));
                return (
                  <div className="df-admin-breakrow" key={item.type}>
                    <div className="df-admin-breaktop">
                      <span>{ADMIN_TASK_TYPES[item.type] || item.type}{item.agent ? <span className="df-admin-faint">（其中 Agent {item.agent}）</span> : null}</span>
                      <span className="df-admin-breakvalue">{item.total}</span>
                    </div>
                    <div className="df-admin-progress"><span style={{ width: Math.round(item.total * 100 / maxBreakdown) + '%', background: barColor }} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        <AdminAgentUsage usage={overview.agent} />
        <div className="df-admin-overviewtriple">
          <AdminUserRanking items={overview.user_ranking} hours={overview.range_hours} />
          <section className="df-admin-card">
            <div className="df-admin-cardhead">
              <span className="df-admin-cardtitle">最近失败</span>
              <button className="df-admin-cardaction" onClick={function() { setTaskFilter('status', 'failed'); setView('tasks'); }}>全部失败 →</button>
            </div>
            {(overview.recent_failures || []).length ? (
              <div className="df-admin-tablewrap"><table className="df-admin-table"><tbody>
                {overview.recent_failures.slice(0, 5).map(function(item) {
                  return <tr key={item.id}><td><AdminStatusBadge status="failed" /></td><td className="df-admin-mono">{String(item.id).slice(0, 8)}</td><td className="df-admin-ellipsis df-admin-muted">{item.error}</td><td className="df-admin-faint">{adminFormatTime(item.created_at)}</td></tr>;
                })}
              </tbody></table></div>
            ) : <AdminEmpty text="当前周期没有失败任务" />}
          </section>
          <section className="df-admin-card">
            <div className="df-admin-cardhead">
              <span className="df-admin-cardtitle">服务概况</span>
              <button className="df-admin-cardaction" onClick={function() { setView('services'); }}>查看详情 →</button>
            </div>
            <div className="df-admin-breakdown">
              {services.slice(0, 5).map(function(item) {
                return (
                  <div className="df-admin-breakrow" key={item.name}>
                    <div className="df-admin-breaktop"><span>{item.name}</span><AdminStatusBadge status={item.probing ? 'active' : (item.connected ? 'done' : 'failed')} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </>
    );
  };

  var renderTasks = function() {
    return (
      <>
        <div className="df-admin-toolbar">
          <div className="df-admin-search"><I.search size={13} /><input className="df-admin-control" value={taskFilters.search} placeholder="搜索任务 ID、用户、模型或内容"
            onChange={function(e) { setTaskFilter('search', e.target.value); }} /></div>
          <select className="df-admin-control" value={taskFilters.taskType} onChange={function(e) { setTaskFilter('taskType', e.target.value); }}>
            <option value="">全部业务</option><option value="ai_image">AI 生图</option><option value="agent_image">旧版 Agent 生图</option><option value="compose">模板合成</option><option value="special">特殊品</option><option value="ps_expand">Loom AI 扩图</option>
          </select>
          <select className="df-admin-control" value={taskFilters.status} onChange={function(e) { setTaskFilter('status', e.target.value); }}>
            <option value="">全部状态</option><option value="active">进行中</option><option value="done">已完成</option><option value="failed">失败</option><option value="cancelled">已取消</option>
          </select>
          <select className="df-admin-control" value={taskFilters.userId} onChange={function(e) { setTaskFilter('userId', e.target.value); }}>
            <option value="">全部用户</option>{users.map(function(item) { return <option value={item.id} key={item.id}>{adminUserLabel(item)}</option>; })}
          </select>
          <select className="df-admin-control" value={taskFilters.provider} onChange={function(e) { setTaskFilter('provider', e.target.value); }}>
            <option value="">全部渠道</option><option value="apimart">默认线路</option><option value="sub2api">订阅线路</option><option value="wokey">Wokey 线路</option><option value="adobe2api">Adobe 线路</option><option value="bfl">BFL 线路</option><option value="penpot">Penpot</option><option value="local">本地处理</option><option value="ps_expand">Photoshop 原生扩图</option>
          </select>
          <select className="df-admin-control" value={taskFilters.reference} onChange={function(e) { setTaskFilter('reference', e.target.value); }}>
            <option value="">参考图不限</option><option value="yes">使用参考图</option><option value="no">未用参考图</option>
          </select>
          <select className="df-admin-control" value={taskFilters.source} onChange={function(e) { setTaskFilter('source', e.target.value); }}>
            <option value="">全部来源</option><option value="agent">Agent 模式</option><option value="normal">普通入口</option>
          </select>
          {taskFilters.skill ? (
            <button className="df-admin-control" title="清除技能筛选" onClick={function() { setTaskFilter('skill', ''); }}>技能：{taskFilters.skill} <I.close size={11} /></button>
          ) : null}
          <span className="df-admin-pageinfo">{loading && !tasks.length ? '加载中…' : '共 ' + taskTotal + ' 条'}</span>
          <button className="df-admin-control df-admin-pagebutton" disabled={!taskOffset} onClick={function() { setTaskOffset(Math.max(0, taskOffset - 50)); }}>‹</button>
          <button className="df-admin-control df-admin-pagebutton" disabled={taskOffset + 50 >= taskTotal} onClick={function() { setTaskOffset(taskOffset + 50); }}>›</button>
        </div>
        <div className="df-admin-card">
          {tasks.length ? (
            <div className="df-admin-tablewrap"><table className="df-admin-table">
              <thead><tr><th>状态</th><th>业务</th><th>任务 ID</th><th>用户</th><th>模型 / 内容</th><th>渠道</th><th>参考图</th><th>进度</th><th>创建时间</th></tr></thead>
              <tbody>{tasks.map(function(item) {
                return (
                  <tr className="is-clickable" key={item.task_type + ':' + item.id} onClick={function() { setSelectedTask(item); }}>
                    <td><AdminStatusBadge status={item.status} /></td>
                    <td className="df-admin-nowrap">{ADMIN_TASK_TYPES[item.task_type] || item.task_type}{item.source === 'agent' ? <span className="df-admin-sourcetag">Agent</span> : null}</td>
                    <td className="df-admin-mono">{String(item.id).slice(0, 12)}</td>
                    <td className="df-admin-nowrap">{adminUserLabel(item)}</td>
                    <td><div>{item.model || '-'}</div><div className="df-admin-ellipsis df-admin-faint">{item.summary || item.error || '-'}</div></td>
                    <td>{adminProviderLabel(item.provider)}</td>
                    <td>{item.has_reference ? (item.reference_count == null ? '有' : item.reference_count + ' 张') : '无'}</td>
                    <td>{Number(item.progress || 0)}%</td>
                    <td className="df-admin-muted">{adminFormatTime(item.created_at, true)}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          ) : <AdminEmpty text={loading ? '正在加载任务…' : '没有匹配的任务'} />}
        </div>
      </>
    );
  };

  var renderServices = function() {
    if (!health) return <AdminEmpty text={loading ? '正在探测服务状态…' : '服务状态暂不可用'} />;
    return (
      <>
        <div className="df-admin-servicegrid">
          {services.map(function(item) { return <AdminServiceCard key={item.name} {...item} />; })}
        </div>
        <section className="df-admin-card df-admin-section">
          <div className="df-admin-cardhead">
            <span className="df-admin-cardtitle">订阅线路探测记录</span>
            <span className="df-admin-cardmeta">最近 48 次 · 每小时真实生图</span>
          </div>
          {serviceProbes.length ? (
            <div className="df-admin-probelist">
              {serviceProbes.map(function(item) {
                var result = item.result || {};
                var imageUrl = result.image_url || '';
                var scheduledLabel = String(item.scheduled_slot || '').slice(5, 16).replace('T', ' ');
                return (
                  <article className="df-admin-probe" key={item.id || item.scheduled_slot}>
                    <span className={'df-admin-probedot is-' + item.status} title={adminStatusText(item.status)} />
                    <div>
                      <div className="df-admin-probetime">{adminFormatTime(item.created_at, true)} · {adminStatusText(item.status)}</div>
                      {item.error ? <div className="df-admin-probeerror" title={item.error}>{item.error}</div> : null}
                    </div>
                    <span className="df-admin-probemeta df-admin-probecompleted">
                      {item.completed_at ? adminFormatTime(item.completed_at, true) : '等待完成'}
                    </span>
                    <span className="df-admin-probemeta">
                      {item.latency_ms != null ? (Number(item.latency_ms) / 1000).toFixed(1) + ' 秒' : '—'}
                    </span>
                    {imageUrl
                      ? <a className="df-admin-probethumb" href={imageUrl} target="_blank" rel="noreferrer" title="查看测试结果">
                          <img src={imageUrl} alt={'订阅线路探测 ' + scheduledLabel} loading="lazy" />
                        </a>
                      : <span className="df-admin-probenoimage" title={item.status === 'running' ? '正在生成测试图' : '没有返回图片'} />}
                  </article>
                );
              })}
            </div>
          ) : <AdminEmpty text="暂无订阅线路探测记录" />}
        </section>
        <div className="df-admin-card df-admin-section">
          <div className="df-admin-cardhead"><span className="df-admin-cardtitle">运行说明</span></div>
          <div style={{ padding: 16, color: 'var(--admin-muted)', fontSize: 11, lineHeight: 1.8 }}>
            基础服务会在刷新时执行实时探测。订阅生图线路在每日 09:00 至 21:00 每小时提交一次真实生图任务，
            只有成功生成并取回图片才会标记为可用；探测结果不会计入用户任务与业务统计。
          </div>
        </div>
      </>
    );
  };

  var renderSkills = function() {
    return (
      <div className="df-admin-card">
        {skills.length ? (
          <div className="df-admin-tablewrap"><table className="df-admin-table">
            <thead><tr><th>用户</th><th>技能</th><th>文件</th><th>上传提示</th><th>使用</th><th>最近使用</th><th>上传时间</th></tr></thead>
            <tbody>{skills.map(function(item) {
              var usage = item.usage || {};
              var account = users.find(function(u) { return u.id === item.user_id; });
              var hints = (item.warnings || []).length;
              return (
                <tr className="is-clickable" key={item.user_id + ':' + item.name} onClick={function() { setSelectedSkill(Object.assign({}, item, account ? { display_name: account.display_name, username: account.username } : {})); }}>
                  <td>{adminUserLabel(account || item)}</td>
                  <td><div>{item.title || item.name}</div><div className="df-admin-ellipsis df-admin-faint">{item.description || item.name}</div></td>
                  <td className="df-admin-muted">{item.file_count} 个 · {adminFormatBytes(item.total_bytes)}</td>
                  <td>{hints ? <span style={{ color: '#bd741d' }}>{hints} 条</span> : <span className="df-admin-faint">无</span>}</td>
                  <td>{usage.total || 0} 次{usage.failed ? <span style={{ color: '#d64545' }}> · 失败 {usage.failed}</span> : null}</td>
                  <td className="df-admin-muted">{usage.last_used_at ? adminFormatTime(usage.last_used_at, true) : '未使用'}</td>
                  <td className="df-admin-muted">{adminFormatTime(item.uploaded_at, true)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <AdminEmpty text={loading ? '正在加载用户技能…' : '还没有用户上传技能'} />}
      </div>
    );
  };

  var renderMemories = function() {
    return (
      <div className="df-admin-card">
        {memories.length ? (
          <div className="df-admin-tablewrap"><table className="df-admin-table">
            <thead><tr><th>用户</th><th>类型</th><th>内容</th><th>来源会话</th><th>更新时间</th></tr></thead>
            <tbody>{memories.map(function(item) {
              var account = users.find(function(u) { return u.id === item.user_id; });
              return (
                <tr key={item.user_id + ':' + item.id}>
                  <td>{adminUserLabel(account || item)}</td>
                  <td className="df-admin-muted">{item.kind === 'fact' ? '信息' : '偏好'}</td>
                  <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{item.content}</td>
                  <td className="df-admin-faint mono">{item.source_session ? item.source_session.slice(0, 8) : '手动'}</td>
                  <td className="df-admin-muted">{adminFormatTime(item.updated_at, true)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <AdminEmpty text={loading ? '正在加载用户记忆…' : '还没有用户记忆'} />}
      </div>
    );
  };

  var renderAudit = function() {
    return (
      <>
        <div className="df-admin-toolbar">
          <select className="df-admin-control" value={operationFilters.userId} onChange={function(e) { setOperationOffset(0); setOperationFilters(Object.assign({}, operationFilters, { userId: e.target.value })); }}>
            <option value="">全部用户</option>{users.map(function(item) { return <option value={item.id} key={item.id}>{adminUserLabel(item)}</option>; })}
          </select>
          <select className="df-admin-control" value={operationFilters.action} onChange={function(e) { setOperationOffset(0); setOperationFilters(Object.assign({}, operationFilters, { action: e.target.value })); }}>
            <option value="">全部操作</option>{Object.keys(ADMIN_ACTIONS).map(function(key) { return <option value={key} key={key}>{ADMIN_ACTIONS[key][0]}</option>; })}
          </select>
          <span className="df-admin-pageinfo">{loading && !operations.length ? '加载中…' : '共 ' + operationTotal + ' 条'}</span>
          <button className="df-admin-control df-admin-pagebutton" disabled={!operationOffset} onClick={function() { setOperationOffset(Math.max(0, operationOffset - 100)); }}>‹</button>
          <button className="df-admin-control df-admin-pagebutton" disabled={operationOffset + 100 >= operationTotal} onClick={function() { setOperationOffset(operationOffset + 100); }}>›</button>
        </div>
        <div className="df-admin-card">
          {operations.length ? <div className="df-admin-tablewrap"><table className="df-admin-table">
            <thead><tr><th>时间</th><th>用户</th><th>操作</th><th>详情</th><th>上下文</th></tr></thead>
            <tbody>{operations.map(function(item) {
              var meta = adminActionMeta(item.action);
              var expanded = !!expandedOperations[item.id];
              return (
                <React.Fragment key={item.id}>
                  <tr>
                    <td className="df-admin-muted">{adminFormatTime(item.created_at, true)}</td>
                    <td>{adminUserLabel(item)}</td>
                    <td><span style={{ color: meta[1] }}>{meta[0]}</span></td>
                    <td className="df-admin-ellipsis df-admin-muted">{item.detail || '-'}</td>
                    <td>{item.payload ? <button className="df-admin-linkbutton" onClick={function() { setExpandedOperations(function(prev) { var next = Object.assign({}, prev); next[item.id] = !next[item.id]; return next; }); }}>{expanded ? '收起' : '查看 JSON'}</button> : '-'}</td>
                  </tr>
                  {expanded ? <tr><td colSpan="5"><div className="df-admin-code">{(function() { try { return JSON.stringify(JSON.parse(item.payload), null, 2); } catch (e) { return item.payload; } })()}</div></td></tr> : null}
                </React.Fragment>
              );
            })}</tbody>
          </table></div> : <AdminEmpty text={loading ? '正在加载日志…' : '暂无操作记录'} />}
        </div>
      </>
    );
  };

  var formatCostAmount = function(usdVal) {
    var val = Number(usdVal || 0);
    var rate = (costCenter && costCenter.usd_to_cny) || 7.2;
    if (costFilters.currency === 'CNY') {
      var cny = val * rate;
      if (cny > 0 && cny < 0.05) {
        return '¥' + cny.toFixed(3);
      }
      return '¥' + cny.toFixed(2);
    }
    return '$' + val.toFixed(4).replace(/0+$/, '').replace(/\.$/, '.00');
  };

  var formatCompactTokens = function(n) {
    var num = Number(n || 0);
    if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return String(num);
  };

  var renderCostCenter = function() {
    if (!costCenter) return <AdminEmpty text={loading ? '正在加载成本中心数据…' : '成本中心数据暂不可用'} />;
    var cs = costCenter.summary || {};
    var timeline = costCenter.timeline || [];
    var byMember = costCenter.by_member || [];
    var byModel = costCenter.by_model || [];
    var opts = costCenter.filter_options || {};
    var maxBucketCost = timeline.reduce(function(acc, item) { return Math.max(acc, Number(item.total_cost || 0)); }, 0) || 1;
    var setCostFilter = function(key, value) {
      setCostFilters(function(prev) { return Object.assign({}, prev, { [key]: value }); });
    };

    return (
      <>
        <div className="df-admin-toolbar">
          <select className="df-admin-control" value={costFilters.hours} onChange={function(e) { setCostFilter('hours', Number(e.target.value)); }}>
            <option value="24">今天</option>
            <option value="168">最近 7 天</option>
            <option value="720">最近 30 天</option>
            <option value="0">所有时间</option>
          </select>
          <select className="df-admin-control" value={costFilters.granularity} onChange={function(e) { setCostFilter('granularity', e.target.value); }}>
            <option value="day">按天统计</option>
            <option value="week">按周统计</option>
            <option value="month">按月统计</option>
          </select>
          <select className="df-admin-control" value={costFilters.category} onChange={function(e) { setCostFilter('category', e.target.value); }}>
            <option value="all">全部类型</option>
            <option value="image">仅 AI 生图</option>
            <option value="llm">仅 Agent 对话</option>
          </select>
          <select className="df-admin-control" value={costFilters.userId} onChange={function(e) { setCostFilter('userId', e.target.value); }}>
            <option value="">全部成员</option>
            {(opts.members || []).map(function(m) {
              return <option key={m.user_id} value={m.user_id}>{m.display_name || m.username || m.user_id}</option>;
            })}
          </select>
          <select className="df-admin-control" value={costFilters.model} onChange={function(e) { setCostFilter('model', e.target.value); }}>
            <option value="">全部模型</option>
            {(opts.models || []).map(function(m) {
              return <option key={m} value={m}>{m}</option>;
            })}
          </select>
          <select className="df-admin-control" value={costFilters.costMode} onChange={function(e) { setCostFilter('costMode', e.target.value); }}>
            <option value="estimated">预估费用</option>
            <option value="actual">实际费用</option>
          </select>
          <select className="df-admin-control" value={costFilters.currency} onChange={function(e) { setCostFilter('currency', e.target.value); }}>
            <option value="CNY">人民币 (CNY · 1:{costCenter.usd_to_cny || 7.2} 折算)</option>
            <option value="USD">美元 (USD)</option>
          </select>
          <label className="df-admin-control" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', boxSizing: 'border-box' }}>
            <input type="checkbox" checked={!!costFilters.includeTest} onChange={function(e) { setCostFilter('includeTest', e.target.checked); }} />
            <span>含测试账号</span>
          </label>
          <button
            className="df-admin-control"
            style={pricingOpen ? { marginLeft: 'auto', background: '#262925', color: '#fff', borderColor: '#262925' } : { marginLeft: 'auto' }}
            onClick={function() { setPricingOpen(function(v) { return !v; }); }}
          >
            {pricingOpen ? '收起模型价格配置' : '模型价格登记与同步'}
          </button>
        </div>

        {pricingOpen ? (
          <section className="df-admin-card" style={{ marginBottom: 10 }}>
            <div className="df-admin-cardhead">
              <div className="df-admin-cardtitle">模型价格登记与数据库同步</div>
              <div className="df-admin-cardmeta">上游未返回真实账单时按此处单价计算；保存后同步重算非上游直出历史记录（USD）</div>
              {pricingNotice ? <span style={{ marginLeft: 'auto', fontSize: 11, color: '#157a4e', fontWeight: 600 }}>{pricingNotice}</span> : null}
            </div>

            <form onSubmit={handleAddNewPricing} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '12px 16px', background: '#fafaf8', borderBottom: '1px solid var(--admin-line)' }}>
              <select className="df-admin-control" style={{ boxSizing: 'border-box' }} value={newPricing.category} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { category: e.target.value })); }}>
                <option value="image">AI 生图（按次）</option>
                <option value="llm">Agent 对话（按 1M Token）</option>
              </select>
              <input
                className="df-admin-control"
                style={{ width: 190, boxSizing: 'border-box' }}
                placeholder="模型名称，如 gpt-image-2.6"
                value={newPricing.model_key}
                onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { model_key: e.target.value })); }}
              />
              {newPricing.category === 'image' ? (
                <>
                  <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 82, boxSizing: 'border-box' }} placeholder="1K ($)" title="1K 单价 ($)" value={newPricing.price_1k} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { price_1k: e.target.value })); }} />
                  <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 82, boxSizing: 'border-box' }} placeholder="1.5K ($)" title="1.5K 单价 ($)" value={newPricing.price_1_5k} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { price_1_5k: e.target.value })); }} />
                  <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 82, boxSizing: 'border-box' }} placeholder="2K ($)" title="2K 单价 ($)" value={newPricing.price_2k} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { price_2k: e.target.value })); }} />
                  <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 82, boxSizing: 'border-box' }} placeholder="4K ($)" title="4K 单价 ($)" value={newPricing.price_4k} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { price_4k: e.target.value })); }} />
                  <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 82, boxSizing: 'border-box' }} placeholder="8K ($)" title="8K 单价 ($)（可选）" value={newPricing.price_8k} onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { price_8k: e.target.value })); }} />
                </>
              ) : (
                <>
                  <input
                    className="df-admin-control"
                    type="number"
                    step="0.01"
                    min="0"
                    style={{ width: 110, boxSizing: 'border-box' }}
                    placeholder="输入 $/1M"
                    value={newPricing.input_per_1m}
                    onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { input_per_1m: e.target.value })); }}
                  />
                  <input
                    className="df-admin-control"
                    type="number"
                    step="0.01"
                    min="0"
                    style={{ width: 110, boxSizing: 'border-box' }}
                    placeholder="输出 $/1M"
                    value={newPricing.output_per_1m}
                    onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { output_per_1m: e.target.value })); }}
                  />
                </>
              )}
              <input
                className="df-admin-control"
                style={{ minWidth: 140, flex: 1, boxSizing: 'border-box' }}
                placeholder="备注（可选）"
                value={newPricing.note}
                onChange={function(e) { setNewPricing(Object.assign({}, newPricing, { note: e.target.value })); }}
              />
              <button className="df-admin-control" type="submit" disabled={pricingSavingKey === '__new__' || !String(newPricing.model_key || '').trim()} style={{ background: '#262925', color: '#fff', borderColor: '#262925', boxSizing: 'border-box' }}>
                {pricingSavingKey === '__new__' ? '保存中…' : '登记并同步'}
              </button>
            </form>

            <div className="df-admin-tablewrap">
              <table className="df-admin-table">
                <thead>
                  <tr>
                    <th>模型</th>
                    <th>类型</th>
                    <th>状态</th>
                    <th>单价设置 (USD · 1K / 1.5K / 2K / 4K / 8K 或 Token)</th>
                    <th>备注</th>
                    <th>最近更新</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {pricingItems.map(function(it) {
                    var k = it.category + ':' + it.model_key;
                    var draft = pricingEdits[k] || {};
                    var setDraft = function(field, val) {
                      setPricingEdits(function(prev) {
                        var next = Object.assign({}, prev);
                        next[k] = Object.assign({}, next[k] || {}, { [field]: val });
                        return next;
                      });
                    };
                    return (
                      <tr key={k}>
                        <td className="df-admin-nowrap" style={{ fontWeight: 600 }}>{it.model_key}</td>
                        <td className="df-admin-nowrap">{it.category === 'llm' ? 'Agent 对话' : 'AI 生图'}</td>
                        <td className="df-admin-nowrap">
                          {it.registered
                            ? <span className="df-admin-status is-success">已登记</span>
                            : <span className="df-admin-status is-active">未登记</span>}
                        </td>
                        <td>
                          {it.category === 'llm' ? (
                            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', verticalAlign: 'middle' }}>
                              <span className="df-admin-muted">入</span>
                              <input className="df-admin-control" type="number" step="0.01" min="0" style={{ width: 76, height: 28, boxSizing: 'border-box' }} value={draft.input_per_1m || ''} onChange={function(e) { setDraft('input_per_1m', e.target.value); }} />
                              <span className="df-admin-muted">出</span>
                              <input className="df-admin-control" type="number" step="0.01" min="0" style={{ width: 76, height: 28, boxSizing: 'border-box' }} value={draft.output_per_1m || ''} onChange={function(e) { setDraft('output_per_1m', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>$/1M</span>
                            </div>
                          ) : (
                            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', verticalAlign: 'middle', flexWrap: 'wrap' }}>
                              <span className="df-admin-muted" style={{ fontSize: 10 }}>1K</span>
                              <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 68, height: 28, boxSizing: 'border-box' }} value={draft.price_1k || ''} onChange={function(e) { setDraft('price_1k', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10 }}>1.5K</span>
                              <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 68, height: 28, boxSizing: 'border-box' }} value={draft.price_1_5k || ''} onChange={function(e) { setDraft('price_1_5k', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10 }}>2K</span>
                              <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 68, height: 28, boxSizing: 'border-box' }} value={draft.price_2k || ''} onChange={function(e) { setDraft('price_2k', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10 }}>4K</span>
                              <input className="df-admin-control" type="number" step="0.0001" min="0" style={{ width: 68, height: 28, boxSizing: 'border-box' }} value={draft.price_4k || ''} onChange={function(e) { setDraft('price_4k', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10 }}>8K</span>
                              <input className="df-admin-control" type="number" step="0.0001" min="0" placeholder="-" style={{ width: 68, height: 28, boxSizing: 'border-box' }} value={draft.price_8k || ''} onChange={function(e) { setDraft('price_8k', e.target.value); }} />
                              <span className="df-admin-muted" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>$/次</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <input className="df-admin-control" style={{ width: 160, height: 28, boxSizing: 'border-box' }} value={draft.note || ''} onChange={function(e) { setDraft('note', e.target.value); }} />
                        </td>
                        <td className="df-admin-muted df-admin-nowrap" style={{ fontSize: 11 }}>
                          {it.updated_at ? (it.updated_by || '-') + ' · ' + adminFormatTime(it.updated_at, false) : '-'}
                        </td>
                        <td className="df-admin-nowrap">
                          <button className="df-admin-linkbutton" disabled={pricingSavingKey === k} onClick={function() { handleSavePricing(it); }}>
                            {pricingSavingKey === k ? '同步中…' : '保存并同步'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="df-admin-metrics">
          <div className="df-admin-metric" style={{ '--metric-color': '#2563eb' }}>
            <div className="df-admin-metrichead"><span>总费用 ({costFilters.currency === 'CNY' ? 'CNY · 1:' + (costCenter.usd_to_cny || 7.2) + ' 折算' : 'USD'})</span><span className="df-admin-metricdot" /></div>
            <div className="df-admin-metricvalue">{formatCostAmount(cs.total_cost)}</div>
            <div className="df-admin-metricfoot">
              真实账单 <strong>{cs.upstream_cost_count || 0}</strong> 笔 · 估算 <strong>{cs.estimated_cost_count || 0}</strong> 笔
            </div>
          </div>
          <div className="df-admin-metric" style={{ '--metric-color': '#188656' }}>
            <div className="df-admin-metrichead"><span>总调用次数</span><span className="df-admin-metricdot" /></div>
            <div className="df-admin-metricvalue">{cs.total_calls || 0}</div>
            <div className="df-admin-metricfoot">
              生图 <strong>{cs.image_calls || 0}</strong> ({formatCostAmount(cs.image_cost)}) · 对话 <strong>{cs.llm_calls || 0}</strong> ({formatCostAmount(cs.llm_cost)})
            </div>
          </div>
          <div className="df-admin-metric" style={{ '--metric-color': '#5f6fe8' }}>
            <div className="df-admin-metrichead"><span>Token 总消耗</span><span className="df-admin-metricdot" /></div>
            <div className="df-admin-metricvalue">{formatCompactTokens(cs.total_tokens || 0)}</div>
            <div className="df-admin-metricfoot">
              输入 <strong>{formatCompactTokens(cs.input_tokens || 0)}</strong> · 输出 <strong>{formatCompactTokens(cs.output_tokens || 0)}</strong>
            </div>
          </div>
          <div className="df-admin-metric" style={{ '--metric-color': '#bd741d' }}>
            <div className="df-admin-metrichead"><span>活跃成员 / 模型</span><span className="df-admin-metricdot" /></div>
            <div className="df-admin-metricvalue">{cs.active_members || 0} / {cs.active_models || 0}</div>
            <div className="df-admin-metricfoot">
              单次均价 <strong>{cs.avg_cost_per_call != null ? formatCostAmount(cs.avg_cost_per_call) : '-'}</strong>
            </div>
          </div>
        </section>

        <section className="df-admin-card df-admin-section">
          <div className="df-admin-cardhead">
            <div className="df-admin-cardtitle">时间维度费用趋势</div>
            <div className="df-admin-cardmeta">按{costFilters.granularity === 'month' ? '月' : (costFilters.granularity === 'week' ? '周' : '天')}聚合 · 共 {timeline.length} 个周期</div>
            <div className="df-admin-legend" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--admin-muted)' }}>
              <span className="is-ai"><i />AI 生图</span>
              <span className="is-agent"><i />Agent 对话</span>
            </div>
          </div>
          {timeline.length ? (
            <div className="df-admin-chart" style={{ overflowX: 'auto' }}>
              {timeline.map(function(item) {
                var totalPct = Number(item.total_cost || 0) > 0
                  ? Math.max(4, Math.round((Number(item.total_cost || 0) / maxBucketCost) * 100))
                  : 0;
                var imgPct = item.total_cost > 0 ? Math.round((Number(item.image_cost || 0) / item.total_cost) * totalPct) : 0;
                var llmPct = Math.max(0, totalPct - imgPct);
                var tip = item.bucket + ' · 总计 ' + formatCostAmount(item.total_cost) + '（生图 ' + item.image_calls + ' 次 / 对话 ' + item.llm_calls + ' 次）';
                return (
                  <div className="df-admin-baritem" key={item.bucket} title={tip} style={{ minWidth: 34 }}>
                    <div className="df-admin-barlabel" style={{ fontSize: 10, color: 'var(--admin-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCostAmount(item.total_cost)}
                    </div>
                    <div className="df-admin-bartrack">
                      {llmPct > 0 ? <div className="df-admin-bar is-agent" style={{ height: llmPct + '%' }} /> : null}
                      {imgPct > 0 ? <div className="df-admin-bar is-ai" style={{ height: imgPct + '%' }} /> : null}
                    </div>
                    <div className="df-admin-barlabel">{item.label}</div>
                  </div>
                );
              })}
            </div>
          ) : <AdminEmpty text="当前时间范围内暂无调用记录" />}
        </section>

        <section className="df-admin-card df-admin-section">
          <div className="df-admin-cardhead">
            <div className="df-admin-cardtitle">模型维度明细</div>
            <div className="df-admin-cardmeta">共 {byModel.length} 个模型</div>
          </div>
          {byModel.length ? (
            <div className="df-admin-tablewrap">
              <table className="df-admin-table">
                <thead>
                  <tr>
                    <th>模型</th>
                    <th>类型</th>
                    <th>线路 / Provider</th>
                    <th>调用次数</th>
                    <th>Token 消耗</th>
                    <th>单次均价</th>
                    <th>总费用</th>
                    <th>费用占比</th>
                  </tr>
                </thead>
                <tbody>
                  {byModel.map(function(m) {
                    return (
                      <tr key={m.category + ':' + m.model}>
                        <td className="df-admin-nowrap" style={{ fontWeight: 600 }}>{m.model}</td>
                        <td className="df-admin-nowrap">{m.category === 'image' ? 'AI 生图' : 'Agent 对话'}</td>
                        <td className="df-admin-muted">{m.provider || '-'}</td>
                        <td className="df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{m.calls}</td>
                        <td className="df-admin-muted df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCompactTokens(m.total_tokens)}</td>
                        <td className="df-admin-muted df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCostAmount(m.avg_cost)}</td>
                        <td className="df-admin-nowrap" style={{ fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{formatCostAmount(m.total_cost)}</td>
                        <td style={{ minWidth: 120 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ flex: 1, height: 5, borderRadius: 99, background: '#eeefeb', overflow: 'hidden' }}>
                              <div style={{ width: Math.min(100, m.share_pct || 0) + '%', height: '100%', background: '#262925' }} />
                            </div>
                            <span className="df-admin-muted" style={{ fontSize: 11, width: 40, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{m.share_pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <AdminEmpty text="暂无模型消费记录" />}
        </section>

        <section className="df-admin-card df-admin-section">
          <div className="df-admin-cardhead">
            <div className="df-admin-cardtitle">成员维度统计</div>
            <div className="df-admin-cardmeta">共 {byMember.length} 位成员</div>
          </div>
          {byMember.length ? (
            <div className="df-admin-tablewrap">
              <table className="df-admin-table">
                <thead>
                  <tr>
                    <th>成员</th>
                    <th>总调用 (生图 / 对话)</th>
                    <th>Token 消耗</th>
                    <th>主力模型</th>
                    <th>总费用</th>
                    <th>占比</th>
                    <th>模型拆分</th>
                  </tr>
                </thead>
                <tbody>
                  {byMember.map(function(u) {
                    var expanded = !!expandedMemberCost[u.user_id];
                    return (
                      <React.Fragment key={u.user_id}>
                        <tr>
                          <td className="df-admin-nowrap" style={{ fontWeight: 600 }}>{u.display_name || u.username || u.user_id}</td>
                          <td className="df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{u.total_calls} <span className="df-admin-muted">({u.image_calls} / {u.llm_calls})</span></td>
                          <td className="df-admin-muted df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCompactTokens(u.total_tokens)}</td>
                          <td className="df-admin-muted df-admin-nowrap">{u.top_model || '-'}</td>
                          <td className="df-admin-nowrap" style={{ fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{formatCostAmount(u.total_cost)}</td>
                          <td className="df-admin-muted df-admin-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{u.share_pct}%</td>
                          <td className="df-admin-nowrap">
                            <button className="df-admin-linkbutton" onClick={function() {
                              setExpandedMemberCost(function(prev) {
                                var next = Object.assign({}, prev);
                                next[u.user_id] = !next[u.user_id];
                                return next;
                              });
                            }}>{expanded ? '收起' : '查看明细 (' + (u.models || []).length + ')'}</button>
                          </td>
                        </tr>
                        {expanded ? (
                          <tr>
                            <td colSpan="7" style={{ background: '#fafaf8', padding: '10px 16px' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {(u.models || []).map(function(mm) {
                                  return (
                                    <span key={mm.category + ':' + mm.model} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 6, border: '1px solid var(--admin-line)', background: '#fff', fontSize: 11 }}>
                                      <strong>{mm.model}</strong>
                                      <span className="df-admin-muted">· {mm.category === 'image' ? '生图' : '对话'} {mm.calls} 次 · {formatCompactTokens(mm.total_tokens)} tok ·</span>
                                      <strong>{formatCostAmount(mm.cost)}</strong>
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <AdminEmpty text="暂无成员消费记录" />}
        </section>
      </>
    );
  };

  return (
    <div className="df-admin">
      <style>{ADMIN_CSS}</style>
      <aside className="df-admin-sidebar">
        <div className="df-admin-brand">
          <div className="df-admin-brandmark"><I.logo size={15} style={{ width: 30, height: 30, borderRadius: 8 }} /></div>
          <div className="df-admin-brandname">XLJ Studio</div>
          <div className="df-admin-brandmeta">Operations</div>
        </div>
        <div className="df-admin-navlabel">Workspace</div>
        <nav className="df-admin-nav">
          {navItems.map(function(item) {
            var NavIcon = item[2];
            return <button key={item[0]} className={'df-admin-navbutton ' + (view === item[0] ? 'is-active' : '')} onClick={function() { setView(item[0]); }}><NavIcon size={14} /><span>{item[1]}</span></button>;
          })}
        </nav>
        <div className="df-admin-sidebarfoot">
          <div className="df-admin-userline">
            <span className="df-admin-avatar">{String(adminUserLabel(currentAdminUser)).slice(0, 1).toUpperCase()}</span>
            <div><div className="df-admin-username">{adminUserLabel(currentAdminUser)}</div><div className="df-admin-role">Administrator</div></div>
          </div>
          <button className="df-admin-back" onClick={onBack} title="返回工作台"><I.arrowRight size={12} style={{ transform: 'rotate(180deg)' }} /><span>返回工作台</span></button>
        </div>
      </aside>
      <main className="df-admin-main">
        <header className="df-admin-header">
          <div><div className="df-admin-title">{viewTitles[view][0]}</div><div className="df-admin-subtitle">{viewTitles[view][1]}</div></div>
          <div className="df-admin-headtools">
            {view === 'overview' ? (
              <select className="df-admin-control" value={rangeHours} onChange={function(e) { setRangeHours(Number(e.target.value)); }}>
                <option value="24">今天</option><option value="168">最近 7 天</option><option value="720">最近 30 天</option><option value="0">所有时间</option>
              </select>
            ) : null}
            {updatedAt ? <span className="df-admin-updated">更新于 {new Date(updatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span> : null}
            <button className="df-admin-control" onClick={doRefresh} disabled={loading}><I.refresh size={12} />刷新</button>
          </div>
        </header>
        <div className="df-admin-scroll">
          <div className="df-admin-content">
            {error ? <div className="df-admin-error">{error}</div> : null}
            {view === 'overview' ? renderOverview() : null}
            {view === 'cost' ? renderCostCenter() : null}
            {view === 'tasks' ? renderTasks() : null}
            {view === 'services' ? renderServices() : null}
            {view === 'users' ? <AdminUserManagement currentUser={user} users={users} psExpandClients={psExpandClients} onReload={function() { return loadUsers(showTestUsers); }} showTestUsers={showTestUsers} onToggleShowTest={handleToggleShowTestUsers} /> : null}
            {view === 'skills' ? renderSkills() : null}
            {view === 'memories' ? renderMemories() : null}
            {view === 'audit' ? renderAudit() : null}
          </div>
        </div>
      </main>
      <AdminSkillDrawer skill={selectedSkill} detail={skillDetail} loading={skillDetailLoading} error={skillDetailError}
        onClose={function() { setSelectedSkill(null); }}
        onShowTasks={function(item) {
          setSelectedSkill(null);
          setTaskOffset(0);
          setTaskFilters(Object.assign({}, taskFilters, { userId: item.user_id, skill: item.name }));
          setView('tasks');
        }} />
      <AdminTaskDrawer task={selectedTask} detail={taskDetail} loading={taskDetailLoading} error={taskDetailError} onClose={function() { setSelectedTask(null); }} />
    </div>
  );
}

window.AdminPage = AdminPage;
