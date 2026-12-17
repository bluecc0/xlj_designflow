// src/Icons.jsx
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// Minimal stroke icon set
const Icon = ({
  d,
  size = 14,
  stroke = 1.5,
  fill = 'none',
  children,
  style
}) => /*#__PURE__*/React.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: fill,
  stroke: "currentColor",
  strokeWidth: stroke,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  style: style
}, d ? /*#__PURE__*/React.createElement("path", {
  d: d
}) : children);
const I = {
  search: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m20 20-3.5-3.5"
  })),
  plus: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M12 5v14M5 12h14"
  }, p)),
  arrowRight: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M5 12h14m-6-6 6 6-6 6"
  }, p)),
  arrowUp: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M12 19V5m-7 7 7-7 7 7"
  }, p)),
  paperclip: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M21 11.5 12.5 20a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2L9.9 17.4a1.8 1.8 0 0 1-2.6-2.6L15 7"
  }, p)),
  image: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "4",
    width: "18",
    height: "16",
    rx: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "9",
    cy: "10",
    r: "1.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m3 17 5-5 5 5 3-3 5 5"
  })),
  sparkles: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"
  })),
  wand: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M15 4V2m0 14v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9m-1.8-3.8L12 7"
  }, p)),
  logo: p => /*#__PURE__*/React.createElement("span", _extends({}, p, {
    style: Object.assign({
      display: 'inline-grid',
      placeItems: 'center',
      color: 'white',
      background: 'linear-gradient(135deg, var(--ink), oklch(0.3 0.08  275))',
      borderRadius: 5
    }, p.style || {})
  }), /*#__PURE__*/React.createElement("svg", {
    width: p.size || 12,
    height: p.size || 12,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"
  }))),
  close: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M6 6l12 12M18 6 6 18"
  }, p)),
  more: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "5",
    cy: "12",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "19",
    cy: "12",
    r: "1"
  })),
  grid: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "3",
    width: "7",
    height: "7",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "14",
    y: "3",
    width: "7",
    height: "7",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "14",
    width: "7",
    height: "7",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "14",
    y: "14",
    width: "7",
    height: "7",
    rx: "1"
  })),
  layers: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "m12 2 10 6-10 6L2 8l10-6Zm-10 10 10 6 10-6M2 16l10 6 10-6"
  }, p)),
  heart: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7-7.2l.5.5.5-.5a5 5 0 0 1 7 7.2Z"
  }, p)),
  download: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M12 3v12m-5-5 5 5 5-5M4 21h16"
  }, p)),
  check: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "m5 12 5 5L20 7"
  }, p)),
  refresh: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"
  }, p)),
  zap: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z"
  }, p)),
  folder: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
  }, p)),
  user: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "8",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M4 21a8 8 0 0 1 16 0"
  })),
  settings: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
  })),
  bookmark: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M19 21 12 16 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z"
  }, p)),
  film: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "3",
    width: "18",
    height: "18",
    rx: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 9h18M3 15h18M9 3v18M15 3v18"
  })),
  type: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M4 7V5h16v2M9 20h6M12 5v15"
  }, p)),
  palette: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M12 3a9 9 0 1 0 9 9c0-1-1-2-2-2h-2a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2h1a2 2 0 0 0 2-2 9 9 0 0 0-8-2Z"
  }, p), /*#__PURE__*/React.createElement("circle", {
    cx: "7.5",
    cy: "10.5",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "8.5",
    cy: "14.5",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "7.5",
    r: "1"
  })),
  dims: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M3 3v18h18M7 17V9m-4 4h4m10 0h4m-4 4V9"
  }, p)),
  play: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M6 4v16l14-8L6 4Z",
    fill: "currentColor"
  }, p)),
  stop: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "6",
    width: "12",
    height: "12",
    rx: "1.5",
    fill: "currentColor"
  })),
  bolt: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M11 3 3 14h7l-1 7 9-11h-7l1-7Z"
  }, p)),
  attach: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M21 12.8 13 21a5 5 0 0 1-7-7l8.5-8.5a3 3 0 1 1 4.2 4.2L10 18a1 1 0 1 1-1.4-1.4L15 10"
  }, p)),
  eye: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("path", {
    d: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  })),
  copy: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("rect", {
    x: "9",
    y: "9",
    width: "11",
    height: "11",
    rx: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"
  })),
  share: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "18",
    cy: "5",
    r: "3"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "6",
    cy: "12",
    r: "3"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "18",
    cy: "19",
    r: "3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"
  })),
  filter: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M3 5h18M6 12h12M10 19h4"
  }, p)),
  chevronDown: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "m6 9 6 6 6-6"
  }, p)),
  chevronRight: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "m9 6 6 6-6 6"
  }, p)),
  file: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM14 2v6h6"
  }, p)),
  dot: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3",
    fill: "currentColor"
  })),
  edit: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"
  }, p)),
  route: p => /*#__PURE__*/React.createElement(Icon, p, /*#__PURE__*/React.createElement("circle", {
    cx: "6",
    cy: "19",
    r: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "18",
    cy: "5",
    r: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 19h4.5a3.5 3.5 0 0 0 0-7h-8a3.5 3.5 0 0 1 0-7H12"
  })),
  trash: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
  }, p)),
  externalLink: p => /*#__PURE__*/React.createElement(Icon, _extends({
    d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"
  }, p))
};
window.I = I;
window.Icon = Icon;

// src/Utils.jsx
// Striped / gradient placeholder imagery. No hand-drawn illustrations.

const hashHue = s => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0;
  return Math.abs(h) % 360;
};
const Stripe = ({
  label,
  ratio = '4/5',
  tone = 'neutral',
  seed = 'x',
  tag
}) => {
  const hue = tone === 'accent' ? 275 : tone === 'warm' ? 40 : hashHue(seed);
  const light = tone === 'accent' ? 0.92 : 0.96;
  const light2 = tone === 'accent' ? 0.88 : 0.93;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      aspectRatio: ratio,
      position: 'relative',
      borderRadius: 8,
      overflow: 'hidden',
      background: `repeating-linear-gradient(135deg, oklch(${light} 0.02 ${hue}) 0 8px, oklch(${light2} 0.025 ${hue}) 8px 16px)`,
      border: '1px solid var(--line-2)'
    }
  }, label && /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      position: 'absolute',
      left: 8,
      top: 8,
      fontSize: 11,
      letterSpacing: '0.02em',
      color: `oklch(0.45 0.05 ${hue})`,
      textTransform: 'uppercase'
    }
  }, label), tag && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      right: 8,
      bottom: 8,
      fontSize: 11,
      color: `oklch(0.35 0.05 ${hue})`,
      background: 'rgba(255,255,255,0.85)',
      backdropFilter: 'blur(4px)',
      padding: '2px 6px',
      borderRadius: 4
    }
  }, tag));
};
const Swatch = ({
  color,
  label
}) => /*#__PURE__*/React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    height: 28,
    borderRadius: 6,
    background: color,
    border: '1px solid rgba(0,0,0,0.05)'
  }
}), /*#__PURE__*/React.createElement("div", {
  className: "mono",
  style: {
    fontSize: 11,
    color: 'var(--ink-3)',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, label));

// 从后端 TemplateInfo 推导显示用的 cat / ratio / tone / tag
function deriveTemplateMeta(t) {
  if (!t) return {};
  const {
    width = 400,
    height = 400,
    slots = []
  } = t;
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  const g = gcd(Math.round(width), Math.round(height)) || 1;
  const ratio = width / g + '/' + height / g;
  const productSlots = (slots || []).filter(function (s) {
    return (s.name || '').replace(/ /g, '').startsWith('slot/product_');
  });
  const uniqGroups = new Set(productSlots.map(function (s) {
    return (s.name || '').split('/')[1];
  })).size;
  return {
    ratio: ratio,
    tone: 'neutral',
    tag: uniqGroups > 0 ? uniqGroups + '格' : ratio,
    cat: 'E-commerce'
  };
}

// 统一将后端返回的扁平画板列表聚合为带 frames 的模板组
function aggregateTemplates(data) {
  if (!Array.isArray(data)) return [];
  const raw = data.map(function (t) {
    return Object.assign({}, t, deriveTemplateMeta(t));
  });
  const groupMap = {};
  const groupOrder = [];
  raw.forEach(function (t) {
    const gname = t.group_name || t.name;
    const gkey = (t.file_id || '') + ':' + gname;
    if (!groupMap[gkey]) {
      groupMap[gkey] = {
        id: t.id,
        name: gname,
        group_name: gname,
        page_id: t.page_id,
        file_id: t.file_id,
        width: t.width,
        height: t.height,
        ratio: t.ratio,
        tone: t.tone,
        tag: t.tag,
        cat: t.cat,
        slots: t.slots,
        is_special: t.is_special || false,
        is_special_full: t.is_special_full || false,
        frames: []
      };
      groupOrder.push(gkey);
    }
    groupMap[gkey].frames.push(t);
    if (t.slots && (!groupMap[gkey].slots || t.slots.length > groupMap[gkey].slots.length)) {
      groupMap[gkey].slots = t.slots;
    }
  });
  return groupOrder.map(function (gkey) {
    return groupMap[gkey];
  });
}
window.Stripe = Stripe;
window.Swatch = Swatch;
window.deriveTemplateMeta = deriveTemplateMeta;
window.aggregateTemplates = aggregateTemplates;

// src/Overlays.jsx
// Confirmation dialogs and image previews. Lightweight notifications live in feedback.js.
// Usage: window.dfToast(msg, { tone }), await window.dfConfirm({ title, message, danger }),
//        window.dfOpenLightbox({ src, downloadUrl, title, actions })
//        多张图（如整个会话或批次）：window.dfOpenLightbox({ items: [{ key, src, downloadUrl, title }], index, source })

var overlayState = {
  confirm: null,
  lightbox: null
};
var overlayListeners = [];
var lightboxLoaded = new Set(); // 已加载过的原图，切换回来时直接显示，不再经过缩略图
var lightboxOpenSeq = 0;
function setOverlayState(patch) {
  overlayState = Object.assign({}, overlayState, patch);
  overlayListeners.forEach(function (fn) {
    fn(overlayState);
  });
}
window.dfConfirm = function (opts) {
  opts = typeof opts === 'string' ? {
    message: opts
  } : opts || {};
  if (overlayState.confirm) overlayState.confirm.resolve(false);
  return new Promise(function (resolve) {
    setOverlayState({
      confirm: Object.assign({}, opts, {
        resolve: resolve
      })
    });
  });
};
window.dfOpenLightbox = function (opts) {
  if (!opts || !(opts.src || opts.items && opts.items.length)) return;
  setOverlayState({
    lightbox: Object.assign({}, opts, {
      openId: ++lightboxOpenSeq
    })
  });
};
window.dfUpdateLightboxItems = function (source, nextItems) {
  if (!source || !overlayState.lightbox || overlayState.lightbox.source !== source) return;
  if (!Array.isArray(nextItems) || !nextItems.length) return;
  setOverlayState({
    lightbox: Object.assign({}, overlayState.lightbox, {
      items: nextItems
    })
  });
};
const overlayBtn = function (primary, danger) {
  return {
    height: 32,
    padding: '0 14px',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: primary ? 600 : 400,
    border: '1px solid ' + (primary ? danger ? 'var(--danger)' : 'var(--ink)' : 'var(--line)'),
    background: primary ? danger ? 'var(--danger)' : 'var(--ink)' : 'var(--panel)',
    color: primary ? 'white' : 'var(--ink-2)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    cursor: 'pointer',
    textDecoration: 'none'
  };
};
const ConfirmDialog = ({
  confirm
}) => {
  const okRef = React.useRef(null);
  const close = React.useCallback(function (result) {
    confirm.resolve(result);
    setOverlayState({
      confirm: null
    });
  }, [confirm]);
  React.useEffect(function () {
    if (okRef.current) okRef.current.focus();
    const onKey = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [close]);
  return /*#__PURE__*/React.createElement("div", {
    onMouseDown: function (e) {
      if (e.target === e.currentTarget) close(false);
    },
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 400,
      background: 'rgba(15,23,42,0.24)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "alertdialog",
    "aria-modal": "true",
    style: {
      width: 360,
      maxWidth: 'calc(100vw - 32px)',
      borderRadius: 14,
      padding: 18,
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      boxShadow: '0 18px 50px rgba(15,23,42,0.18)',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, confirm.title || '请确认'), confirm.message && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--ink-2)',
      lineHeight: 1.6,
      whiteSpace: 'pre-line'
    }
  }, confirm.message), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 8,
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      close(false);
    },
    style: overlayBtn(false)
  }, confirm.cancelText || '取消'), /*#__PURE__*/React.createElement("button", {
    type: "button",
    ref: okRef,
    onClick: function () {
      close(true);
    },
    style: overlayBtn(true, confirm.danger)
  }, confirm.confirmText || '确定'))));
};

// 按当前预览的 openId 与图片 key 计算稳定索引：异步在前面补入较早图片时保持停留在原图
function resolveLightboxSelection(items, state, box) {
  var count = items.length;
  var clamp = function (i) {
    return Math.min(Math.max(i || 0, 0), count - 1);
  };
  if (!state || state.openId !== box.openId) {
    var initIdx = clamp(box.index);
    return {
      openId: box.openId,
      index: initIdx,
      key: items[initIdx] && items[initIdx].key
    };
  }
  if (state.key) {
    var found = items.findIndex(function (it) {
      return it && it.key === state.key;
    });
    if (found >= 0) {
      return {
        openId: box.openId,
        index: found,
        key: state.key
      };
    }
  }
  var safeIdx = clamp(state.index);
  return {
    openId: box.openId,
    index: safeIdx,
    key: items[safeIdx] && items[safeIdx].key
  };
}
const Lightbox = ({
  box,
  onInsertToCanvas,
  onUseAsReference
}) => {
  const close = function () {
    setOverlayState({
      lightbox: null
    });
  };
  const items = box.items && box.items.length ? box.items : [box];
  const count = items.length;
  const [navState, setNavState] = React.useState(function () {
    return resolveLightboxSelection(items, null, box);
  });
  const [fullState, setFullState] = React.useState({
    url: '',
    status: 'loading'
  });
  const resolved = resolveLightboxSelection(items, navState, box);
  const safeIndex = resolved.index;
  const cur = items[safeIndex];

  // 新打开预览或 items 顺序变化后，把派生出的稳定选中态同步回 navState
  React.useEffect(function () {
    if (navState.openId !== resolved.openId || navState.index !== resolved.index || navState.key !== resolved.key) {
      setNavState(resolved);
    }
  }, [navState.openId, navState.index, navState.key, resolved.openId, resolved.index, resolved.key]);
  const go = function (step) {
    if (count < 2) return;
    setNavState(function (prev) {
      var curSel = resolveLightboxSelection(items, prev, box);
      var nextIdx = (curSel.index + step + count) % count;
      return {
        openId: box.openId,
        index: nextIdx,
        key: items[nextIdx] && items[nextIdx].key
      };
    });
  };
  React.useEffect(function () {
    const onKey = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [count, items, box]);
  const touchRef = React.useRef(null);
  const onTouchStart = function (e) {
    const t = e.touches[0];
    touchRef.current = {
      x: t.clientX,
      y: t.clientY
    };
  };
  const onTouchEnd = function (e) {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - start.y)) go(dx < 0 ? 1 : -1);
  };
  const fullUrl = cur.downloadUrl || cur.src;
  // 先用传入的缩略图占位，原图加载完成后替换；原图失败则保留缩略图
  const hasPreview = !!cur.src && cur.src !== fullUrl;
  const fullStatus = fullState.url === fullUrl ? fullState.status : lightboxLoaded.has(fullUrl) ? 'loaded' : 'loading';
  const showFull = fullStatus === 'loaded' || !hasPreview;
  // 预加载前后两张原图，切换时直接显示
  React.useEffect(function () {
    if (count < 2) return;
    [safeIndex - 1, safeIndex + 1].forEach(function (i) {
      const it = items[(i + count) % count];
      const url = it.downloadUrl || it.src;
      if (lightboxLoaded.has(url)) return;
      const img = new Image();
      img.onload = function () {
        lightboxLoaded.add(url);
      };
      img.src = url;
    });
  }, [safeIndex, count, items]);
  const run = function (fn) {
    return function () {
      close();
      fn();
    };
  };
  const actions = [];
  if (onInsertToCanvas) actions.push({
    label: '放入画布',
    icon: I.layers,
    onClick: function () {
      onInsertToCanvas(fullUrl, cur.title);
    }
  });
  if (onUseAsReference) actions.push({
    label: '作为参考图',
    icon: I.image,
    onClick: function () {
      onUseAsReference(fullUrl, cur.title);
    }
  });
  (box.actions || []).forEach(function (a) {
    actions.push(a);
  });
  const navBtn = function (side) {
    return {
      position: 'absolute',
      top: '50%',
      [side]: 16,
      transform: 'translateY(-50%)',
      width: 40,
      height: 40,
      borderRadius: 99,
      background: 'rgba(255,255,255,0.14)',
      color: 'white',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    };
  };
  return /*#__PURE__*/React.createElement("div", {
    onMouseDown: function (e) {
      if (e.target === e.currentTarget) close();
    },
    onTouchStart: onTouchStart,
    onTouchEnd: onTouchEnd,
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 350,
      background: 'rgba(10,12,20,0.78)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      padding: count > 1 ? '56px 64px 24px' : 24
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: close,
    "aria-label": "\u5173\u95ED\u9884\u89C8",
    title: "\u5173\u95ED\uFF08Esc\uFF09",
    style: {
      position: 'absolute',
      top: 16,
      right: 16,
      width: 34,
      height: 34,
      borderRadius: 10,
      background: 'rgba(255,255,255,0.12)',
      color: 'white',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 14
  })), count > 1 && /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      position: 'absolute',
      top: 24,
      left: '50%',
      transform: 'translateX(-50%)',
      fontSize: 12,
      color: 'rgba(255,255,255,0.85)'
    }
  }, '第 ' + (safeIndex + 1) + ' 张 / 共 ' + count + ' 张'), count > 1 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      go(-1);
    },
    "aria-label": "\u4E0A\u4E00\u5F20",
    title: "\u4E0A\u4E00\u5F20\uFF08\u2190\uFF09",
    style: navBtn('left')
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'grid',
      transform: 'scaleX(-1)'
    }
  }, /*#__PURE__*/React.createElement(I.chevronRight, {
    size: 18
  }))), count > 1 && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      go(1);
    },
    "aria-label": "\u4E0B\u4E00\u5F20",
    title: "\u4E0B\u4E00\u5F20\uFF08\u2192\uFF09",
    style: navBtn('right')
  }, /*#__PURE__*/React.createElement(I.chevronRight, {
    size: 18
  })), /*#__PURE__*/React.createElement("img", {
    src: fullUrl,
    alt: cur.title || '预览',
    onLoad: function () {
      lightboxLoaded.add(fullUrl);
      setFullState({
        url: fullUrl,
        status: 'loaded'
      });
    },
    onError: function () {
      setFullState({
        url: fullUrl,
        status: 'failed'
      });
      window.dfError('原图加载失败，当前显示的是缩略图，请稍后重新打开。');
    },
    style: {
      display: showFull ? 'block' : 'none',
      maxWidth: '100%',
      maxHeight: 'calc(100vh - 140px)',
      objectFit: 'contain',
      borderRadius: 8,
      boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
      background: 'white'
    }
  }), !showFull && /*#__PURE__*/React.createElement("img", {
    src: cur.src,
    alt: cur.title || '预览',
    style: {
      maxWidth: '100%',
      maxHeight: 'calc(100vh - 140px)',
      objectFit: 'contain',
      borderRadius: 8,
      boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
      background: 'white'
    }
  }), hasPreview && fullStatus !== 'loaded' && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.72)'
    }
  }, fullStatus === 'failed' ? '缩略图预览' : '正在加载原图…'), cur.title && /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 640,
      fontSize: 12,
      color: 'rgba(255,255,255,0.72)',
      textAlign: 'center',
      lineHeight: 1.5,
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, cur.title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      flexWrap: 'wrap',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: fullUrl,
    download: true,
    style: overlayBtn(true)
  }, /*#__PURE__*/React.createElement(I.download, {
    size: 12
  }), "\u4E0B\u8F7D"), actions.map(function (a) {
    const Icon = a.icon;
    return /*#__PURE__*/React.createElement("button", {
      key: a.label,
      type: "button",
      onClick: run(a.onClick),
      style: overlayBtn(false)
    }, Icon && /*#__PURE__*/React.createElement(Icon, {
      size: 12
    }), a.label);
  }), /*#__PURE__*/React.createElement("a", {
    href: fullUrl,
    target: "_blank",
    rel: "noopener",
    style: overlayBtn(false)
  }, /*#__PURE__*/React.createElement(I.externalLink, {
    size: 12
  }), "\u65B0\u6807\u7B7E\u6253\u5F00")));
};
const OverlayHost = ({
  onInsertToCanvas,
  onUseAsReference
}) => {
  const [state, setState] = React.useState(overlayState);
  React.useEffect(function () {
    overlayListeners.push(setState);
    return function () {
      overlayListeners = overlayListeners.filter(function (fn) {
        return fn !== setState;
      });
    };
  }, []);
  return /*#__PURE__*/React.createElement(React.Fragment, null, state.confirm && /*#__PURE__*/React.createElement(ConfirmDialog, {
    confirm: state.confirm
  }), state.lightbox && /*#__PURE__*/React.createElement(Lightbox, {
    box: state.lightbox,
    onInsertToCanvas: onInsertToCanvas,
    onUseAsReference: onUseAsReference
  }));
};
window.OverlayHost = OverlayHost;

// src/PersonalSettings.jsx
// Personal settings: avatar, nickname, send shortcut, default image options and password.
// Usage: <UserAvatar user={user} size={22}/>, <PersonalSettingsModal user={user} onClose onUserChange/>

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
const MOD_KEY_LABEL = IS_MAC ? '⌘' : 'Ctrl';
const DEFAULT_MODEL_OPTIONS = [['gpt-image-2.6', 'GPT Image 2.6'], ['gpt-image-2', 'GPT Image 2'], ['nano-banana-pro', 'Nano Banana Pro'], ['nano-banana-3', 'Nano Banana 3'], ['seedream-5-5', 'Seedream 5.5']];
const DEFAULT_RATIO_OPTIONS = [['auto', '自动'], ['1:1', '1:1'], ['3:4', '3:4'], ['4:3', '4:3'], ['2:3', '2:3'], ['3:2', '3:2'], ['9:16', '9:16'], ['16:9', '16:9'], ['5:4', '5:4']];
const DEFAULT_RESOLUTION_OPTIONS = [['1K', '1K'], ['2K', '2K'], ['4K', '4K']];
const CANVAS_SPEED_MIN = 0.5;
const CANVAS_SPEED_MAX = 10.0;
const CANVAS_SPEED_STEP = 0.1;
const CANVAS_SPEED_DEFAULT = 1.0;
const clampCanvasSpeed = function (raw) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return CANVAS_SPEED_DEFAULT;
  return Math.round(Math.max(CANVAS_SPEED_MIN, Math.min(CANVAS_SPEED_MAX, num)) * 10) / 10;
};
const userDisplayName = function (user) {
  // 自己界面上显示昵称，没设置就用登录名；真实姓名只给同事和管理后台看
  return user && (user.nickname || user.username) || '';
};
const UserAvatar = ({
  user,
  size,
  radius
}) => {
  const [failed, setFailed] = React.useState(false);
  const src = user && user.avatar_url ? user.avatar_url : '';
  React.useEffect(function () {
    setFailed(false);
  }, [src]);
  const dim = size || 22;
  return /*#__PURE__*/React.createElement("span", {
    style: {
      width: dim,
      height: dim,
      borderRadius: radius == null ? Math.round(dim * 0.28) : radius,
      flexShrink: 0,
      display: 'grid',
      placeItems: 'center',
      overflow: 'hidden',
      fontSize: Math.max(10, Math.round(dim * 0.45)),
      fontWeight: 600,
      background: 'var(--accent-soft)',
      color: 'var(--accent-ink)'
    }
  }, src && !failed ? /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: "",
    onError: function () {
      setFailed(true);
    },
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover'
    }
  }) : userDisplayName(user).slice(0, 1).toUpperCase());
};
const settingsInputStyle = {
  height: 32,
  padding: '0 10px',
  borderRadius: 8,
  border: '1px solid var(--line)',
  background: 'var(--panel)',
  color: 'var(--ink)',
  fontSize: 12,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit'
};
const settingsButtonStyle = function (primary) {
  return {
    height: 32,
    padding: '0 14px',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: primary ? 600 : 400,
    cursor: 'pointer',
    border: '1px solid ' + (primary ? 'var(--ink)' : 'var(--line)'),
    background: primary ? 'var(--ink)' : 'var(--panel)',
    color: primary ? 'white' : 'var(--ink-2)',
    whiteSpace: 'nowrap'
  };
};
const SettingsSection = ({
  title,
  children
}) => /*#__PURE__*/React.createElement("section", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: '16px 0',
    borderTop: '1px solid var(--line-2)'
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--ink-3)',
    letterSpacing: '0.04em'
  }
}, title), children);
const SettingsRow = ({
  label,
  hint,
  children
}) => /*#__PURE__*/React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 32
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 12,
    color: 'var(--ink)'
  }
}, label), hint && /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 11,
    color: 'var(--ink-3)',
    marginTop: 2,
    lineHeight: 1.5
  }
}, hint)), children);
const SettingsSegmented = ({
  value,
  options,
  onChange,
  disabled
}) => /*#__PURE__*/React.createElement("div", {
  role: "radiogroup",
  style: {
    display: 'flex',
    padding: 2,
    borderRadius: 8,
    background: 'var(--panel-2)',
    border: '1px solid var(--line-2)'
  }
}, options.map(function (item) {
  const active = value === item[0];
  return /*#__PURE__*/React.createElement("button", {
    key: item[0],
    type: "button",
    role: "radio",
    "aria-checked": active,
    disabled: disabled,
    onClick: function () {
      if (!active) onChange(item[0]);
    },
    style: {
      height: 26,
      padding: '0 10px',
      border: 0,
      borderRadius: 6,
      fontSize: 12,
      cursor: 'pointer',
      fontFamily: 'inherit',
      background: active ? 'var(--panel)' : 'transparent',
      color: active ? 'var(--ink)' : 'var(--ink-3)',
      fontWeight: active ? 600 : 400,
      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
    }
  }, item[1]);
}));
const SettingsSelect = ({
  value,
  options,
  onChange,
  disabled,
  label
}) => /*#__PURE__*/React.createElement("span", {
  style: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0
  }
}, /*#__PURE__*/React.createElement("select", {
  "aria-label": label,
  value: value,
  disabled: disabled,
  onChange: function (e) {
    onChange(e.target.value);
  },
  style: Object.assign({}, settingsInputStyle, {
    width: 150,
    padding: '0 30px 0 10px',
    cursor: 'pointer',
    appearance: 'none',
    WebkitAppearance: 'none',
    MozAppearance: 'none'
  })
}, options.map(function (item) {
  return /*#__PURE__*/React.createElement("option", {
    key: item[0],
    value: item[0]
  }, item[1]);
})), /*#__PURE__*/React.createElement(I.chevronDown, {
  size: 12,
  style: {
    position: 'absolute',
    right: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--ink-3)',
    pointerEvents: 'none'
  }
}));
const SettingsSlider = ({
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  onChange,
  onCommit,
  disabled
}) => {
  const safeVal = clampCanvasSpeed(value);
  const isDefault = Math.abs(safeVal - (defaultValue == null ? CANVAS_SPEED_DEFAULT : defaultValue)) < 0.05;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: 196,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "range",
    "aria-label": label,
    min: min == null ? CANVAS_SPEED_MIN : min,
    max: max == null ? CANVAS_SPEED_MAX : max,
    step: step == null ? CANVAS_SPEED_STEP : step,
    value: safeVal,
    disabled: disabled,
    onChange: function (e) {
      onChange(clampCanvasSpeed(e.target.value));
    },
    onMouseUp: function (e) {
      if (onCommit) onCommit(clampCanvasSpeed(e.target.value));
    },
    onTouchEnd: function (e) {
      if (onCommit) onCommit(clampCanvasSpeed(e.target.value));
    },
    onKeyUp: function (e) {
      if (onCommit) onCommit(clampCanvasSpeed(e.target.value));
    },
    style: {
      flex: 1,
      minWidth: 0,
      cursor: disabled ? 'not-allowed' : 'pointer',
      accentColor: 'var(--ink)',
      height: 4,
      margin: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      width: 40,
      textAlign: 'right',
      fontSize: 11.5,
      fontWeight: 600,
      color: isDefault ? 'var(--ink-2)' : 'var(--ink)',
      flexShrink: 0
    }
  }, safeVal.toFixed(1) + 'x'), /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: disabled || isDefault,
    title: "\u6062\u590D\u9ED8\u8BA4 (1.0x)",
    onClick: function () {
      const def = defaultValue == null ? CANVAS_SPEED_DEFAULT : defaultValue;
      onChange(def);
      if (onCommit) onCommit(def);
    },
    style: {
      border: 0,
      background: 'none',
      padding: 0,
      fontSize: 11,
      flexShrink: 0,
      color: isDefault ? 'transparent' : 'var(--accent-ink)',
      cursor: isDefault ? 'default' : 'pointer',
      pointerEvents: isDefault ? 'none' : 'auto',
      width: 24,
      textAlign: 'right'
    }
  }, "\u91CD\u7F6E"));
};

// 设置改完即保存，标题旁显示保存状态，让用户知道已经生效
const SaveStatus = ({
  state
}) => {
  const text = state === 'saving' ? '保存中…' : state === 'saved' ? '已保存' : '修改后自动保存';
  const color = state === 'saved' ? 'var(--ok-ink)' : 'var(--ink-3)';
  return /*#__PURE__*/React.createElement("span", {
    role: "status",
    "aria-live": "polite",
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      fontSize: 11,
      color: color,
      transition: 'color 150ms ease'
    }
  }, state === 'saved' && /*#__PURE__*/React.createElement(I.check, {
    size: 11
  }), text);
};

// 保存动作与 React 解耦：每次都从最新的用户对象合并，几个设置并行保存时，
// 先返回的响应不会用旧快照覆盖别处刚保存的头像、昵称或偏好。
// onUserChange 接收 updater(prev)；getUser 返回当前界面上的用户对象。
const createPersonalSettingsActions = function ({
  api,
  getUser,
  onUserChange
}) {
  const merge = function (patch) {
    onUserChange(function (prev) {
      return Object.assign({}, prev, patch);
    });
  };
  // 只在这个设置项仍是本次请求写入的值时才改它，避免回写覆盖之后的新选择
  const setPreferenceIf = function (key, expected, next) {
    onUserChange(function (prev) {
      const prefs = prev && prev.preferences || {};
      if (prefs[key] !== expected) return prev;
      return Object.assign({}, prev, {
        preferences: Object.assign({}, prefs, {
          [key]: next
        })
      });
    });
  };
  return {
    uploadAvatar: async function (file) {
      merge({
        avatar_url: await api.uploadAvatar(file)
      });
    },
    removeAvatar: async function () {
      await api.deleteAvatar();
      merge({
        avatar_url: ''
      });
    },
    saveNickname: async function (nickname) {
      const next = await api.saveProfile({
        nickname: nickname
      });
      merge({
        nickname: next.nickname || ''
      });
      return next.nickname || '';
    },
    savePreference: async function (key, value) {
      const current = getUser();
      const previous = (current && current.preferences || {})[key];
      onUserChange(function (prev) {
        const prefs = prev && prev.preferences || {};
        return Object.assign({}, prev, {
          preferences: Object.assign({}, prefs, {
            [key]: value
          })
        });
      });
      try {
        const saved = await api.savePreferences({
          [key]: value
        });
        setPreferenceIf(key, value, saved && saved[key] !== undefined ? saved[key] : value);
      } catch (err) {
        setPreferenceIf(key, value, previous);
        throw err;
      }
    }
  };
};
const PersonalSettingsModal = ({
  user,
  onClose,
  onUserChange
}) => {
  const prefs = user && user.preferences || {};
  const [nickname, setNickname] = React.useState(user && user.nickname || '');
  const [savingName, setSavingName] = React.useState(false);
  const [avatarBusy, setAvatarBusy] = React.useState(false);
  const [savingPrefs, setSavingPrefs] = React.useState({});
  const [canvasZoomSpeed, setCanvasZoomSpeed] = React.useState(clampCanvasSpeed(prefs.canvas_zoom_speed));
  const [canvasPanSpeed, setCanvasPanSpeed] = React.useState(clampCanvasSpeed(prefs.canvas_pan_speed));
  const sliderTimersRef = React.useRef({});
  const pendingSliderValuesRef = React.useRef({});
  React.useEffect(function () {
    setCanvasZoomSpeed(clampCanvasSpeed(prefs.canvas_zoom_speed));
  }, [prefs.canvas_zoom_speed]);
  React.useEffect(function () {
    setCanvasPanSpeed(clampCanvasSpeed(prefs.canvas_pan_speed));
  }, [prefs.canvas_pan_speed]);
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [oldPassword, setOldPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [quota, setQuota] = React.useState(null);
  const fileRef = React.useRef(null);
  React.useEffect(function () {
    var alive = true;
    if (window.API && typeof window.API.getMyQuota === 'function') {
      window.API.getMyQuota().then(function (data) {
        if (alive) setQuota(data);
      }).catch(function () {});
    }
    return function () {
      alive = false;
    };
  }, []);
  React.useEffect(function () {
    const onKey = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  const [pendingSaves, setPendingSaves] = React.useState(0);
  const [savedFlash, setSavedFlash] = React.useState(false);
  const savedTimerRef = React.useRef(null);
  React.useEffect(function () {
    return function () {
      clearTimeout(savedTimerRef.current);
    };
  }, []);
  const track = async function (run) {
    setPendingSaves(function (n) {
      return n + 1;
    });
    setSavedFlash(false);
    try {
      const result = await run();
      clearTimeout(savedTimerRef.current);
      setSavedFlash(true);
      savedTimerRef.current = setTimeout(function () {
        setSavedFlash(false);
      }, 2000);
      return result;
    } finally {
      setPendingSaves(function (n) {
        return n - 1;
      });
    }
  };
  const saveState = pendingSaves > 0 ? 'saving' : savedFlash ? 'saved' : 'idle';
  const userRef = React.useRef(user);
  userRef.current = user;
  const actions = React.useMemo(function () {
    return createPersonalSettingsActions({
      api: window.API,
      getUser: function () {
        return userRef.current;
      },
      onUserChange: onUserChange
    });
  }, [onUserChange]);
  const pickAvatar = async function (e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setAvatarBusy(true);
    try {
      await track(function () {
        return actions.uploadAvatar(file);
      });
    } catch (err) {
      window.dfError(err, '头像暂时无法上传，请换一张图片再试。', {
        key: 'personal-settings'
      });
    } finally {
      setAvatarBusy(false);
    }
  };
  const removeAvatar = async function () {
    setAvatarBusy(true);
    try {
      await track(function () {
        return actions.removeAvatar();
      });
    } catch (err) {
      window.dfError(err, '头像暂时无法移除，请稍后再试。', {
        key: 'personal-settings'
      });
    } finally {
      setAvatarBusy(false);
    }
  };
  const nameChanged = nickname.trim() !== (user && user.nickname || '');
  const saveName = async function () {
    setSavingName(true);
    try {
      setNickname(await track(function () {
        return actions.saveNickname(nickname);
      }));
    } catch (err) {
      window.dfError(err, '昵称暂时无法保存，请稍后再试。', {
        key: 'personal-settings'
      });
    } finally {
      setSavingName(false);
    }
  };
  const savePref = async function (key, value) {
    setSavingPrefs(function (prev) {
      return Object.assign({}, prev, {
        [key]: true
      });
    });
    try {
      await track(function () {
        return actions.savePreference(key, value);
      });
    } catch (err) {
      window.dfError(err, '设置暂时无法保存，请稍后再试。', {
        key: 'personal-settings'
      });
    } finally {
      setSavingPrefs(function (prev) {
        return Object.assign({}, prev, {
          [key]: false
        });
      });
    }
  };
  const commitSliderPref = function (key, value) {
    const clean = clampCanvasSpeed(value);
    if (sliderTimersRef.current[key]) {
      clearTimeout(sliderTimersRef.current[key]);
      delete sliderTimersRef.current[key];
    }
    delete pendingSliderValuesRef.current[key];
    const currentVal = clampCanvasSpeed((userRef.current && userRef.current.preferences || {})[key]);
    if (Math.abs(currentVal - clean) < 0.01) return;
    savePref(key, clean);
  };
  const scheduleSliderPref = function (key, value, setter) {
    const clean = clampCanvasSpeed(value);
    setter(clean);
    pendingSliderValuesRef.current[key] = clean;
    if (sliderTimersRef.current[key]) clearTimeout(sliderTimersRef.current[key]);
    sliderTimersRef.current[key] = setTimeout(function () {
      commitSliderPref(key, clean);
    }, 280);
  };
  React.useEffect(function () {
    return function () {
      Object.keys(sliderTimersRef.current).forEach(function (key) {
        clearTimeout(sliderTimersRef.current[key]);
      });
      const pending = pendingSliderValuesRef.current;
      Object.keys(pending).forEach(function (key) {
        const val = pending[key];
        const currentVal = clampCanvasSpeed((userRef.current && userRef.current.preferences || {})[key]);
        if (Math.abs(currentVal - val) >= 0.01) {
          actions.savePreference(key, val).catch(function () {});
        }
      });
    };
  }, [actions]);
  const passwordError = newPassword && newPassword !== newPassword.trim() ? '新密码首尾不能有空格' : newPassword && newPassword.length < 6 ? '新密码至少 6 位' : confirmPassword && confirmPassword !== newPassword ? '两次输入的新密码不一致' : '';
  const canSavePassword = oldPassword && newPassword && confirmPassword && !passwordError && !savingPassword;
  const savePassword = async function (e) {
    e.preventDefault();
    if (!canSavePassword) return;
    setSavingPassword(true);
    try {
      await window.API.changePassword(oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOpen(false);
      window.dfToast('密码已修改，其他设备需要重新登录', {
        tone: 'ok',
        key: 'personal-settings'
      });
    } catch (err) {
      window.dfError(err, '密码暂时无法修改，请稍后再试。', {
        key: 'personal-settings'
      });
    } finally {
      setSavingPassword(false);
    }
  };
  const sendHint = prefs.send_shortcut === 'mod_enter' ? MOD_KEY_LABEL + '+Enter 发送，Enter 换行' : 'Enter 发送，Shift+Enter 换行';
  return /*#__PURE__*/React.createElement("div", {
    onMouseDown: function (e) {
      if (e.target === e.currentTarget) onClose();
    },
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 300,
      background: 'rgba(15,23,42,0.24)',
      display: 'grid',
      placeItems: 'center',
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u4E2A\u4EBA\u8BBE\u7F6E",
    style: {
      width: 460,
      maxWidth: '100%',
      maxHeight: 'calc(100vh - 32px)',
      overflowY: 'auto',
      boxSizing: 'border-box',
      borderRadius: 16,
      padding: '18px 22px 6px',
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      boxShadow: '0 18px 50px rgba(15,23,42,0.18)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, "\u4E2A\u4EBA\u8BBE\u7F6E"), /*#__PURE__*/React.createElement(SaveStatus, {
    state: saveState
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "\u5173\u95ED\u4E2A\u4EBA\u8BBE\u7F6E",
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      border: 0,
      background: 'transparent',
      color: 'var(--ink-3)',
      cursor: 'pointer',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 14
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      paddingBottom: 16
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: avatarBusy,
    onClick: function () {
      fileRef.current && fileRef.current.click();
    },
    title: "\u66F4\u6362\u5934\u50CF",
    "aria-label": "\u66F4\u6362\u5934\u50CF",
    style: {
      padding: 0,
      border: 0,
      background: 'none',
      cursor: avatarBusy ? 'wait' : 'pointer',
      borderRadius: 18,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(UserAvatar, {
    user: user,
    size: 56,
    radius: 18
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: -3,
      bottom: -3,
      width: 22,
      height: 22,
      borderRadius: 99,
      display: 'grid',
      placeItems: 'center',
      background: 'var(--ink)',
      color: 'white',
      border: '2px solid var(--panel)'
    }
  }, /*#__PURE__*/React.createElement(I.image, {
    size: 10
  }))), /*#__PURE__*/React.createElement("input", {
    ref: fileRef,
    type: "file",
    accept: "image/png,image/jpeg,image/webp",
    onChange: pickAvatar,
    style: {
      display: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: 'var(--ink)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, userDisplayName(user)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      marginTop: 3
    }
  }, "\u767B\u5F55\u540D ", user && user.username, " \xB7 ", user && user.role === 'admin' ? '管理员' : '成员'), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      marginTop: 6,
      fontSize: 11
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: avatarBusy,
    onClick: function () {
      fileRef.current && fileRef.current.click();
    },
    style: {
      border: 0,
      background: 'none',
      padding: 0,
      color: 'var(--accent-ink)',
      cursor: 'pointer',
      fontSize: 11
    }
  }, avatarBusy ? '处理中…' : user && user.avatar_url ? '更换头像' : '上传头像'), user && user.avatar_url && !avatarBusy && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: removeAvatar,
    style: {
      border: 0,
      background: 'none',
      padding: 0,
      color: 'var(--ink-3)',
      cursor: 'pointer',
      fontSize: 11
    }
  }, "\u79FB\u9664")))), /*#__PURE__*/React.createElement(SettingsSection, {
    title: "\u4ECA\u65E5\u8D39\u7528\u989D\u5EA6"
  }, /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u4ECA\u65E5\u5DF2\u7528 / \u6BCF\u65E5\u4E0A\u9650",
    hint: quota && quota.limit_cny != null ? quota.exceeded ? quota.has_free_route ? '今日付费额度已用完，高阶付费模型与功能已暂停（常规 1K 生图与对话仍可使用），如需调整请联系管理员' : '今日付费额度已用完，付费生图与对话请求已暂停，如需调整请联系管理员' : '今日剩余约 ¥' + Number(quota.remaining_cny || 0).toFixed(2) + '（仅统计按量付费消耗，每日 00:00 重置）' : '当前账号未设置每日上限（仅统计按量付费消耗，每日 00:00 按自然日统计）'
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: quota && quota.exceeded ? '#dc2626' : 'var(--ink)'
    }
  }, quota ? '¥' + Number(quota.used_cny || 0).toFixed(2) : '加载中…', quota ? /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 400,
      color: 'var(--ink-3)',
      marginLeft: 4
    }
  }, "/ ", quota.limit_cny != null ? '¥' + Number(quota.limit_cny).toFixed(2) : '不限') : null), quota && quota.limit_cny != null ? /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 5,
      width: 110,
      height: 4,
      borderRadius: 99,
      background: 'var(--line-2)',
      overflow: 'hidden',
      marginLeft: 'auto'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: Math.min(100, Number(quota.usage_pct || 0)) + '%',
      height: '100%',
      borderRadius: 99,
      background: quota.exceeded ? '#dc2626' : Number(quota.usage_pct || 0) >= 80 ? '#d97706' : '#0f766e'
    }
  })) : null))), /*#__PURE__*/React.createElement(SettingsSection, {
    title: "\u4E2A\u4EBA\u8D44\u6599"
  }, /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u6635\u79F0",
    hint: "\u663E\u793A\u5728\u53F3\u4E0A\u89D2\u548C Agent \u6B22\u8FCE\u8BED\u4E2D"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("input", {
    value: nickname,
    maxLength: 40,
    placeholder: user && user.username,
    "aria-label": "\u6635\u79F0",
    onChange: function (e) {
      setNickname(e.target.value);
    },
    onKeyDown: function (e) {
      if (e.key === 'Enter' && !e.nativeEvent.isComposing && nameChanged) saveName();
    },
    style: Object.assign({}, settingsInputStyle, {
      width: 130
    })
  }), nameChanged && /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: savingName,
    onClick: saveName,
    style: settingsButtonStyle(true)
  }, savingName ? '保存中' : '保存')))), /*#__PURE__*/React.createElement(SettingsSection, {
    title: "\u4F7F\u7528\u504F\u597D"
  }, /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u53D1\u9001\u65B9\u5F0F",
    hint: sendHint
  }, /*#__PURE__*/React.createElement(SettingsSegmented, {
    value: prefs.send_shortcut || 'enter',
    disabled: !!savingPrefs.send_shortcut,
    options: [['enter', 'Enter'], ['mod_enter', MOD_KEY_LABEL + '+Enter']],
    onChange: function (v) {
      savePref('send_shortcut', v);
    }
  })), /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u9ED8\u8BA4\u751F\u56FE\u6A21\u578B",
    hint: "\u666E\u901A\u751F\u56FE\u548C Agent \u672A\u6307\u5B9A\u6A21\u578B\u65F6\u7684\u9ED8\u8BA4\u6A21\u578B\uFF08\u4F18\u5148\u7EA7\u4F4E\u4E8E Agent \u8BB0\u5FC6\uFF09"
  }, /*#__PURE__*/React.createElement(SettingsSelect, {
    label: "\u9ED8\u8BA4\u751F\u56FE\u6A21\u578B",
    value: prefs.default_model || 'gpt-image-2.6',
    options: DEFAULT_MODEL_OPTIONS,
    disabled: !!savingPrefs.default_model,
    onChange: function (v) {
      savePref('default_model', v);
    }
  })), /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u9ED8\u8BA4\u753B\u9762\u6BD4\u4F8B"
  }, /*#__PURE__*/React.createElement(SettingsSelect, {
    label: "\u9ED8\u8BA4\u753B\u9762\u6BD4\u4F8B",
    value: prefs.default_ratio || 'auto',
    options: DEFAULT_RATIO_OPTIONS,
    disabled: !!savingPrefs.default_ratio,
    onChange: function (v) {
      savePref('default_ratio', v);
    }
  })), /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u9ED8\u8BA4\u6E05\u6670\u5EA6",
    hint: "\u6A21\u578B\u4E0D\u652F\u6301\u65F6\u81EA\u52A8\u6362\u6210\u5B83\u652F\u6301\u7684\u6700\u63A5\u8FD1\u9009\u9879"
  }, /*#__PURE__*/React.createElement(SettingsSegmented, {
    value: prefs.default_resolution || '1K',
    options: DEFAULT_RESOLUTION_OPTIONS,
    disabled: !!savingPrefs.default_resolution,
    onChange: function (v) {
      savePref('default_resolution', v);
    }
  }))), /*#__PURE__*/React.createElement(SettingsSection, {
    title: "\u753B\u5E03\u64CD\u4F5C"
  }, /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u753B\u677F\u7F29\u653E\u901F\u5EA6",
    hint: "\u6EDA\u8F6E / \u89E6\u63A7\u677F\u634F\u5408\u7F29\u653E\u7075\u654F\u5EA6\uFF080.5x \u8F83\u6162 \xB7 1.0x \u9ED8\u8BA4 \xB7 10.0x \u6781\u5FEB\uFF09"
  }, /*#__PURE__*/React.createElement(SettingsSlider, {
    label: "\u753B\u677F\u7F29\u653E\u901F\u5EA6",
    value: canvasZoomSpeed,
    onChange: function (v) {
      scheduleSliderPref('canvas_zoom_speed', v, setCanvasZoomSpeed);
    },
    onCommit: function (v) {
      commitSliderPref('canvas_zoom_speed', v);
    }
  })), /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u753B\u677F\u79FB\u52A8\u901F\u5EA6",
    hint: "\u6EDA\u8F6E / \u89E6\u63A7\u677F\u6ED1\u52A8\u53CA\u62D6\u62FD\u5E73\u79FB\u901F\u5EA6\uFF080.5x \u8F83\u6162 \xB7 1.0x \u9ED8\u8BA4 \xB7 10.0x \u6781\u5FEB\uFF09"
  }, /*#__PURE__*/React.createElement(SettingsSlider, {
    label: "\u753B\u677F\u79FB\u52A8\u901F\u5EA6",
    value: canvasPanSpeed,
    onChange: function (v) {
      scheduleSliderPref('canvas_pan_speed', v, setCanvasPanSpeed);
    },
    onCommit: function (v) {
      commitSliderPref('canvas_pan_speed', v);
    }
  }))), /*#__PURE__*/React.createElement(SettingsSection, {
    title: "\u8D26\u53F7\u5B89\u5168"
  }, !passwordOpen ? /*#__PURE__*/React.createElement(SettingsRow, {
    label: "\u767B\u5F55\u5BC6\u7801",
    hint: "\u4FEE\u6539\u540E\uFF0C\u5176\u4ED6\u8BBE\u5907\u4E0A\u7684\u767B\u5F55\u4F1A\u5931\u6548"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      setPasswordOpen(true);
    },
    style: settingsButtonStyle(false)
  }, "\u4FEE\u6539\u5BC6\u7801")) : /*#__PURE__*/React.createElement("form", {
    onSubmit: savePassword,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "password",
    autoComplete: "current-password",
    placeholder: "\u5F53\u524D\u5BC6\u7801",
    "aria-label": "\u5F53\u524D\u5BC6\u7801",
    value: oldPassword,
    onChange: function (e) {
      setOldPassword(e.target.value);
    },
    style: settingsInputStyle,
    autoFocus: true
  }), /*#__PURE__*/React.createElement("input", {
    type: "password",
    autoComplete: "new-password",
    placeholder: "\u65B0\u5BC6\u7801\uFF08\u81F3\u5C11 6 \u4F4D\uFF09",
    "aria-label": "\u65B0\u5BC6\u7801",
    value: newPassword,
    onChange: function (e) {
      setNewPassword(e.target.value);
    },
    style: settingsInputStyle
  }), /*#__PURE__*/React.createElement("input", {
    type: "password",
    autoComplete: "new-password",
    placeholder: "\u518D\u6B21\u8F93\u5165\u65B0\u5BC6\u7801",
    "aria-label": "\u518D\u6B21\u8F93\u5165\u65B0\u5BC6\u7801",
    value: confirmPassword,
    onChange: function (e) {
      setConfirmPassword(e.target.value);
    },
    style: settingsInputStyle
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      fontSize: 11,
      color: 'var(--danger)'
    }
  }, passwordError), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      setPasswordOpen(false);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    style: settingsButtonStyle(false)
  }, "\u53D6\u6D88"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: !canSavePassword,
    style: Object.assign(settingsButtonStyle(true), {
      opacity: canSavePassword ? 1 : 0.45
    })
  }, savingPassword ? '修改中' : '确认修改'))))));
};
window.UserAvatar = UserAvatar;
window.PersonalSettingsModal = PersonalSettingsModal;
window.userDisplayName = userDisplayName;
window.DESIGNFLOW_MOD_KEY_LABEL = MOD_KEY_LABEL;
window.createPersonalSettingsActions = createPersonalSettingsActions;

// src/TopBar.jsx
// Polls /health every 30s and renders compact status icons.

const STATUS_COLORS = {
  loading: 'var(--warn)',
  ok: 'var(--ok)',
  err: 'var(--danger)'
};
const StatusIcon = ({
  title,
  fetchUrl,
  okKey,
  icon: Icon,
  renderDetail,
  placement = 'bottom'
}) => {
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
    const onDown = e => {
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
  return /*#__PURE__*/React.createElement("div", {
    ref: wrapRef,
    style: {
      position: 'relative',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    title: title + '：' + text,
    "aria-label": title + '：' + text,
    onClick: clickable ? () => setOpen(v => !v) : undefined,
    style: {
      width: 28,
      height: 28,
      borderRadius: 7,
      background: open ? 'var(--accent-soft)' : 'var(--panel-2)',
      border: '1px solid ' + (open ? 'var(--accent)' : 'var(--line-2)'),
      display: 'grid',
      placeItems: 'center',
      position: 'relative',
      color: 'var(--ink-2)',
      cursor: clickable ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    size: 13,
    stroke: 2
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: 4,
      bottom: 4,
      width: 6,
      height: 6,
      borderRadius: 99,
      background: color,
      boxShadow: '0 0 0 2px ' + (open ? 'var(--accent-soft)' : 'var(--panel-2)'),
      transition: 'background 300ms'
    }
  }), pulse && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: 2,
      bottom: 2,
      width: 10,
      height: 10,
      borderRadius: 99,
      background: color,
      opacity: 0.22,
      animation: 'statusPulse 1.6s ease-in-out infinite'
    }
  })), open && detail && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      ...(placement === 'top' ? {
        bottom: 'calc(100% + 8px)',
        top: 'auto'
      } : {
        top: 'calc(100% + 8px)'
      }),
      right: 0,
      minWidth: 180,
      padding: 10,
      borderRadius: 8,
      background: 'var(--panel)',
      border: '1px solid var(--line)',
      boxShadow: '0 10px 24px rgba(0,0,0,0.12)',
      zIndex: 30
    }
  }, detail), /*#__PURE__*/React.createElement("style", null, `@keyframes statusPulse{0%,100%{transform:scale(1);opacity:.22}50%{transform:scale(1.7);opacity:0}}`));
};
const InspirationCurveIcon = () => {
  const groupRef = React.useRef(null);
  const pathRef = React.useRef(null);
  const particlesRef = React.useRef([]);
  React.useEffect(function () {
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
      point: function (progress, detailScale, cfg) {
        const t = progress * Math.PI * 2;
        const petals = Math.round(cfg.petalCount);
        const radius = cfg.amplitude * detailScale * Math.cos(petals * t);
        return {
          x: 50 + radius * Math.cos(t) * cfg.curveScale,
          y: 50 + radius * Math.sin(t) * cfg.curveScale
        };
      }
    };
    const normalizeProgress = function (progress) {
      return (progress % 1 + 1) % 1;
    };
    const buildPath = function (detailScale, steps) {
      return Array.from({
        length: steps + 1
      }, function (_, index) {
        const point = config.point(index / steps, detailScale, config);
        return (index === 0 ? 'M' : 'L') + ' ' + point.x.toFixed(2) + ' ' + point.y.toFixed(2);
      }).join(' ');
    };
    const getDetailScale = function (time) {
      const pulseProgress = time % config.pulseDurationMs / config.pulseDurationMs;
      const pulseAngle = pulseProgress * Math.PI * 2;
      return 0.52 + (Math.sin(pulseAngle + 0.55) + 1) / 2 * 0.48;
    };
    const getParticle = function (index, progress, detailScale) {
      const tailOffset = index / (config.particleCount - 1);
      const point = config.point(normalizeProgress(progress - tailOffset * config.trailSpan), detailScale, config);
      const fade = Math.pow(1 - tailOffset, 0.56);
      return {
        x: point.x,
        y: point.y,
        radius: 0.9 + fade * 2.7,
        opacity: 0.04 + fade * 0.96
      };
    };
    const startedAt = performance.now();
    let raf = 0;
    const render = function (now) {
      const time = now - startedAt;
      const progress = time % config.durationMs / config.durationMs;
      const detailScale = getDetailScale(time);
      const rotation = -(time % config.rotationDurationMs / config.rotationDurationMs) * 360;
      group.setAttribute('transform', 'rotate(' + rotation.toFixed(2) + ' 50 50)');
      path.setAttribute('d', buildPath(detailScale, 220));
      particles.forEach(function (node, index) {
        const particle = getParticle(index, progress, detailScale);
        node.setAttribute('cx', particle.x.toFixed(2));
        node.setAttribute('cy', particle.y.toFixed(2));
        node.setAttribute('r', (particle.radius * 0.78).toFixed(2));
        node.setAttribute('opacity', particle.opacity.toFixed(3));
      });
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return function () {
      cancelAnimationFrame(raf);
    };
  }, []);
  return /*#__PURE__*/React.createElement("span", {
    className: "inspiration-curve-icon",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "30",
    height: "30",
    viewBox: "0 0 100 100",
    fill: "none",
    style: {
      display: 'block'
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "inspirationIconGradient",
    x1: "16",
    y1: "18",
    x2: "84",
    y2: "82",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0%",
    stopColor: "#06b6d4"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "50%",
    stopColor: "#3b82f6"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "100%",
    stopColor: "#8b5cf6"
  }))), /*#__PURE__*/React.createElement("g", {
    ref: groupRef,
    className: "inspiration-curve-icon__dots"
  }, /*#__PURE__*/React.createElement("path", {
    ref: pathRef,
    stroke: "url(#inspirationIconGradient)",
    strokeWidth: "5.5",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    opacity: "0.14"
  }), Array.from({
    length: 64
  }).map(function (_, i) {
    return /*#__PURE__*/React.createElement("circle", {
      key: i,
      ref: function (node) {
        particlesRef.current[i] = node;
      },
      fill: "url(#inspirationIconGradient)"
    });
  }))));
};
const UserMenu = ({
  user,
  onSwitchUser,
  onNavigate,
  onUserChange
}) => {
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
      window.API.getMyQuota().then(data => {
        if (alive) setQuota(data);
      }).catch(() => {}).finally(() => {
        if (alive) setQuotaLoading(false);
      });
    }
    const onDown = e => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = e => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const name = user.nickname || user.username || '';
  const itemStyle = {
    width: '100%',
    height: 32,
    padding: '0 10px',
    borderRadius: 7,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: 'var(--ink-2)',
    textAlign: 'left'
  };
  const hover = (e, on) => {
    e.currentTarget.style.background = on ? 'var(--panel-2)' : 'transparent';
  };
  const logout = async () => {
    setOpen(false);
    const ok = await window.dfConfirm({
      title: '退出登录？',
      message: '退出后需要重新输入用户名和密码。',
      confirmText: '退出登录'
    });
    if (ok) onSwitchUser();
  };
  return /*#__PURE__*/React.createElement("div", {
    ref: wrapRef,
    style: {
      position: 'relative',
      marginLeft: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setOpen(v => !v),
    "aria-haspopup": "menu",
    "aria-expanded": open,
    title: "\u8D26\u53F7",
    style: {
      height: 30,
      padding: '0 8px 0 3px',
      borderRadius: 8,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      background: open ? 'var(--panel-2)' : 'transparent',
      border: '1px solid ' + (open ? 'var(--line)' : 'var(--line-2)')
    }
  }, /*#__PURE__*/React.createElement(UserAvatar, {
    user: user,
    size: 22,
    radius: 6
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--ink)',
      maxWidth: 120,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, name), /*#__PURE__*/React.createElement(I.chevronDown, {
    size: 11,
    style: {
      color: 'var(--ink-3)'
    }
  })), open && /*#__PURE__*/React.createElement("div", {
    role: "menu",
    style: {
      position: 'absolute',
      top: 'calc(100% + 6px)',
      right: 0,
      minWidth: 224,
      padding: 6,
      zIndex: 60,
      borderRadius: 10,
      background: 'var(--panel)',
      border: '1px solid var(--line)',
      boxShadow: '0 10px 24px rgba(0,0,0,0.12)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '6px 10px 8px',
      borderBottom: '1px solid var(--line-2)',
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      marginTop: 2
    }
  }, user.role === 'admin' ? '管理员' : '成员', user.nickname ? ' · ' + user.username : '')), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '7px 10px 8px',
      borderBottom: '1px solid var(--line-2)',
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u4ECA\u65E5\u53EF\u7528\u989D\u5EA6"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: quota && quota.exceeded ? '#dc2626' : 'var(--ink)',
      whiteSpace: 'nowrap'
    }
  }, !quota && quotaLoading ? '加载中…' : !quota ? '-' : quota.limit_cny != null ? quota.exceeded ? '¥0.00（已用完）' : '¥' + Number(quota.remaining_cny || 0).toFixed(2) : '不限')), quota && quota.limit_cny != null && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6,
      height: 4,
      borderRadius: 99,
      background: 'var(--line-2)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: Math.min(100, Number(quota.usage_pct || 0)) + '%',
      height: '100%',
      borderRadius: 99,
      background: quota.exceeded ? '#dc2626' : Number(quota.usage_pct || 0) >= 80 ? '#d97706' : '#0f766e'
    }
  })), quota && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      marginTop: 5
    }
  }, quota.limit_cny != null ? '已用 ¥' + Number(quota.used_cny || 0).toFixed(2) + ' / 每日上限 ¥' + Number(quota.limit_cny).toFixed(2) : '今日已用 ¥' + Number(quota.used_cny || 0).toFixed(2))), onUserChange && /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "menuitem",
    style: itemStyle,
    onMouseEnter: e => hover(e, true),
    onMouseLeave: e => hover(e, false),
    onClick: () => {
      setOpen(false);
      setSettingsOpen(true);
    }
  }, /*#__PURE__*/React.createElement(I.settings, {
    size: 13
  }), "\u4E2A\u4EBA\u8BBE\u7F6E"), user.role === 'admin' && onNavigate && /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "menuitem",
    style: itemStyle,
    onMouseEnter: e => hover(e, true),
    onMouseLeave: e => hover(e, false),
    onClick: () => {
      setOpen(false);
      onNavigate('#/admin');
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
  })), "\u7BA1\u7406\u540E\u53F0"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "menuitem",
    style: itemStyle,
    onMouseEnter: e => hover(e, true),
    onMouseLeave: e => hover(e, false),
    onClick: logout
  }, /*#__PURE__*/React.createElement(I.user, {
    size: 13
  }), "\u9000\u51FA\u767B\u5F55 / \u5207\u6362\u8D26\u53F7")), settingsOpen && /*#__PURE__*/React.createElement(PersonalSettingsModal, {
    user: user,
    onUserChange: onUserChange,
    onClose: () => setSettingsOpen(false)
  }));
};
const TopBar = ({
  user,
  onSwitchUser,
  onUserChange,
  currentView,
  onNavigate,
  onOpenInspiration,
  inspirationOpen
}) => {
  const isAgentPage = typeof window !== 'undefined' && /\/ui\/agent\.html(?:$|\?)/.test(window.location.href);
  React.useEffect(function () {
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
  const fmtBalance = n => {
    if (typeof n !== 'number') return '';
    return Math.min(n, 99.99).toFixed(2);
  };
  const renderAiProviderDetail = function (data) {
    const info = data && data.ai_provider;
    if (!info) return null;
    const apimart = info.apimart || info;
    const adobe = info.adobe2api || {};
    const sub2api = info.sub2api || {};
    const hasBalance = typeof apimart.remain_balance !== 'undefined';
    const line = function (name, node) {
      if (!node || node.configured === false && !node.connected && !node.message) return null;
      let state = '未配置';
      if (node.configured === false) state = '未配置';else if (node.throttled) state = '受限';else if (node.connected) state = '正常';else state = '异常';
      return name + ' ' + state;
    };
    const parts = [line('APIMart', apimart), line('订阅', sub2api), line('Adobe', adobe)].filter(Boolean);
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--ink-2)'
      }
    }, parts.length ? parts.join(' · ') : '智能路由', hasBalance ? ` · 余额 $${fmtBalance(apimart.remain_balance)}` : ''), (apimart.message || adobe.message || sub2api.message) && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        lineHeight: 1.45
      }
    }, window.DesignflowFeedback.message(apimart.message || adobe.message || sub2api.message, '图片服务暂时不可用，请稍后再试。')));
  };
  window.renderAiProviderDetail = renderAiProviderDetail;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 48,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      padding: '0 14px',
      gap: 16,
      background: 'var(--panel)',
      borderBottom: '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      minWidth: 180
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 6,
      background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.28 0.04 275) 100%)',
      display: 'grid',
      placeItems: 'center',
      color: 'white'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.2",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M4 20 V6 M4 6 C10 6, 10 14, 16 14 C22 14, 22 6, 20 6"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, "XLJ Studio"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      letterSpacing: '0.02em',
      marginTop: 1
    }
  }, "|  \u946B\u4E50\u7EAAAI\u89C6\u89C9\u521B\u4F5C\u5E73\u53F0"))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, isAgentPage && /*#__PURE__*/React.createElement("a", {
    href: "/ui/",
    style: {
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
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 12
  }), /*#__PURE__*/React.createElement("span", null, "\u4E3B\u5DE5\u4F5C\u53F0")), user && /*#__PURE__*/React.createElement("div", {
    className: "inspiration-flow",
    style: {
      height: 30,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onOpenInspiration,
    title: "\u7075\u611F",
    className: "inspiration-flow__inner"
  }, /*#__PURE__*/React.createElement(InspirationCurveIcon, null), /*#__PURE__*/React.createElement("span", {
    className: "inspiration-flow__text"
  }, "\u7075\u611F"))), user && /*#__PURE__*/React.createElement(UserMenu, {
    user: user,
    onSwitchUser: onSwitchUser,
    onNavigate: onNavigate,
    onUserChange: onUserChange
  })));
};
window.TopBar = TopBar;
window.StatusIcon = StatusIcon;

// src/TemplatePanel.jsx
function formatAiModelName(model) {
  if (!model) return 'AI 生图';
  var map = {
    'gpt-image-2': 'GPT Image 2',
    'gpt-image-2.5': 'GPT Image 2.5',
    'gpt-image-2.6': 'GPT Image 2.6',
    'nano-banana-pro': 'Nano Banana Pro',
    'gemini-3-pro-image-preview': 'Nano Banana Pro',
    'nano-banana-3': 'Nano Banana 3',
    'nano-banana-3-ext': 'Nano Banana 3',
    'gemini-nano-banana-3': 'Nano Banana 3',
    'gemini-nano-banana-3-preview': 'Nano Banana 3',
    'google/nano-banana-3': 'Nano Banana 3',
    'google/gemini-nano-banana-3': 'Nano Banana 3',
    'nano-banana-2.1': 'Nano Banana 2.1',
    'gemini-nano-banana-2.1': 'Nano Banana 2.1',
    'gemini-nano-banana-2.1-ext': 'Nano Banana 2.1',
    'seedream-5-5': 'Seedream 5.5',
    'seedream-5.5': 'Seedream 5.5',
    'seedream-5-0-pro': 'Seedream 5.0 Pro',
    'seedream-5-0-flash': 'Seedream 5.0 Flash',
    'seedream-5.0-pro': 'Seedream 5.0 Pro',
    'seedream-5.0-flash': 'Seedream 5.0 Flash'
  };
  return map[model] || model;
}

// 初始为空，API返回后填充（见 useEffect）
const TEMPLATES = [];

// 懒加载真实缩略图，进入视口后才请求
function LazyThumb(_ref2) {
  var t = _ref2.t;
  var ref = React.useRef(null);
  var _React$useState = React.useState(null),
    src = _React$useState[0],
    setSrc = _React$useState[1];
  var _React$useState2 = React.useState(false),
    failed = _React$useState2[0],
    setFailed = _React$useState2[1];
  React.useEffect(function () {
    var el = ref.current;
    if (!el) return;
    var observer = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        observer.disconnect();
        setSrc(window.API.getTemplateThumbnailUrl(t.id, t.page_id, t.file_id));
      }
    }, {
      rootMargin: '120px'
    });
    observer.observe(el);
    return function () {
      observer.disconnect();
    };
  }, [t.id, t.page_id, t.file_id]);
  return React.createElement('div', {
    ref: ref,
    style: {
      aspectRatio: t.ratio || '1/1',
      position: 'relative',
      borderRadius: 8,
      overflow: 'hidden',
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)'
    }
  }, src && !failed && React.createElement('img', {
    src: src,
    alt: t.name,
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover'
    },
    onError: function () {
      setFailed(true);
    }
  }), (!src || failed) && React.createElement(Stripe, {
    label: t.name.split(' ')[0],
    ratio: t.ratio || '1/1',
    tone: t.tone || 'neutral',
    seed: t.id,
    tag: t.tag || t.name
  }));
}
const TemplateCard = function (_ref) {
  var t = _ref.t,
    active = _ref.active,
    onClick = _ref.onClick;
  return React.createElement('button', {
    onClick: onClick,
    style: {
      display: 'block',
      textAlign: 'left',
      padding: 6,
      borderRadius: 10,
      border: active ? '1.5px solid var(--accent)' : '1px solid transparent',
      background: active ? 'var(--accent-soft)' : 'transparent',
      transition: 'all 120ms ease',
      position: 'relative'
    },
    onMouseEnter: function (e) {
      if (!active) e.currentTarget.style.background = 'var(--panel-2)';
    },
    onMouseLeave: function (e) {
      if (!active) e.currentTarget.style.background = 'transparent';
    }
  }, React.createElement(LazyThumb, {
    t: t
  }), React.createElement('div', {
    style: {
      padding: '6px 2px 2px',
      display: 'flex',
      alignItems: 'center',
      gap: 5
    }
  }, React.createElement('div', {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink)',
      flex: 1,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, t.name), t.frames && t.frames.length > 1 && React.createElement('span', {
    className: 'mono',
    style: {
      fontSize: 11,
      color: 'var(--accent-ink)',
      background: 'var(--accent-soft)',
      padding: '1px 5px',
      borderRadius: 4,
      letterSpacing: '0.02em'
    }
  }, t.frames.length + '板'), t.pro && React.createElement('span', {
    className: 'mono',
    style: {
      fontSize: 11,
      color: 'var(--accent-ink)',
      background: 'var(--accent-soft)',
      padding: '1px 5px',
      borderRadius: 4,
      letterSpacing: '0.02em'
    }
  }, 'PRO')), active && React.createElement('div', {
    style: {
      position: 'absolute',
      top: 10,
      right: 10,
      width: 18,
      height: 18,
      borderRadius: 99,
      background: 'var(--accent)',
      color: 'white',
      display: 'grid',
      placeItems: 'center',
      boxShadow: '0 2px 6px oklch(0.55 0.22 275 / 0.35)'
    }
  }, React.createElement(I.check, {
    size: 11,
    stroke: 3
  })));
};

// 已用时计时器，每秒刷新，仅在 running 状态使用
var ElapsedTimer = function (props) {
  var createdAt = props.createdAt; // unix timestamp (seconds)
  var _s = React.useState(Math.max(0, Math.floor(Date.now() / 1000 - createdAt)));
  var elapsed = _s[0],
    setElapsed = _s[1];
  React.useEffect(function () {
    var id = setInterval(function () {
      setElapsed(Math.max(0, Math.floor(Date.now() / 1000 - createdAt)));
    }, 1000);
    return function () {
      clearInterval(id);
    };
  }, [createdAt]);
  var m = Math.floor(elapsed / 60),
    s = elapsed % 60;
  var label = m > 0 ? m + 'm ' + String(s).padStart(2, '0') + 's' : s + 's';
  return React.createElement('span', {
    className: 'mono',
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      fontVariantNumeric: 'tabular-nums',
      flexShrink: 0
    }
  }, label);
};
var PANEL_TABS = [{
  id: 'templates',
  label: '模板'
}, {
  id: 'history',
  label: '历史记录'
}, {
  id: 'mcp',
  label: 'MCP',
  soon: true
}];
var TemplatePanel = function (_ref2) {
  var activeId = _ref2.activeId,
    onSelect = _ref2.onSelect,
    collapsed = _ref2.collapsed;
  var _useState = React.useState('templates'),
    tab = _useState[0],
    setTab = _useState[1];
  var _useState2 = React.useState({
      general: true,
      special: true
    }),
    collapsedSections = _useState2[0],
    setCollapsedSections = _useState2[1];
  var _useState3 = React.useState(''),
    q = _useState3[0],
    setQ = _useState3[1];
  var _useState4 = React.useState([]),
    templates = _useState4[0],
    setTemplates = _useState4[1];
  var _useState5 = React.useState(true),
    loading = _useState5[0],
    setLoading = _useState5[1];
  var _useState6 = React.useState(null),
    loadErr = _useState6[0],
    setLoadErr = _useState6[1];
  var _useState7 = React.useState([]),
    historyJobs = _useState7[0],
    setHistoryJobs = _useState7[1];
  var _useState8 = React.useState(false),
    historyLoading = _useState8[0],
    setHistoryLoading = _useState8[1];
  React.useEffect(function () {
    if (tab !== 'templates') return;
    setLoading(true);
    setLoadErr(null);
    window.API.fetchTemplates().then(function (data) {
      var groups = typeof aggregateTemplates === 'function' ? aggregateTemplates(data) : window.aggregateTemplates ? window.aggregateTemplates(data) : data;
      setTemplates(groups);
      window.TEMPLATES = groups;
    }).catch(function (err) {
      console.error('[TemplatePanel] fetchTemplates failed:', err);
      setLoadErr(window.DesignflowFeedback.message(err, '模板暂时无法加载，请稍后点击刷新。'));
    }).finally(function () {
      setLoading(false);
    });
  }, [tab]);
  React.useEffect(function () {
    if (!collapsed && loadErr) window.dfError(loadErr, undefined, {
      key: 'template-load'
    });else window.DesignflowFeedback.resolve('template-load');
  }, [collapsed, loadErr]);
  React.useEffect(function () {
    if (tab !== 'history') return;
    console.log('[TemplatePanel] Loading history...');
    setHistoryLoading(true);
    Promise.all([window.API.listComposes(50).catch(function (err) {
      window.dfError(err, '部分任务记录暂时无法加载，请稍后重新打开。', {
        key: 'history-list'
      });
      return [];
    }), window.API.listSpecialComposes(50).catch(function (err) {
      window.dfError(err, '部分任务记录暂时无法加载，请稍后重新打开。', {
        key: 'history-list'
      });
      return [];
    }), window.API.listAiImages(50).catch(function (err) {
      window.dfError(err, '部分任务记录暂时无法加载，请稍后重新打开。', {
        key: 'history-list'
      });
      return [];
    })]).then(function (results) {
      var normal = (results[0] || []).map(function (j) {
        return Object.assign({}, j, {
          _type: 'normal'
        });
      });
      var special = (results[1] || []).map(function (j) {
        return Object.assign({}, j, {
          _type: 'special'
        });
      });
      var aiImages = (results[2] || []).map(function (j) {
        return Object.assign({}, j, {
          _type: 'ai-image'
        });
      });
      var merged = normal.concat(special, aiImages).sort(function (a, b) {
        return (b.created_at || 0) - (a.created_at || 0);
      });
      console.log('[TemplatePanel] History merged:', merged.length, 'jobs');
      setHistoryJobs(merged);
    }).catch(function (err) {
      console.error('[TemplatePanel] History load failed:', err);
    }).finally(function () {
      setHistoryLoading(false);
    });
  }, [tab]);

  // 分组为文件夹
  var sections = [{
    key: 'general',
    label: '通用模板',
    items: templates.filter(function (t) {
      return !t.is_special && !t.is_special_full;
    })
  }, {
    key: 'special',
    label: '特殊品',
    items: templates.filter(function (t) {
      return t.is_special || t.is_special_full;
    })
  }];

  // 搜索过滤
  var filteredSections = sections.map(function (s) {
    if (!q) return s;
    return {
      key: s.key,
      label: s.label,
      items: s.items.filter(function (t) {
        return t.name.toLowerCase().includes(q.toLowerCase());
      })
    };
  });
  var toggleSection = function (key) {
    setCollapsedSections(function (prev) {
      var next = Object.assign({}, prev);
      next[key] = !prev[key];
      return next;
    });
  };
  var isCollapsed = function (key) {
    return !!collapsedSections[key];
  };
  return React.createElement('div', {
    style: {
      position: 'relative',
      width: 260,
      flex: '0 0 260px',
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--panel)',
      borderRight: '1px solid var(--line)',
      transform: collapsed ? 'translateX(-260px)' : 'translateX(0)',
      transition: 'transform 180ms ease',
      pointerEvents: collapsed ? 'none' : 'auto'
    }
  }, React.createElement('div', {
    style: {
      display: 'flex',
      flexShrink: 0,
      height: 44,
      borderBottom: '1px solid var(--line)',
      padding: '0 10px',
      gap: 2,
      alignItems: 'center'
    }
  }, PANEL_TABS.map(function (t) {
    return React.createElement('button', {
      key: t.id,
      onClick: function () {
        if (!t.soon) setTab(t.id);
      },
      style: {
        height: '100%',
        padding: '0 10px',
        fontSize: 12,
        fontWeight: tab === t.id ? 600 : 400,
        color: t.soon ? 'var(--ink-3)' : tab === t.id ? 'var(--ink)' : 'var(--ink-2)',
        borderBottom: tab === t.id ? '2px solid var(--ink)' : '2px solid transparent',
        marginBottom: -1,
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        cursor: t.soon ? 'default' : 'pointer',
        transition: 'color 120ms'
      }
    }, t.label, t.soon && React.createElement('span', {
      className: 'mono',
      style: {
        fontSize: 11,
        padding: '1px 5px',
        borderRadius: 4,
        background: 'var(--panel-2)',
        border: '1px solid var(--line)',
        color: 'var(--ink-3)'
      }
    }, '即将上线'));
  })), tab === 'templates' && React.createElement('div', {
    style: {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement('div', {
    style: {
      padding: '10px 14px 8px',
      flexShrink: 0
    }
  }, React.createElement('div', {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      padding: '7px 10px',
      borderRadius: 7,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)'
    }
  }, React.createElement(I.search, {
    size: 13,
    style: {
      color: 'var(--ink-3)'
    }
  }), React.createElement('input', {
    value: q,
    onChange: function (e) {
      setQ(e.target.value);
    },
    placeholder: '搜索模板…',
    style: {
      flex: 1,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      fontSize: 12,
      color: 'var(--ink)'
    }
  }), React.createElement('button', {
    title: '刷新模板（清除缩略图缓存）',
    onClick: function () {
      setLoading(true);
      setLoadErr(null);
      window.API.clearTemplateCache().catch(function () {}).finally(function () {
        setTab('history');
        setTimeout(function () {
          setTab('templates');
        }, 50);
      });
    },
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 22,
      height: 22,
      borderRadius: 5,
      flexShrink: 0,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: 'var(--ink-3)',
      transition: 'color 120ms'
    },
    onMouseEnter: function (e) {
      e.currentTarget.style.color = 'var(--ink)';
    },
    onMouseLeave: function (e) {
      e.currentTarget.style.color = 'var(--ink-3)';
    }
  }, React.createElement(I.refresh, {
    size: 13
  })))), loading && React.createElement('div', {
    style: {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--ink-3)',
      fontSize: 12
    }
  }, React.createElement('span', {
    className: 'df-spinner'
  }), '加载模板…'), !loading && loadErr && React.createElement('div', {
    style: {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--danger)',
      fontSize: 12,
      padding: 16,
      textAlign: 'center'
    }
  }, React.createElement('div', {
    style: {
      color: 'var(--ink-3)'
    }
  }, '模板暂不可用，可点击刷新')), !loading && !loadErr && React.createElement('div', {
    style: {
      flex: 1,
      minHeight: 0,
      overflowY: 'auto',
      padding: '0 14px 56px'
    }
  }, filteredSections.map(function (section) {
    var colA = section.items.filter(function (_, i) {
      return i % 2 === 0;
    });
    var colB = section.items.filter(function (_, i) {
      return i % 2 === 1;
    });
    var collapsed = isCollapsed(section.key);
    return React.createElement('div', {
      key: section.key,
      style: {
        marginBottom: 8
      }
    }, React.createElement('div', {
      onClick: function () {
        toggleSection(section.key);
      },
      style: {
        padding: '8px 10px',
        margin: '0 0 8px',
        fontSize: 12,
        fontWeight: 650,
        color: 'var(--ink)',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        userSelect: 'none',
        borderRadius: 7,
        background: collapsed ? 'transparent' : 'var(--panel-2)',
        border: '1px solid var(--line-2)',
        transition: 'background 120ms, border-color 120ms, transform 120ms'
      },
      onMouseEnter: function (e) {
        e.currentTarget.style.background = collapsed ? 'var(--panel-2)' : 'var(--panel)';
        e.currentTarget.style.borderColor = 'var(--line)';
        e.currentTarget.style.transform = 'translateY(-1px)';
      },
      onMouseLeave: function (e) {
        e.currentTarget.style.background = collapsed ? 'transparent' : 'var(--panel-2)';
        e.currentTarget.style.borderColor = 'var(--line-2)';
        e.currentTarget.style.transform = 'translateY(0)';
      }
    }, React.createElement('span', {
      style: {
        width: 12,
        color: 'var(--ink-3)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        fontWeight: 500,
        lineHeight: 1,
        transition: 'transform 150ms, color 120ms',
        transform: collapsed ? 'rotate(0deg)' : 'rotate(90deg)',
        flexShrink: 0
      }
    }, '>'), React.createElement('span', {
      style: {
        flex: 1,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, section.label), React.createElement('span', {
      className: 'mono',
      style: {
        color: 'var(--ink-3)',
        fontSize: 11,
        fontWeight: 600,
        lineHeight: 1
      }
    }, section.items.length)), !collapsed && (section.items.length > 0 ? React.createElement('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 4
      }
    }, React.createElement('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4
      }
    }, colA.map(function (t) {
      var tkey = (t.file_id || '') + ':' + (t.group_name || t.id);
      return React.createElement(TemplateCard, {
        key: tkey,
        t: t,
        active: activeId === tkey,
        onClick: function () {
          return onSelect(t);
        }
      });
    })), React.createElement('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4
      }
    }, colB.map(function (t) {
      var tkey = (t.file_id || '') + ':' + (t.group_name || t.id);
      return React.createElement(TemplateCard, {
        key: tkey,
        t: t,
        active: activeId === tkey,
        onClick: function () {
          return onSelect(t);
        }
      });
    }))) : React.createElement('div', {
      style: {
        padding: '8px 12px',
        fontSize: 11,
        color: 'var(--ink-3)'
      }
    }, '暂无模板')));
  }))), tab === 'history' && React.createElement('div', {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      overflow: 'hidden'
    }
  }, historyLoading && React.createElement('div', {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--ink-3)',
      fontSize: 12
    }
  }, React.createElement('span', {
    className: 'df-spinner'
  }), '加载中…'), !historyLoading && historyJobs.length === 0 && React.createElement('div', {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--ink-3)'
    }
  }, React.createElement(I.layers, {
    size: 24,
    style: {
      opacity: 0.3
    }
  }), React.createElement('div', {
    style: {
      fontSize: 12
    }
  }, '暂无历史记录')), !historyLoading && historyJobs.length > 0 && React.createElement('div', {
    style: {
      flex: 1,
      minHeight: 0,
      overflowY: 'auto',
      padding: '12px 10px'
    }
  }, historyJobs.map(function (job, idx) {
    var isSpecial = job._type === 'special';
    var isAiImage = job._type === 'ai-image';
    var isJobRunning = job.status !== 'done' && job.status !== 'failed';
    var timeStr = job.created_at ? new Date(job.created_at * 1000).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }) : '';
    // 缩略图：特殊品取第一帧 url，普通合成取 getImageUrl
    var thumbUrl = null;
    if (job.status === 'done') {
      if (isAiImage) {
        var apiBaseAi = window.API_BASE || window.location.origin;
        thumbUrl = job.image_url ? apiBaseAi + job.image_url : null;
      } else if (isSpecial) {
        var firstFrame = job.frames && job.frames.find(function (f) {
          return f.url;
        });
        var apiBase = window.API_BASE || window.location.origin;
        thumbUrl = firstFrame ? apiBase + firstFrame.url : null;
      } else {
        thumbUrl = window.API.getImageUrl(job.id);
      }
    }
    var subtitle = isAiImage ? (formatAiModelName(job.model) || 'AI 生图') + (job.has_reference ? '  图生图' : '  文生图') + (job.size ? '  ' + job.size : '') : isSpecial ? (job.sku ? 'SKU: ' + job.sku : '特殊品') + (job.frames ? '  ' + job.frames.length + ' 张' : '') : job.request && job.request.slots ? Object.keys(job.request.slots).length + ' 个产品' : '';
    var titleText = isAiImage ? 'AI 生图 · ' + (job.status === 'done' ? '已完成' : job.status === 'failed' ? '失败' : '生成中') : (job.sku ? job.sku + '_特殊品' : isSpecial ? '特殊品' : '合成') + ' · ' + (job.status === 'done' ? '已完成' : job.status === 'failed' ? '失败' : '生成中');
    return React.createElement('div', {
      key: job.id || idx,
      className: 'df-step-inline',
      style: {
        padding: '9px 10px',
        background: 'var(--panel)',
        marginBottom: 8,
        cursor: 'pointer'
      },
      onClick: function () {
        if (job.status === 'failed') {
          window.dfToast(window.DesignflowFeedback.message(job.error, '这条任务生成失败，暂未提供具体原因。'), {
            tone: 'danger'
          });
          return;
        }
        if (job.status !== 'done') {
          window.dfToast('任务还在生成中，完成后可预览');
          return;
        }
        if (!thumbUrl) {
          if (job.penpot_edit_url) window.open(job.penpot_edit_url, '_blank');
          return;
        }
        window.dfOpenLightbox({
          src: thumbUrl,
          title: isAiImage ? job.prompt : titleText,
          actions: job.penpot_edit_url ? [{
            label: '在 Penpot 中编辑',
            icon: I.edit,
            onClick: function () {
              window.open(job.penpot_edit_url, '_blank');
            }
          }] : []
        });
      }
    }, React.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginBottom: thumbUrl ? 8 : 0
      }
    }, thumbUrl && React.createElement('img', {
      src: thumbUrl,
      style: {
        width: 48,
        height: 48,
        objectFit: 'cover',
        borderRadius: 6,
        flexShrink: 0,
        background: 'var(--panel)'
      },
      onError: function (e) {
        e.target.style.display = 'none';
      }
    }), React.createElement('div', {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, React.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        marginBottom: 2
      }
    }, isJobRunning ? React.createElement('span', {
      className: 'df-pixel-grid',
      'aria-hidden': 'true'
    }, Array.from({
      length: 9
    }).map(function (_, pi) {
      return React.createElement('span', {
        key: pi
      });
    })) : job.status === 'failed' ? React.createElement('span', {
      style: {
        width: 14,
        height: 14,
        borderRadius: 99,
        background: 'var(--warn-soft)',
        color: 'var(--warn-ink)',
        display: 'grid',
        placeItems: 'center',
        fontSize: 9.5,
        fontWeight: 700,
        lineHeight: 1,
        flexShrink: 0
      }
    }, '!') : React.createElement('span', {
      style: {
        width: 14,
        height: 14,
        borderRadius: 99,
        background: 'var(--ok-soft)',
        color: 'var(--ok-ink)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, React.createElement(I.check, {
      size: 8.5,
      stroke: 2.6
    })), React.createElement('span', {
      className: isJobRunning ? 'df-shimmer-text' : undefined,
      style: {
        flex: 1,
        fontSize: 12,
        fontWeight: 500,
        color: 'var(--ink)',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, titleText), isJobRunning && job.created_at ? React.createElement(ElapsedTimer, {
      createdAt: job.created_at
    }) : React.createElement('span', {
      className: 'mono',
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)',
        flexShrink: 0
      }
    }, timeStr)), subtitle && React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-2)',
        paddingLeft: 21
      }
    }, subtitle), isAiImage && job.prompt && React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        paddingLeft: 21,
        marginTop: 4,
        lineHeight: 1.45,
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden'
      }
    }, job.prompt))));
  }))), React.createElement(StatusFooter, {
    count: templates.length,
    collapsed: collapsed
  }));
};
var StatusFooter = function (_ref3) {
  var count = _ref3.count,
    collapsed = _ref3.collapsed;
  return React.createElement('div', {
    style: {
      position: 'fixed',
      bottom: 0,
      left: 0,
      width: 260,
      zIndex: 100,
      transform: collapsed ? 'translateX(-260px)' : 'translateX(0)',
      transition: 'transform 180ms ease',
      pointerEvents: collapsed ? 'none' : 'auto',
      borderTop: '1px solid var(--line)',
      background: 'var(--panel-2)',
      padding: '8px 10px',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      boxSizing: 'border-box'
    }
  }, React.createElement(I.layers, {
    size: 11,
    style: {
      color: 'var(--ink-3)'
    }
  }), React.createElement('span', {
    className: 'mono',
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      flex: 1
    }
  }, count + ' 个模板'), React.createElement(window.StatusIcon, {
    title: '后端服务',
    fetchUrl: '/health',
    icon: I.settings,
    placement: 'top'
  }), React.createElement(window.StatusIcon, {
    title: '素材库',
    fetchUrl: '/health',
    okKey: 'library',
    icon: I.folder,
    placement: 'top'
  }), React.createElement(window.StatusIcon, {
    title: 'AI 服务商',
    fetchUrl: '/health/deep',
    okKey: 'ai_provider',
    icon: I.sparkles,
    renderDetail: window.renderAiProviderDetail,
    placement: 'top'
  }));
};
window.TemplatePanel = TemplatePanel;
window.TEMPLATES = TEMPLATES;

// src/Canvas.jsx
// Main canvas — hosts the editor-canvas iframe and relays commands to it.

const Canvas = ({
  template,
  resultTemplate,
  editorCommands,
  pendingImages,
  onUseReferenceImages,
  onQuickEditGenerate,
  userId,
  preferences
}) => {
  const t = template;
  const hasResult = resultTemplate != null;
  const iframeRef = React.useRef(null);
  const editorReadyRef = React.useRef(false);
  const pendingMessagesRef = React.useRef([]);
  const latestPendingImagesRef = React.useRef([]);
  latestPendingImagesRef.current = Array.isArray(pendingImages) ? pendingImages : [];
  const latestPreferencesRef = React.useRef(preferences || {});
  latestPreferencesRef.current = preferences || {};
  const [iframeNonce, setIframeNonce] = React.useState(0);
  const [editorInsertState, setEditorInsertState] = React.useState(null);
  React.useEffect(() => {
    if (editorInsertState?.status === 'failed') window.dfError(editorInsertState.message, '图片未能放入画布，请重新选择后再试。');
  }, [editorInsertState]);

  // 清除 URL 中的历史遗留参数与 localStorage 残留
  React.useEffect(() => {
    try {
      localStorage.removeItem('designflow_canvas_engine');
      const url = new URL(window.location.href);
      if (url.searchParams.has('canvas')) {
        url.searchParams.delete('canvas');
        const cleanPath = url.pathname + (url.searchParams.toString() ? '?' + url.searchParams.toString() : '') + url.hash;
        window.history.replaceState({}, '', cleanPath);
      }
    } catch (e) {}
  }, []);
  const editorSrc = React.useMemo(() => {
    const params = new URLSearchParams({
      v: String(Date.now())
    });
    if (userId) params.set('user_id', String(userId));
    return `/editor-canvas/index.html?${params.toString()}`;
  }, [userId]);
  const postToEditor = React.useCallback(message => {
    const win = iframeRef.current && iframeRef.current.contentWindow;
    if (!win) return false;
    win.postMessage(message, '*');
    return true;
  }, []);
  const markEditorReady = React.useCallback(() => {
    editorReadyRef.current = true;
    if (pendingMessagesRef.current && pendingMessagesRef.current.length > 0) {
      pendingMessagesRef.current.forEach(msg => {
        postToEditor(msg);
      });
      pendingMessagesRef.current = [];
    }
    if (latestPendingImagesRef.current.length > 0) {
      postToEditor({
        type: 'designflow:pending-images',
        items: latestPendingImagesRef.current
      });
    }
    const prefs = latestPreferencesRef.current || {};
    postToEditor({
      type: 'designflow:canvas-preferences',
      canvas_zoom_speed: prefs.canvas_zoom_speed,
      canvas_pan_speed: prefs.canvas_pan_speed
    });
  }, [postToEditor]);
  React.useEffect(() => {
    postToEditor({
      type: 'designflow:canvas-preferences',
      canvas_zoom_speed: preferences && preferences.canvas_zoom_speed,
      canvas_pan_speed: preferences && preferences.canvas_pan_speed
    });
  }, [preferences && preferences.canvas_zoom_speed, preferences && preferences.canvas_pan_speed, postToEditor]);
  React.useEffect(() => {
    if (!editorReadyRef.current) return;
    postToEditor({
      type: 'designflow:pending-images',
      items: Array.isArray(pendingImages) ? pendingImages : []
    });
  }, [pendingImages, postToEditor]);

  // 接收编辑器的 ready 信号，用于命令就绪判定（不控制 UI 可见性）
  React.useEffect(() => {
    const handleMessage = event => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'designflow:editor-ready') {
        markEditorReady();
      } else if (data.type === 'designflow:auth-required') {
        window.dispatchEvent(new CustomEvent('designflow-auth-required'));
      } else if (data.type === 'designflow:editor-inserted') {
        setEditorInsertState({
          status: 'done',
          message: '已放入画布'
        });
      } else if (data.type === 'designflow:editor-error') {
        setEditorInsertState({
          status: 'failed',
          message: data.message || '放入画布失败'
        });
      } else if (data.type === 'designflow:use-as-reference') {
        const images = Array.isArray(data.images) ? data.images.filter(function (item) {
          return item && typeof item.src === 'string' && item.src.trim();
        }) : [];
        if (onUseReferenceImages) {
          onUseReferenceImages(images);
        }
      } else if (data.type === 'designflow:quick-edit-generate') {
        if (onQuickEditGenerate) {
          onQuickEditGenerate(data);
        }
      }
    };
    window.addEventListener('message', handleMessage);

    // 主动 ping iframe，解决缓存加载时序导致的 ready 消息丢失
    let pingCount = 0;
    const ping = () => {
      pingCount++;
      postToEditor({
        type: 'designflow:ping'
      });
      if (pingCount < 30 && !editorReadyRef.current) {
        setTimeout(ping, 400);
      }
    };
    setTimeout(ping, 200);
    return () => window.removeEventListener('message', handleMessage);
  }, [markEditorReady, onUseReferenceImages, onQuickEditGenerate, postToEditor]);

  // 宿主全局快捷键穿透中继（当焦点不在输入框时，透传 Cmd/Ctrl+Z 撤销与重做到画布）
  React.useEffect(() => {
    const handleHostKeyDown = e => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const isInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || document.activeElement && document.activeElement.isContentEditable;
      if (isInput) return;
      const isMetaOrCtrl = e.metaKey || e.ctrlKey;
      if (isMetaOrCtrl && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        postToEditor({
          type: 'designflow:undo'
        });
      } else if (isMetaOrCtrl && (e.shiftKey && (e.key === 'z' || e.key === 'Z') || e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        postToEditor({
          type: 'designflow:redo'
        });
      }
    };
    window.addEventListener('keydown', handleHostKeyDown);
    return () => window.removeEventListener('keydown', handleHostKeyDown);
  }, [postToEditor]);
  React.useEffect(() => {
    editorReadyRef.current = false;
  }, [iframeNonce]);

  // 已处理过的指令 key；挂载时只补发队列里最后一条（和改成队列前一致），避免切换账号重挂载时重放历史指令
  const handledCommandsRef = React.useRef(null);
  React.useEffect(() => {
    const queue = editorCommands || [];
    if (!handledCommandsRef.current) {
      handledCommandsRef.current = new Set(queue.slice(0, -1).map(c => c && c.key));
    }
    const handled = handledCommandsRef.current;
    const fresh = queue.filter(c => c && !handled.has(c.key));
    if (!fresh.length) return;
    fresh.forEach(c => handled.add(c.key));
    const normalizeAssetUrl = rawUrl => {
      const value = String(rawUrl || '').trim();
      if (!value) return '';
      const publicPrefixes = ['/ai-images/', '/results/', '/output/', '/avatars/'];
      const isPublicPath = pathname => publicPrefixes.some(prefix => pathname.startsWith(prefix)) || /^\/compose\/[^/]+\/image\/?$/.test(pathname) || pathname.startsWith('/export/grid/');
      try {
        const parsed = new URL(value, window.location.origin);
        if (isPublicPath(parsed.pathname)) {
          return parsed.pathname + parsed.search + parsed.hash;
        }
        return parsed.toString();
      } catch (e) {
        return value;
      }
    };
    let inserting = false;
    fresh.forEach(editorCommand => {
      let message = null;
      if (editorCommand.type === 'insert-images') {
        message = {
          type: 'designflow:insert-image',
          urls: (editorCommand.urls || []).map(normalizeAssetUrl).filter(Boolean),
          images: (editorCommand.images || []).map(function (img) {
            if (typeof img === 'object' && img !== null && img.url) {
              return Object.assign({}, img, {
                url: normalizeAssetUrl(img.url)
              });
            }
            return {
              url: normalizeAssetUrl(img)
            };
          }).filter(function (x) {
            return Boolean(x.url);
          }),
          mode: editorCommand.mode,
          name: editorCommand.name,
          select: editorCommand.select !== false
        };
        inserting = true;
      } else if (editorCommand.type === 'auth-restored') {
        message = {
          type: 'designflow:auth-restored',
          user: editorCommand.user
        };
      } else if (editorCommand.type === 'new-canvas') {
        message = {
          type: 'designflow:new-canvas',
          pageName: editorCommand.pageName || t?.name || '画板 1'
        };
      }
      if (!message) return;
      if (editorReadyRef.current) {
        postToEditor(message);
      } else {
        pendingMessagesRef.current.push(message);
        postToEditor({
          type: 'designflow:ping'
        });
      }
    });
    if (inserting) {
      setEditorInsertState({
        status: 'running',
        message: '正在放入画布'
      });
      const timer = setTimeout(() => {
        setEditorInsertState(prev => {
          if (!prev || prev.status !== 'running') return prev;
          return {
            status: 'failed',
            message: '图片暂未放入画布，请检查当前画布，稍后再试。'
          };
        });
      }, 60000);
      return () => clearTimeout(timer);
    }
  }, [editorCommands, postToEditor, t]);
  return /*#__PURE__*/React.createElement("div", {
    id: "designflow-canvas-container",
    style: {
      position: 'relative',
      minWidth: 0,
      minHeight: 0,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      background: 'oklch(0.98 0.003 260)'
    }
  }, /*#__PURE__*/React.createElement("iframe", {
    key: iframeNonce,
    ref: iframeRef,
    src: editorSrc,
    title: "Designflow Editor",
    style: {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      border: 'none',
      background: 'transparent'
    }
  }));
};
window.Canvas = Canvas;

// src/CharacterCards.jsx
// 角色卡：输入框里的选择面板和新建/编辑弹窗。选中后生图时只传卡片 ID，图片和描述由后端读取。

const characterInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--line-2)',
  background: 'var(--panel)',
  color: 'var(--ink)',
  fontSize: 13,
  outline: 'none'
};
const CHARACTER_GENDERS = [['adult_male', '成人男'], ['adult_female', '成人女'], ['boy', '男童'], ['girl', '女童']];
const characterGenderLabel = function (gender) {
  const match = CHARACTER_GENDERS.find(function (item) {
    return item[0] === gender;
  });
  return match ? match[1] : '';
};

// 所有头像都走这里，保证卡片、弹窗和标签裁出来的是同一块。竖图从顶部裁，半身照才不会切掉头顶。
const CharacterAvatar = ({
  src,
  size,
  alt = ''
}) => /*#__PURE__*/React.createElement("img", {
  src: src,
  alt: alt,
  loading: "lazy",
  style: {
    display: 'block',
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: 99,
    objectFit: 'cover',
    objectPosition: 'center top',
    background: 'var(--panel-2)'
  }
});
const CharacterTile = ({
  card,
  selected,
  onToggle,
  onEdit
}) => {
  const genderLabel = characterGenderLabel(card.gender);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      onToggle(card);
    },
    "aria-pressed": selected,
    title: card.description || card.name,
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      width: '100%',
      boxSizing: 'border-box',
      padding: '10px 34px 10px 10px',
      cursor: 'pointer',
      textAlign: 'left',
      background: selected ? 'var(--panel-2)' : 'var(--panel)',
      borderRadius: 12,
      border: '1px solid ' + (selected ? 'var(--ink)' : 'var(--line-2)')
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'relative',
      width: 48,
      height: 48,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(CharacterAvatar, {
    src: card.avatar_url,
    size: 48
  }), selected && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 18,
      height: 18,
      borderRadius: 99,
      background: 'var(--ink)',
      color: 'white',
      border: '2px solid var(--panel)',
      boxSizing: 'border-box',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(I.check, {
    size: 9,
    stroke: 3
  }))), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--ink)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, card.name), genderLabel && /*#__PURE__*/React.createElement("span", {
    style: {
      flexShrink: 0,
      padding: '0 6px',
      borderRadius: 99,
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      fontSize: 11,
      lineHeight: '17px'
    }
  }, genderLabel)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      lineHeight: 1.45,
      color: card.description ? 'var(--ink-2)' : 'var(--ink-3)',
      overflow: 'hidden',
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      wordBreak: 'break-word'
    }
  }, card.description || '暂无简介'), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, card.can_edit ? card.is_shared ? '已共享' : '仅自己' : card.owner_name, " \xB7 ", card.images.length, " \u5F20\u53C2\u8003\u56FE"))), card.can_edit && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      onEdit(card);
    },
    title: "\u7F16\u8F91\u89D2\u8272",
    "aria-label": '编辑角色 ' + card.name,
    style: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 24,
      height: 24,
      padding: 0,
      borderRadius: 6,
      border: 'none',
      background: 'transparent',
      color: 'var(--ink-3)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.edit, {
    size: 12
  })));
};
const CharacterPickerPanel = ({
  cards,
  loading,
  selectedIds,
  onToggle,
  onEdit,
  onCreate
}) => {
  const [search, setSearch] = React.useState('');
  const keyword = search.trim().toLowerCase();
  const matched = cards.filter(function (card) {
    return !keyword || (card.name + ' ' + card.description + ' ' + card.owner_name).toLowerCase().indexOf(keyword) !== -1;
  });
  const mine = matched.filter(function (card) {
    return card.can_edit;
  });
  const team = matched.filter(function (card) {
    return !card.can_edit;
  });
  const section = function (title, items) {
    if (!items.length) return null;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)'
      }
    }, title), /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
        gap: 8
      }
    }, items.map(function (card) {
      return /*#__PURE__*/React.createElement(CharacterTile, {
        key: card.id,
        card: card,
        selected: selectedIds.indexOf(card.id) !== -1,
        onToggle: onToggle,
        onEdit: onEdit
      });
    })));
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      minHeight: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--ink)',
      flexShrink: 0
    }
  }, "\u9009\u62E9\u89D2\u8272"), /*#__PURE__*/React.createElement("input", {
    value: search,
    onChange: function (e) {
      setSearch(e.target.value);
    },
    placeholder: "\u641C\u7D22\u59D3\u540D\u3001\u7B80\u4ECB\u6216\u521B\u5EFA\u4EBA",
    style: Object.assign({}, characterInputStyle, {
      flex: 1,
      minWidth: 0,
      padding: '5px 9px',
      fontSize: 12
    })
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onCreate,
    style: {
      flexShrink: 0,
      height: 28,
      padding: '0 10px',
      borderRadius: 8,
      border: 'none',
      background: 'var(--ink)',
      color: 'white',
      fontSize: 12,
      fontWeight: 600,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.plus, {
    size: 12
  }), "\u65B0\u5EFA")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      maxHeight: 340,
      overflowY: 'auto',
      paddingRight: 2
    }
  }, section('我的角色', mine), section('团队共享', team), !matched.length && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '24px 8px',
      textAlign: 'center',
      fontSize: 12,
      color: 'var(--ink-3)'
    }
  }, loading ? '加载中…' : cards.length ? '没有找到相关角色' : '还没有角色。新建一个，生图时就能指定这个人物。')));
};
const CharacterEditorModal = ({
  card,
  limits,
  onClose,
  onSaved,
  onDeleted,
  onStale
}) => {
  const editing = Boolean(card && card.id);
  const maxImages = limits && limits.max_images_per_card || 4;
  const [name, setName] = React.useState(editing ? card.name : '');
  const [description, setDescription] = React.useState(editing ? card.description : '');
  const [gender, setGender] = React.useState(editing ? card.gender : '');
  const [avatarFile, setAvatarFile] = React.useState(null);
  const [avatarPreview, setAvatarPreview] = React.useState(editing && card.has_avatar ? card.avatar_url : '');
  const [isShared, setIsShared] = React.useState(editing ? card.is_shared : false);
  const [kept, setKept] = React.useState(editing ? card.images : []);
  const [added, setAdded] = React.useState([]);
  const [saving, setSaving] = React.useState(false);
  const fileRef = React.useRef(null);
  const avatarRef = React.useRef(null);
  const addedRef = React.useRef(added);
  addedRef.current = added;
  const avatarPreviewRef = React.useRef(avatarPreview);
  avatarPreviewRef.current = avatarPreview;
  const revokeAvatarPreview = function () {
    if (avatarPreviewRef.current.indexOf('blob:') === 0) URL.revokeObjectURL(avatarPreviewRef.current);
  };
  React.useEffect(function () {
    return function () {
      addedRef.current.forEach(function (item) {
        URL.revokeObjectURL(item.previewUrl);
      });
      revokeAvatarPreview();
    };
  }, []);
  const imageCount = kept.length + added.length;
  const pickFiles = function (e) {
    const picked = Array.from(e.target.files || []).filter(function (file) {
      return /^image\//.test(file.type);
    });
    e.target.value = '';
    const room = maxImages - imageCount;
    if (picked.length > room) window.dfToast('每个角色最多 ' + maxImages + ' 张参考图', {
      tone: 'warn'
    });
    setAdded(function (prev) {
      return prev.concat(picked.slice(0, Math.max(0, room)).map(function (file) {
        return {
          file: file,
          previewUrl: URL.createObjectURL(file)
        };
      }));
    });
  };
  const pickAvatar = function (e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file || !/^image\//.test(file.type)) return;
    revokeAvatarPreview();
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };
  const clearAvatar = function () {
    revokeAvatarPreview();
    setAvatarFile(null);
    setAvatarPreview('');
  };
  const removeAdded = function (item) {
    URL.revokeObjectURL(item.previewUrl);
    setAdded(function (prev) {
      return prev.filter(function (entry) {
        return entry !== item;
      });
    });
  };
  const save = async function () {
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        gender: gender,
        is_shared: isShared,
        avatar: avatarFile,
        remove_avatar: editing && card.has_avatar && !avatarPreview,
        files: added.map(function (item) {
          return item.file;
        })
      };
      const saved = editing ? await window.API.updateCharacterCard(card.id, Object.assign(payload, {
        version: card.version,
        keep_image_ids: kept.map(function (image) {
          return image.id;
        })
      })) : await window.API.createCharacterCard(payload);
      onSaved(saved);
    } catch (err) {
      window.dfError(err, '角色保存失败，请稍后重试。');
      if (err && (err.httpStatus === 409 || err.httpStatus === 404)) onStale();
    } finally {
      setSaving(false);
    }
  };
  const remove = async function () {
    const ok = await window.dfConfirm({
      title: '删除角色？',
      message: card.is_shared ? '这个角色已共享，删除后同事也无法再选用。已经生成的图不受影响。' : '已经生成的图不受影响。',
      confirmText: '删除',
      danger: true
    });
    if (!ok) return;
    try {
      await window.API.deleteCharacterCard(card.id, card.version);
      onDeleted(card);
    } catch (err) {
      window.dfError(err, '角色删除失败，请稍后重试。');
      if (err && (err.httpStatus === 409 || err.httpStatus === 404)) onStale();
    }
  };
  const thumb = function (key, src, onRemove, label) {
    return /*#__PURE__*/React.createElement("div", {
      key: key,
      style: {
        position: 'relative',
        width: 72,
        height: 72
      }
    }, /*#__PURE__*/React.createElement("img", {
      src: src,
      alt: label,
      style: {
        width: 72,
        height: 72,
        objectFit: 'cover',
        borderRadius: 8,
        border: '1px solid var(--line)',
        display: 'block'
      }
    }), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onRemove,
      "aria-label": '移除' + label,
      style: {
        position: 'absolute',
        top: -6,
        right: -6,
        width: 18,
        height: 18,
        padding: 0,
        borderRadius: 99,
        border: 'none',
        background: 'var(--ink)',
        color: 'white',
        display: 'grid',
        placeItems: 'center',
        cursor: 'pointer'
      }
    }, /*#__PURE__*/React.createElement(I.close, {
      size: 9,
      stroke: 2.4
    })));
  };
  const canSave = name.trim() && imageCount > 0 && !saving;
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    onMouseDown: function (e) {
      if (e.target === e.currentTarget) onClose();
    },
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 1200,
      background: 'rgba(15, 18, 30, 0.42)',
      display: 'grid',
      placeItems: 'center',
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    role: "dialog",
    "aria-modal": "true",
    "aria-label": editing ? '编辑角色' : '新建角色',
    style: {
      width: 'min(480px, 100%)',
      maxHeight: '90vh',
      overflowY: 'auto',
      boxSizing: 'border-box',
      background: 'var(--panel)',
      borderRadius: 14,
      padding: 18,
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: 'var(--ink)'
    }
  }, editing ? '编辑角色' : '新建角色'), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    "aria-label": "\u5173\u95ED",
    style: {
      width: 26,
      height: 26,
      padding: 0,
      border: 'none',
      background: 'transparent',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 13
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      avatarRef.current && avatarRef.current.click();
    },
    "aria-label": avatarPreview ? '更换头像' : '上传头像',
    title: avatarPreview ? '更换头像' : '上传头像',
    style: {
      width: 76,
      height: 76,
      padding: 0,
      borderRadius: 99,
      overflow: 'hidden',
      border: avatarPreview ? '1px solid var(--line)' : '1px dashed var(--line-2)',
      background: 'var(--panel-2)',
      color: 'var(--ink-3)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, avatarPreview ? /*#__PURE__*/React.createElement(CharacterAvatar, {
    src: avatarPreview,
    size: 74,
    alt: "\u5934\u50CF\u9884\u89C8"
  }) : /*#__PURE__*/React.createElement(I.user, {
    size: 24
  })), avatarPreview ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: clearAvatar,
    style: {
      padding: 0,
      border: 'none',
      background: 'transparent',
      color: 'var(--ink-3)',
      fontSize: 11,
      cursor: 'pointer'
    }
  }, "\u79FB\u9664\u5934\u50CF") : /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u5934\u50CF\uFF08\u9009\u586B\uFF09"), /*#__PURE__*/React.createElement("input", {
    ref: avatarRef,
    type: "file",
    accept: "image/*",
    onChange: pickAvatar,
    style: {
      display: 'none'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 5,
      fontSize: 12,
      color: 'var(--ink-2)'
    }
  }, "\u59D3\u540D", /*#__PURE__*/React.createElement("input", {
    value: name,
    maxLength: 30,
    autoFocus: true,
    onChange: function (e) {
      setName(e.target.value);
    },
    placeholder: "\u6BD4\u5982\uFF1A\u5C0F\u9E7F",
    style: characterInputStyle
  })), /*#__PURE__*/React.createElement("div", {
    role: "radiogroup",
    "aria-label": "\u6027\u522B",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 12,
      color: 'var(--ink-2)',
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      marginRight: 4
    }
  }, "\u6027\u522B"), CHARACTER_GENDERS.map(function (item) {
    const active = gender === item[0];
    return /*#__PURE__*/React.createElement("button", {
      key: item[0],
      type: "button",
      role: "radio",
      "aria-checked": active,
      onClick: function () {
        setGender(active ? '' : item[0]);
      },
      style: {
        height: 26,
        padding: '0 10px',
        borderRadius: 99,
        border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line-2)'),
        background: active ? 'var(--ink)' : 'transparent',
        color: active ? 'white' : 'var(--ink-2)',
        fontSize: 12,
        cursor: 'pointer'
      }
    }, item[1]);
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--ink-2)'
    }
  }, "\u4EBA\u7269\u53C2\u8003\u56FE\uFF08", imageCount, "/", maxImages, "\uFF09"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 10
    }
  }, kept.map(function (image) {
    return thumb(image.id, image.url, function () {
      setKept(function (prev) {
        return prev.filter(function (entry) {
          return entry !== image;
        });
      });
    }, '参考图');
  }), added.map(function (item) {
    return thumb(item.previewUrl, item.previewUrl, function () {
      removeAdded(item);
    }, '新参考图');
  }), imageCount < maxImages && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      fileRef.current && fileRef.current.click();
    },
    "aria-label": "\u6DFB\u52A0\u53C2\u8003\u56FE",
    style: {
      width: 72,
      height: 72,
      borderRadius: 8,
      border: '1px dashed var(--line-2)',
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.plus, {
    size: 16
  }))), /*#__PURE__*/React.createElement("input", {
    ref: fileRef,
    type: "file",
    accept: "image/*",
    multiple: true,
    onChange: pickFiles,
    style: {
      display: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      lineHeight: 1.5
    }
  }, "\u53EF\u4EE5\u62FC\u5408\u6210\u4E00\u5F20\uFF0C\u4E5F\u53EF\u4EE5\u7528\u8138\u90E8\u6E05\u6670\u7684\u56FE\uFF0C\u6B63\u9762\u3001\u4FA7\u9762\u5404\u4E00\u5F20")), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 5,
      fontSize: 12,
      color: 'var(--ink-2)'
    }
  }, "\u7B80\u4ECB\uFF08\u9009\u586B\uFF09", /*#__PURE__*/React.createElement("textarea", {
    value: description,
    maxLength: 500,
    rows: 3,
    onChange: function (e) {
      setDescription(e.target.value);
    },
    placeholder: "\u8865\u5145\u4EBA\u7269\u7EC6\u8282\uFF0C\u4F8B\u5982 25 \u5C81\uFF0C180cm",
    style: Object.assign({}, characterInputStyle, {
      resize: 'vertical',
      fontFamily: 'inherit',
      lineHeight: 1.5
    })
  })), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 13,
      color: 'var(--ink)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: isShared,
    onChange: function (e) {
      setIsShared(e.target.checked);
    }
  }), "\u5171\u4EAB\u7ED9\u56E2\u961F"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, editing && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: remove,
    style: {
      height: 32,
      padding: '0 12px',
      borderRadius: 8,
      border: '1px solid var(--line)',
      background: 'transparent',
      color: 'var(--danger)',
      fontSize: 12,
      cursor: 'pointer'
    }
  }, "\u5220\u9664"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    style: {
      height: 32,
      padding: '0 14px',
      borderRadius: 8,
      border: '1px solid var(--line)',
      background: 'var(--panel)',
      color: 'var(--ink-2)',
      fontSize: 12,
      cursor: 'pointer'
    }
  }, "\u53D6\u6D88"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: save,
    disabled: !canSave,
    style: {
      height: 32,
      padding: '0 16px',
      borderRadius: 8,
      border: 'none',
      background: canSave ? 'var(--ink)' : 'var(--line)',
      color: canSave ? 'white' : 'var(--ink-3)',
      fontSize: 12,
      fontWeight: 600,
      cursor: canSave ? 'pointer' : 'default'
    }
  }, saving ? '保存中…' : '保存')))), document.body);
};
window.CharacterAvatar = CharacterAvatar;
window.CharacterPickerPanel = CharacterPickerPanel;
window.CharacterEditorModal = CharacterEditorModal;

// src/Chat.jsx
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// AI chat column: message list (ChatReturned) + composer.
// Rich message types: text, option chips, file cards, action buttons, thinking trace, image results.

// ---------- Sub-components ----------

// 生图失败：用户可读原因
function formatAiImageError(raw, jobId, extras) {
  return window.DesignflowFeedback.message(raw, '图片未能生成，服务暂未提供具体原因，请稍后再试。');
}

// 更新消息补丁：目标带 batchImageIndex 时落到批量卡对应那张图上，否则落到消息本身
function patchMessageOrImage(msgs, target, patch) {
  return msgs.map(function (m) {
    if (m.startedAt !== target.startedAt) return m;
    if (target.batchImageIndex == null || !Array.isArray(m.images)) return Object.assign({}, m, patch);
    return Object.assign({}, m, {
      images: m.images.map(function (im, i) {
        return i === target.batchImageIndex ? Object.assign({}, im, patch) : im;
      })
    });
  });
}

// 判断是否是「请求根本没到后端应用」类错误（浏览器网络层 / 连接被掐）
function isLikelyUnreachedServerError(err) {
  var name = err && err.name || '';
  var msg = String(err && err.message || err || '');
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
    apiBase: typeof window !== 'undefined' ? window.API_BASE || window.location.origin : '',
    ua: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 160) : ''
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
  var apiBase = (typeof window !== 'undefined' ? window.API_BASE || window.location.origin : '') || '';
  var url = String(apiBase).replace(/\/$/, '') + '/ai-image/client-event';
  var body = JSON.stringify(entry);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      var blob = new Blob([body], {
        type: 'application/json'
      });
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
        'X-Client-Request-Id': entry.clientRequestId || entry.client || ''
      },
      body: body,
      keepalive: true
    }).catch(function () {});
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
  var attemptOnce = function (attempt) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function () {
        try {
          controller.abort();
        } catch (_e) {}
      }, timeoutMs);
    }
    var headers = {
      'X-Client-Request-Id': clientRequestId
    };
    if (attempt > 1) headers['X-Client-Retry'] = String(attempt - 1);
    return fetch(url, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      signal: controller ? controller.signal : undefined,
      headers: headers
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return res.json().catch(function () {
          return {};
        }).then(function (errBody) {
          var detail = errBody && (errBody.detail || errBody.message || errBody.error);
          if (detail && typeof detail === 'object') {
            detail = detail.message || detail.error || JSON.stringify(detail);
          }
          var e = new Error(detail || 'HTTP ' + res.status);
          e.httpStatus = res.status;
          e.phase = 'http';
          e.clientRequestId = clientRequestId;
          e.body = errBody;
          throw e;
        });
      }
      return res.json().then(function (data) {
        if (data && typeof data === 'object') {
          data._clientRequestId = clientRequestId;
        }
        return data;
      }).catch(function (parseErr) {
        var e = new Error(parseErr && parseErr.message || '响应 JSON 解析失败');
        e.phase = 'parse';
        e.clientRequestId = clientRequestId;
        e.httpStatus = res.status;
        throw e;
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      // 已经是我们包装过的 HTTP/解析错误：补中文分类后抛出（不重试业务错误）
      if (err && (err.httpStatus || err.phase === 'parse' || err.phase === 'http')) {
        err.clientRequestId = err.clientRequestId || clientRequestId;
        err.attempt = attempt;
        // 502/503/504 可视为瞬时故障，重试 1 次
        if (attempt < maxAttempts && err.httpStatus && [502, 503, 504].indexOf(err.httpStatus) >= 0) {
          console.warn('[ai-image] submit gateway fail, retry', {
            clientRequestId: clientRequestId,
            attempt: attempt,
            status: err.httpStatus
          });
          return new Promise(function (r) {
            setTimeout(r, 700 + Math.floor(Math.random() * 500));
          }).then(function () {
            return attemptOnce(attempt + 1);
          });
        }
        err.message = classifyAiImageSubmitError(err, {
          apiBase: apiBase,
          clientRequestId: clientRequestId,
          attempt: attempt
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
          online: typeof navigator !== 'undefined' ? navigator.onLine : null
        });
        return new Promise(function (r) {
          setTimeout(r, 600 + Math.floor(Math.random() * 400));
        }).then(function () {
          return attemptOnce(attempt + 1);
        });
      }
      wrapped.message = classifyAiImageSubmitError(wrapped, {
        apiBase: apiBase,
        clientRequestId: clientRequestId,
        attempt: attempt
      });
      throw wrapped;
    });
  };
  return attemptOnce(1);
}

// 生成耗时计时器，支持 0.1s 精度（对齐 beautifului.dev Loading State）
const ChatTimer = ({
  startedAt,
  precise
}) => {
  const [elapsedMs, setElapsedMs] = React.useState(Math.max(0, Date.now() - startedAt));
  React.useEffect(() => {
    const interval = precise ? 100 : 1000;
    const id = setInterval(() => setElapsedMs(Math.max(0, Date.now() - startedAt)), interval);
    return () => clearInterval(id);
  }, [startedAt, precise]);
  const totalSec = elapsedMs / 1000;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const text = precise ? m > 0 ? m + 'm ' + s.toFixed(1).padStart(4, '0') + 's' : s.toFixed(1) + 's' : m > 0 ? m + 'm ' + String(Math.floor(s)).padStart(2, '0') + 's' : Math.floor(s) + 's';
  return React.createElement('span', {
    className: 'mono',
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
      flexShrink: 0
    }
  }, text);
};

// 3×3 Pixel-grid loader（参考 beautifului.dev Loading State）
const PixelGridLoader = ({
  large
}) => React.createElement('span', {
  className: large ? 'df-pixel-grid is-lg' : 'df-pixel-grid',
  'aria-hidden': 'true'
}, Array.from({
  length: 9
}).map(function (_, idx) {
  return React.createElement('span', {
    key: idx
  });
}));
function parseAspectRatioCss(raw) {
  var s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'auto') return '1 / 1';
  var m = s.match(/^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/);
  if (!m) return '1 / 1';
  var w = parseFloat(m[1]),
    h = parseFloat(m[2]);
  if (!(w > 0 && h > 0)) return '1 / 1';
  // 防止极端细长比例撑爆对话气泡
  var ratio = Math.max(0.56, Math.min(1.85, w / h));
  return ratio.toFixed(3) + ' / 1';
}

// 数学曲线动力学加载图标（10 · 透镜焦散 Lens Caustic / Nephroid）
const MathCurveLoader = ({
  size,
  seed,
  color
}) => {
  var svgRef = React.useRef(null);
  var groupRef = React.useRef(null);
  var pathRef = React.useRef(null);
  var circlesRef = React.useRef([]);
  var numericSeed = Number(seed) || 0;
  var pxSize = Number(size) || 36;
  var TRAILS = 2;
  var PARTICLES_PER_TRAIL = 28;
  var TOTAL_PARTICLES = TRAILS * PARTICLES_PER_TRAIL;
  React.useEffect(function () {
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
    var phaseOffset = numericSeed * 0.23 % 1;
    var startTime = performance.now();
    var visible = true;
    var raf = 0;
    var samplePoint = function (progress, pulse) {
      var t = progress * Math.PI * 2;
      var k = 0.22 + pulse * 0.14;
      var x = (Math.cos(t) * (1 - k) + k * Math.cos(3 * t)) * 35;
      var y = (Math.sin(t) * (1 + k * 0.5) - k * Math.sin(3 * t)) * 32;
      return {
        x: 50 + x,
        y: 50 + y
      };
    };
    var buildPath = function (pulse) {
      var parts = new Array(PATH_STEPS + 1);
      for (var i = 0; i <= PATH_STEPS; i++) {
        var pt = samplePoint(i / PATH_STEPS, pulse);
        parts[i] = (i === 0 ? 'M ' : 'L ') + pt.x.toFixed(2) + ' ' + pt.y.toFixed(2);
      }
      return parts.join(' ');
    };
    var io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (entries) {
      visible = !entries[0] || entries[0].isIntersecting;
    }, {
      rootMargin: '64px'
    }) : null;
    if (io) io.observe(svg);
    var renderFrame = function (now) {
      var time = reduceMotion ? 0 : now - startTime;
      var progress = (time + phaseOffset * DURATION_MS) % DURATION_MS / DURATION_MS;
      var pulseProgress = (time + phaseOffset * PULSE_DURATION_MS) % PULSE_DURATION_MS / PULSE_DURATION_MS;
      var pulse = (Math.sin(pulseProgress * Math.PI * 2) + 1) / 2;
      var rotation = -((time + phaseOffset * ROTATION_DURATION_MS) % ROTATION_DURATION_MS / ROTATION_DURATION_MS) * 360;
      group.setAttribute('transform', 'rotate(' + rotation.toFixed(2) + ' 50 50)');
      path.setAttribute('d', buildPath(pulse));
      for (var tr = 0; tr < TRAILS; tr++) {
        var offset = tr / TRAILS;
        for (var i = 0; i < PARTICLES_PER_TRAIL; i++) {
          var node = circlesRef.current[tr * PARTICLES_PER_TRAIL + i];
          if (!node) continue;
          var tail = i / (PARTICLES_PER_TRAIL - 1);
          var p = ((progress + offset - tail * TRAIL_SPAN) % 1 + 1) % 1;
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
      return function () {
        if (io) io.disconnect();
      };
    }
    var tick = function (now) {
      raf = window.requestAnimationFrame(tick);
      if (!visible) return;
      renderFrame(now);
    };
    raf = window.requestAnimationFrame(tick);
    return function () {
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
    style: {
      color: color || '#94a3b8',
      display: 'block',
      flexShrink: 0
    }
  }, React.createElement('g', {
    ref: groupRef
  }, React.createElement('path', {
    ref: pathRef,
    stroke: 'currentColor',
    strokeWidth: 3.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    opacity: 0.09
  }), Array.from({
    length: TOTAL_PARTICLES
  }).map(function (_, i) {
    return React.createElement('circle', {
      key: i,
      ref: function (el) {
        circlesRef.current[i] = el;
      },
      fill: 'currentColor'
    });
  })));
};

// 动态创意图片占位符（克制柔光 + 数学曲线动力学加载）
const CreativeImagePlaceholder = ({
  aspectRatio,
  compact,
  seed
}) => {
  var cssRatio = parseAspectRatioCss(aspectRatio);
  var idx = Number(seed) || 0;
  var phaseDelay = (-(idx % 5 * 1.65)).toFixed(2) + 's';
  var sweepDelay = (-(idx % 5 * 0.85)).toFixed(2) + 's';
  return React.createElement('div', {
    className: 'df-gen-canvas',
    style: compact ? {
      aspectRatio: cssRatio,
      minHeight: 104
    } : {
      aspectRatio: cssRatio,
      minHeight: 168,
      maxHeight: 270
    }
  }, React.createElement('div', {
    className: 'df-gen-aurora',
    'aria-hidden': 'true'
  }, React.createElement('span', {
    className: 'df-gen-orb is-a',
    style: {
      animationDelay: phaseDelay
    }
  }), React.createElement('span', {
    className: 'df-gen-orb is-b',
    style: {
      animationDelay: phaseDelay
    }
  }), React.createElement('span', {
    className: 'df-gen-sweep',
    style: {
      animationDelay: sweepDelay
    }
  })), React.createElement('div', {
    className: 'df-gen-center'
  }, React.createElement(MathCurveLoader, {
    size: compact ? 28 : 34,
    seed: idx
  }), React.createElement('span', {
    className: compact ? 'df-gen-label is-compact' : 'df-gen-label'
  }, '正在生成', React.createElement('span', {
    className: 'df-pending-dots',
    'aria-hidden': 'true'
  }, React.createElement('span', null, '.'), React.createElement('span', null, '.'), React.createElement('span', null, '.')))));
};
const REVEAL_RETRY_DELAYS = [1000, 3000, 8000];
const REVEAL_LOAD_TIMEOUT = 25000;
function buildRevealRetryUrl(source, attempt, retryNonce) {
  var raw = String(source || '');
  if (!raw || !attempt && !retryNonce) return raw;
  if (raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  try {
    var origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost';
    var url = new URL(raw, origin);
    if (url.origin !== origin && !raw.startsWith('/')) return raw;
    url.searchParams.set('_imgRetry', String(attempt) + '-' + String(retryNonce || 0));
    return raw.startsWith('/') && !raw.startsWith('//') ? url.pathname + url.search + url.hash : url.toString();
  } catch (e) {
    return raw;
  }
}

// 真实图片柔焦显影组件：加载前为柔光流光底，onLoad 后平滑清晰显影；失败时有界重试 + 网络恢复自愈 + 可点击重试
const RevealImage = ({
  src,
  alt,
  aspectRatio,
  onClick,
  dragProps,
  style
}) => {
  var _s = React.useState('loading');
  var status = _s[0],
    setStatus = _s[1];
  var _a = React.useState(0);
  var attempt = _a[0],
    setAttempt = _a[1];
  var _n = React.useState(0);
  var retryNonce = _n[0],
    setRetryNonce = _n[1];
  var _v = React.useState(true);
  var showVeil = _v[0],
    setShowVeil = _v[1];
  var imgRef = React.useRef(null);
  var failRef = React.useRef(function () {});
  React.useEffect(function () {
    setAttempt(0);
    setRetryNonce(0);
    setStatus('loading');
    setShowVeil(true);
  }, [src]);
  React.useEffect(function () {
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
    var triggerFail = function () {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (attempt < REVEAL_RETRY_DELAYS.length) {
        retryTimer = setTimeout(function () {
          if (active) setAttempt(function (prev) {
            return prev + 1;
          });
        }, REVEAL_RETRY_DELAYS[attempt]);
      } else {
        setShowVeil(false);
        setStatus('failed');
      }
    };
    var timeoutId = setTimeout(triggerFail, REVEAL_LOAD_TIMEOUT);
    failRef.current = triggerFail;
    var handleLoad = function () {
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
        if (img.naturalWidth > 0) handleLoad();else triggerFail();
      }
    }
    return function () {
      active = false;
      clearTimeout(timeoutId);
      if (retryTimer) clearTimeout(retryTimer);
      if (img) {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', triggerFail);
      }
    };
  }, [src, attempt, retryNonce]);
  React.useEffect(function () {
    if (status !== 'loaded' || !showVeil) return;
    var timer = setTimeout(function () {
      setShowVeil(false);
    }, 560);
    return function () {
      clearTimeout(timer);
    };
  }, [status, showVeil]);
  React.useEffect(function () {
    if (typeof window === 'undefined') return;
    var onOnline = function () {
      if (status === 'failed') {
        setAttempt(0);
        setRetryNonce(function (n) {
          return n + 1;
        });
      }
    };
    window.addEventListener('online', onOnline);
    return function () {
      window.removeEventListener('online', onOnline);
    };
  }, [status]);
  var loaded = status === 'loaded';
  var failed = status === 'failed';
  var effectiveSrc = buildRevealRetryUrl(src, attempt, retryNonce);
  return React.createElement(React.Fragment, null, React.createElement('img', Object.assign({}, dragProps || {}, {
    key: String(src || '') + ':' + attempt + ':' + retryNonce,
    ref: imgRef,
    src: effectiveSrc,
    alt: alt,
    className: 'df-reveal-img ' + (loaded ? 'is-loaded' : 'is-loading'),
    onError: function () {
      failRef.current();
    },
    onClick: loaded ? onClick : undefined,
    style: Object.assign({
      display: failed ? 'none' : 'block',
      width: '100%',
      cursor: loaded ? 'zoom-in' : 'default',
      minHeight: loaded ? undefined : 100,
      aspectRatio: loaded ? undefined : parseAspectRatioCss(aspectRatio)
    }, style || {})
  })), !failed && showVeil ? React.createElement('div', {
    className: 'df-gen-aurora' + (loaded ? ' is-fading' : ''),
    'aria-hidden': 'true',
    style: {
      zIndex: 1,
      background: 'linear-gradient(155deg, #f9fafc 0%, #f4f6fa 100%)'
    }
  }, React.createElement('span', {
    className: 'df-gen-orb is-a'
  }), React.createElement('span', {
    className: 'df-gen-orb is-b'
  })) : null, failed ? React.createElement('button', {
    type: 'button',
    title: '图片加载失败，点击重试',
    'aria-label': '图片加载失败，点击重试',
    onClick: function (e) {
      e.stopPropagation();
      setAttempt(0);
      setRetryNonce(function (n) {
        return n + 1;
      });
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
      padding: '10px 8px'
    }
  }, React.createElement(I.refresh, {
    size: 15,
    style: {
      color: '#64748b'
    }
  }), React.createElement('span', {
    style: {
      fontSize: 11,
      color: '#64748b'
    }
  }, '加载失败，点击重试')) : null);
};
const Avatar = ({
  who,
  user
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const username = user ? user.nickname || user.username || '' : '';
  // 头像地址带版本号，个人设置里换头像后立即生效
  const avatarUrl = user && user.avatar_url ? user.avatar_url : '';
  React.useEffect(function () {
    setImgFailed(false);
  }, [avatarUrl]);
  if (who === 'ai') {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        width: 22,
        height: 22,
        borderRadius: 6,
        flexShrink: 0,
        background: 'linear-gradient(135deg, var(--ink), oklch(0.3 0.08 275))',
        color: 'white',
        display: 'grid',
        placeItems: 'center'
      }
    }, /*#__PURE__*/React.createElement(I.sparkles, {
      size: 11,
      stroke: 2
    }));
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 6,
      flexShrink: 0,
      background: 'oklch(0.82 0.07 200)',
      color: 'oklch(0.3 0.05 200)',
      fontSize: 10.5,
      fontWeight: 600,
      display: 'grid',
      placeItems: 'center',
      overflow: 'hidden'
    }
  }, avatarUrl && !imgFailed ? /*#__PURE__*/React.createElement("img", {
    src: avatarUrl,
    alt: username,
    onError: () => setImgFailed(true),
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover'
    }
  }) : username ? username[0].toUpperCase() : '我');
};

// continued：紧跟在同一发送者后面的消息，不再重复头像和名字，并收紧上方间距
const Bubble = ({
  who,
  children,
  meta,
  user,
  continued
}) => /*#__PURE__*/React.createElement("div", {
  className: "df-msg-in",
  style: {
    display: 'flex',
    gap: 8,
    alignItems: 'flex-start',
    flexDirection: who === 'user' ? 'row-reverse' : 'row',
    marginTop: continued ? -4 : 0
  }
}, continued ? /*#__PURE__*/React.createElement("div", {
  style: {
    width: 22,
    flexShrink: 0
  }
}) : /*#__PURE__*/React.createElement(Avatar, {
  who: who,
  user: user
}), /*#__PURE__*/React.createElement("div", {
  style: {
    flex: who === 'ai' ? 1 : undefined,
    maxWidth: 'calc(100% - 30px)',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    alignItems: who === 'user' ? 'flex-end' : 'flex-start'
  }
}, meta && !continued && /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontWeight: 600,
    color: 'var(--ink-2)',
    lineHeight: 1.3
  }
}, meta), children));

// 简易 Markdown → HTML 渲染（支持代码块、引用、分割线、粗体、斜体、行内代码、列表、标题、链接）
const renderMarkdown = text => {
  if (!text) return '';
  let html = String(text);
  // 1. 提取 fenced code blocks，避免内部被行内规则误伤
  const codeBlocks = [];
  html = html.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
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
  html = html.replace(/(?:^- .+(?:\n|$))+/gm, function (block) {
    const items = block.trim().split('\n').map(function (line) {
      return '<li>' + line.replace(/^- /, '') + '</li>';
    }).join('');
    return '<ul>' + items + '</ul>';
  });
  html = html.replace(/(?:^\d+\. .+(?:\n|$))+/gm, function (block) {
    const items = block.trim().split('\n').map(function (line) {
      return '<li>' + line.replace(/^\d+\. /, '') + '</li>';
    }).join('');
    return '<ol>' + items + '</ol>';
  });
  // 7. 换行（避免在块级标签紧邻处插多余 <br/>）
  html = html.replace(/\n/g, '<br/>');
  html = html.replace(/(<\/(?:h1|h2|h3|ul|ol|blockquote|pre)>|<hr\/>)<br\/>/g, '$1');
  html = html.replace(/<br\/>(<(?:h1|h2|h3|ul|ol|blockquote|pre|hr))/g, '$1');
  // 8. 还原代码块
  html = html.replace(/\u0000CODEBLOCK(\d+)\u0000/g, function (_, idx) {
    return codeBlocks[Number(idx)] || '';
  });
  return html;
};
const TextBubble = ({
  who,
  children,
  markdown
}) => {
  const content = markdown && who === 'ai' ? renderMarkdown(children) : children;
  const renderUserSkillText = function (value) {
    const raw = String(value || '');
    const match = raw.match(/^(\$[A-Za-z0-9_-]+)(\s+)([\s\S]*)$/);
    if (!match) return raw;
    return React.createElement(React.Fragment, null, React.createElement('span', {
      style: {
        color: 'oklch(0.76 0.14 265)',
        fontWeight: 700
      }
    }, match[1]), match[2], React.createElement('span', null, match[3]));
  };
  if (who === 'user') {
    return /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        lineHeight: 1.55,
        padding: '9px 13px',
        borderRadius: '14px 14px 4px 14px',
        background: 'var(--ink)',
        color: 'white',
        boxShadow: '0 2px 8px rgba(20, 22, 40, 0.10)',
        maxWidth: '100%',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word'
      }
    }, renderUserSkillText(content));
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      lineHeight: 1.68,
      padding: '2px 0',
      color: 'var(--ink)',
      maxWidth: '100%',
      wordBreak: 'break-word'
    }
  }, markdown ? /*#__PURE__*/React.createElement("div", {
    className: "df-md",
    dangerouslySetInnerHTML: {
      __html: content
    }
  }) : content);
};
const copyTextToClipboard = async text => {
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
const CopyableTextBubble = ({
  who,
  text,
  markdown
}) => {
  const [hovered, setHovered] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const copyValue = String(text || '');
  const onCopy = React.useCallback(async function (e) {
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
  return /*#__PURE__*/React.createElement("div", {
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    style: {
      maxWidth: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: who === 'user' ? 'flex-end' : 'flex-start',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(TextBubble, {
    who: who,
    markdown: markdown
  }, copyValue), copyValue && /*#__PURE__*/React.createElement("button", {
    type: "button",
    title: copied ? '已复制' : '复制消息',
    "aria-label": copied ? '已复制' : '复制消息',
    onClick: onCopy,
    style: {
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
      lineHeight: 1
    }
  }, copied ? /*#__PURE__*/React.createElement(I.check, {
    size: 11
  }) : /*#__PURE__*/React.createElement(I.copy, {
    size: 11
  })));
};

// 带反馈的复制按钮组件
var CopyButton2 = function (props) {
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
    onClick: async function (e) {
      e.preventDefault();
      e.stopPropagation();
      try {
        var ok = await copyTextToClipboard(value);
        if (!ok) throw new Error('copy_failed');
        setCopyFailed(false);
        setCopied(true);
        setTimeout(function () {
          setCopied(false);
        }, 2000);
      } catch (err) {
        console.warn('copy json failed', err);
        window.dfError(err, '浏览器暂时无法复制，请稍后再试。');
        setCopied(false);
        setCopyFailed(true);
        setTimeout(function () {
          setCopyFailed(false);
        }, 2000);
      }
    },
    style: {
      fontSize: 11,
      padding: '4px 10px',
      borderRadius: 7,
      fontWeight: 500,
      background: copyFailed ? 'var(--warn-soft)' : copied ? 'var(--ok-soft)' : 'var(--ink)',
      color: copyFailed ? 'var(--warn-ink)' : copied ? 'var(--ok-ink)' : 'white',
      border: '1px solid ' + (copyFailed ? 'var(--warn-line)' : copied ? 'var(--ok-line)' : 'var(--ink)'),
      cursor: value ? 'pointer' : 'default',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      opacity: value ? 1 : 0.45,
      flexShrink: 0,
      transition: 'background 160ms ease, color 160ms ease, border-color 160ms ease'
    }
  }, React.createElement(copied ? I.check : I.copy, {
    size: 10
  }), copyFailed ? '复制失败' : copied ? '已复制 ' + (props.label || '') : '复制 ' + (props.label || 'JSON'));
};

// 聊天里的图片拖到画布：画布 iframe 同源，按这个类型读出图片地址再自动置入
const CANVAS_IMAGE_DRAG_TYPE = 'application/x-designflow-image';
const canvasDragProps = url => url ? {
  draggable: true,
  onDragStart: function (e) {
    try {
      e.dataTransfer.setData(CANVAS_IMAGE_DRAG_TYPE, new URL(url, window.location.origin).toString());
      e.dataTransfer.effectAllowed = 'copy';
    } catch (err) {}
  }
} : {};
const InlineRefStrip = ({
  items,
  compact
}) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, items.map((src, idx) => /*#__PURE__*/React.createElement("img", _extends({
    key: idx,
    src: src,
    alt: '参考图 ' + (idx + 1)
  }, canvasDragProps(src), {
    style: {
      width: compact ? 44 : 48,
      height: compact ? 44 : 48,
      borderRadius: 6,
      objectFit: 'cover',
      border: '1px solid var(--line-2)',
      background: 'var(--panel)'
    }
  }))));
};
const BriefCard = ({
  brief,
  contract,
  completeness
}) => {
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
  return /*#__PURE__*/React.createElement("div", {
    style: {
      borderRadius: 10,
      padding: 12,
      width: '100%',
      background: isConfirmed ? 'var(--accent-soft)' : 'var(--panel)',
      border: '1px solid ' + (isConfirmed ? 'var(--accent)' : 'var(--line-2)'),
      transition: 'background 200ms, border-color 200ms'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 12,
    style: {
      color: 'var(--accent)'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, "\u521B\u610F\u65B9\u6848 Brief"), isConfirmed && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      padding: '1px 6px',
      borderRadius: 99,
      background: 'var(--accent)',
      color: '#fff',
      fontWeight: 500
    }
  }, "\u5DF2\u786E\u8BA4")), score !== null && /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      padding: '2px 6px',
      borderRadius: 4,
      background: 'var(--panel-2)'
    }
  }, "\u5B8C\u6574\u5EA6 ", score, "/100")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'auto 1fr',
      gap: '6px 12px',
      fontSize: 12
    }
  }, rows.map(([k, v]) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: k
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      color: 'var(--ink-3)',
      fontSize: 11,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      alignSelf: 'flex-start',
      paddingTop: 2,
      whiteSpace: 'nowrap'
    }
  }, k), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--ink)',
      lineHeight: 1.5
    }
  }, v)))));
};

// ---------- ThinkingBlock（Agent 思考过程折叠展示）----------

const ThinkingBlock = ({
  text
}) => {
  var _s = React.useState(false);
  var open = _s[0];
  var setOpen = _s[1];
  if (!text || !text.trim()) return null;
  var charCount = text.trim().length;
  return /*#__PURE__*/React.createElement("div", {
    className: "df-disclosure",
    style: {
      marginBottom: 6,
      maxWidth: '100%'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-disclosure-btn",
    onClick: function () {
      setOpen(!open);
    },
    "aria-expanded": open
  }, /*#__PURE__*/React.createElement("svg", {
    width: "11",
    height: "11",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "var(--ink-3)",
    strokeWidth: "2",
    strokeLinecap: "round",
    style: {
      transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
      transition: 'transform 180ms ease',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "m9 18 6-6-6-6"
  })), /*#__PURE__*/React.createElement(I.sparkles, {
    size: 11,
    style: {
      color: 'var(--ink-3)',
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: 'var(--ink-2)'
    }
  }, "\u601D\u8003\u8FC7\u7A0B"), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      marginLeft: 'auto',
      fontSize: 10.5,
      color: 'var(--ink-3)'
    }
  }, charCount, " \u5B57")), open && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '9px 12px 10px',
      fontSize: 12,
      lineHeight: 1.62,
      color: 'var(--ink-2)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      maxHeight: 220,
      overflowY: 'auto',
      borderTop: '1px solid var(--line-2)',
      background: 'var(--panel)'
    }
  }, text));
};
const PromptTraceBlock = ({
  title,
  text,
  autoCollapse
}) => {
  var _s = React.useState(!autoCollapse);
  var open = _s[0];
  var setOpen = _s[1];
  const userToggledRef = React.useRef(false);
  const bodyRef = React.useRef(null);
  React.useEffect(function () {
    if (autoCollapse && !userToggledRef.current) setOpen(false);
  }, [autoCollapse]);
  React.useEffect(function () {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [text, open]);
  if (!text || !String(text).trim()) return null;
  let parsed = null;
  try {
    parsed = JSON.parse(String(text));
  } catch (e) {
    parsed = null;
  }
  const steps = parsed && Array.isArray(parsed.steps) ? parsed.steps : [];
  const rules = parsed && Array.isArray(parsed.applied_rules) ? parsed.applied_rules : [];
  const finalPrompt = parsed && parsed.final_prompt ? String(parsed.final_prompt) : String(text);
  const negativePrompt = parsed && parsed.negative_prompt ? String(parsed.negative_prompt) : '';
  return /*#__PURE__*/React.createElement("div", {
    className: "df-disclosure",
    style: {
      marginBottom: 4,
      maxWidth: '100%'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-disclosure-btn",
    onClick: function () {
      userToggledRef.current = true;
      setOpen(!open);
    },
    "aria-expanded": open
  }, /*#__PURE__*/React.createElement("svg", {
    width: "11",
    height: "11",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "var(--ink-3)",
    strokeWidth: "2",
    strokeLinecap: "round",
    style: {
      transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
      transition: 'transform 180ms ease',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "m9 18 6-6-6-6"
  })), /*#__PURE__*/React.createElement(I.wand, {
    size: 11,
    style: {
      color: 'var(--accent)',
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: 'var(--ink-2)'
    }
  }, title || '生图 Prompt'), steps.length > 0 && /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      marginLeft: 'auto',
      fontSize: 10.5,
      color: 'var(--ink-3)'
    }
  }, steps.length, " \u6B65")), open && /*#__PURE__*/React.createElement("div", {
    ref: bodyRef,
    style: {
      padding: '10px 12px',
      fontSize: 12,
      lineHeight: 1.6,
      color: 'var(--ink-2)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      maxHeight: 240,
      overflowY: 'auto',
      borderTop: '1px solid var(--line-2)',
      background: 'var(--panel)'
    }
  }, parsed ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, steps.length > 0 ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }
  }, "\u89E3\u8BFB\u6B65\u9AA4"), steps.map(function (step, idx) {
    return /*#__PURE__*/React.createElement("div", {
      key: idx,
      style: {
        display: 'flex',
        gap: 7,
        padding: '2px 0'
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        color: 'var(--accent)',
        minWidth: 14,
        fontSize: 11
      }
    }, idx + 1), /*#__PURE__*/React.createElement("span", null, step));
  })) : null, rules.length > 0 ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }
  }, "\u91C7\u7528\u89C4\u5219"), rules.map(function (rule, idx) {
    return /*#__PURE__*/React.createElement("div", {
      key: idx,
      style: {
        padding: '2px 0'
      }
    }, "\xB7 ", rule);
  })) : null, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }
  }, "\u6700\u7EC8\u4F20\u9012\u7ED9\u751F\u56FE"), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '7px 9px',
      borderRadius: 7,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      color: 'var(--ink)'
    }
  }, finalPrompt)), negativePrompt ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }
  }, "\u907F\u514D"), /*#__PURE__*/React.createElement("div", null, negativePrompt)) : null) : String(text)));
};
const getThinkingPreview = message => {
  return String(message || '').trim() || '正在连接 Agent...';
};

// ---------- LogBox（极简可折叠进度日志）----------

const LogBox = ({
  logs,
  running
}) => {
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
  const latestDisplay = latestRaw.includes('/') && (latestRaw.includes('.png') || latestRaw.includes('.py') || latestRaw.includes('\\')) ? latestRaw.split(/[/\\]/).pop() : latestRaw;
  return /*#__PURE__*/React.createElement("div", {
    className: "df-disclosure",
    style: {
      maxWidth: '100%'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-disclosure-btn",
    onClick: () => setOpen(v => !v),
    "aria-expanded": open
  }, /*#__PURE__*/React.createElement("svg", {
    width: "11",
    height: "11",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "var(--ink-3)",
    strokeWidth: "2",
    strokeLinecap: "round",
    style: {
      transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
      transition: 'transform 180ms ease',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "m9 18 6-6-6-6"
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: 'var(--ink-2)',
      flexShrink: 0
    }
  }, "\u8FDB\u5EA6\u65E5\u5FD7"), !open && latestDisplay && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, latestDisplay), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      marginLeft: 'auto',
      fontSize: 10.5,
      color: 'var(--ink-3)',
      flexShrink: 0
    }
  }, visibleLogs.length, " \u6B65")), open && /*#__PURE__*/React.createElement("div", {
    ref: listRef,
    style: {
      maxHeight: 150,
      overflowY: 'auto',
      padding: '6px 0',
      borderTop: '1px solid var(--line-2)',
      background: 'var(--panel)'
    }
  }, visibleLogs.map((log, i) => {
    const isError = log.includes('失败') || log.includes('Error') || log.includes('error');
    const isOk = log.includes('完成') || log.includes('就绪') || log.includes('保存') || log.trim().startsWith('✓');
    const isPath = log.includes('/') && (log.includes('.png') || log.includes('.py') || log.includes('\\'));
    const display = isPath ? log.split(/[/\\]/).pop() : log;
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        padding: '2.5px 11px',
        fontSize: 11.5,
        lineHeight: 1.5,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        color: isError ? 'var(--warn-ink)' : isOk ? 'var(--ink-2)' : 'var(--ink-3)',
        display: 'flex',
        gap: 7,
        alignItems: 'baseline'
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: isError ? 'var(--warn-ink)' : isOk ? 'var(--ok-ink)' : 'var(--ink-3)',
        flexShrink: 0
      }
    }, "\u203A"), /*#__PURE__*/React.createElement("span", {
      style: {
        wordBreak: 'break-word'
      }
    }, display));
  })));
};

// ---------- States ----------

const GREETINGS = [{
  title: '今天想设计点什么？',
  sub: '上传产品图、参考图、品牌素材，或者直接输入描述。'
}, {
  title: '想要生成一张海报吗？',
  sub: '使用 GPT Image 2.6，直接描述你想要的画面。'
}, {
  title: '需要编辑图像？',
  sub: '使用 Nano Banana Pro，上传图片后描述修改需求。'
}, {
  title: '来合成特殊品吧',
  sub: '在功能里选择「特殊品」，输入货号和文案即可一键合成。'
}, {
  title: '忘了怎么用？',
  sub: '在功能里选择「问答」，直接提问就能找到答案。'
}];
const pickGreeting = () => GREETINGS[Math.floor(Math.random() * GREETINGS.length)];

// 欢迎页的技能列表：普通模式和 Agent 模式共用
const WelcomeSkills = ({
  agentSkills,
  onPickSkill,
  onUploadSkill,
  onDeleteSkill,
  skillUploading
}) => {
  const skillFileRef = React.useRef(null);
  const [hoverSkill, setHoverSkill] = React.useState('');
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      maxWidth: 300,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 2px'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u6280\u80FD"), onUploadSkill && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      if (skillFileRef.current) skillFileRef.current.click();
    },
    disabled: skillUploading,
    title: "\u4E0A\u4F20\u6280\u80FD\uFF1A\u5305\u542B SKILL.md \u7684 .zip / .skill\uFF0C\u6216\u5355\u4E2A .md \u6587\u4EF6",
    "aria-label": "\u4E0A\u4F20\u6280\u80FD",
    style: {
      width: 20,
      height: 20,
      padding: 0,
      display: 'grid',
      placeItems: 'center',
      borderRadius: 5,
      color: 'var(--ink-3)',
      cursor: skillUploading ? 'default' : 'pointer'
    },
    onMouseEnter: e => {
      e.currentTarget.style.background = 'var(--panel-2)';
      e.currentTarget.style.color = 'var(--ink)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'transparent';
      e.currentTarget.style.color = 'var(--ink-3)';
    }
  }, /*#__PURE__*/React.createElement(I.plus, {
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    ref: skillFileRef,
    type: "file",
    accept: ".zip,.skill,.md",
    style: {
      display: 'none'
    },
    onChange: e => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file && onUploadSkill) onUploadSkill(file);
    }
  })), (agentSkills || []).map(skill => /*#__PURE__*/React.createElement("div", {
    key: skill.name,
    style: {
      position: 'relative'
    },
    onMouseEnter: () => setHoverSkill(skill.name),
    onMouseLeave: () => setHoverSkill('')
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onPickSkill(skill),
    title: skill.summary || skill.description || skill.title || skill.name,
    style: {
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      gap: 9,
      padding: '9px 11px',
      borderRadius: 10,
      background: hoverSkill === skill.name ? 'var(--panel-2)' : 'var(--panel)',
      border: '1px solid ' + (hoverSkill === skill.name ? 'var(--line)' : 'var(--line-2)'),
      textAlign: 'left',
      fontSize: 12,
      lineHeight: 1.5,
      color: 'var(--ink)',
      transition: 'border-color 120ms, background 120ms',
      paddingRight: skill.scope === 'user' ? 34 : 11
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--ink-3)',
      display: 'inline-flex',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.wand, {
    size: 13
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, skill.title || skill.name), skill.scope === 'user' && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      color: 'var(--ink-3)',
      border: '1px solid var(--line-2)',
      borderRadius: 4,
      padding: '0 4px',
      flexShrink: 0
    }
  }, "\u6211\u7684"), (skill.summary || skill.scope === 'user' && skill.description) && /*#__PURE__*/React.createElement("span", {
    style: {
      flex: '1 1 0',
      color: 'var(--ink-3)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, skill.summary || skill.description)), skill.scope === 'user' && onDeleteSkill && hoverSkill === skill.name && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onDeleteSkill(skill),
    title: "\u5220\u9664\u6280\u80FD",
    "aria-label": '删除技能 ' + (skill.title || skill.name),
    style: {
      position: 'absolute',
      right: 8,
      top: '50%',
      transform: 'translateY(-50%)',
      width: 22,
      height: 22,
      padding: 0,
      display: 'grid',
      placeItems: 'center',
      borderRadius: 5,
      color: 'var(--ink-3)',
      cursor: 'pointer'
    },
    onMouseEnter: e => {
      e.currentTarget.style.color = 'var(--danger)';
      e.currentTarget.style.background = 'var(--panel)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.color = 'var(--ink-3)';
      e.currentTarget.style.background = 'transparent';
    }
  }, /*#__PURE__*/React.createElement(I.trash, {
    size: 12
  })))), skillUploading && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '9px 11px',
      borderRadius: 10,
      border: '1px dashed var(--line-2)',
      fontSize: 12,
      color: 'var(--ink-3)'
    }
  }, "\u6B63\u5728\u6DFB\u52A0\u6280\u80FD\u2026"));
};

// Agent 欢迎语：按时段、星期挑一句，带上用户名
const pickAgentGreeting = function (name, now) {
  var h = now.getHours(),
    day = now.getDay();
  var hi = h < 5 ? '夜深了' : h < 9 ? '早上好' : h < 12 ? '上午好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  var pool = ['今天有什么想法', hi + '，今天有什么目标', hi + '，想做点什么图'];
  if (h < 5 || h >= 22) pool = ['夜深了，还在忙吗', '这么晚还在做图，辛苦了'];else if (h >= 12 && h < 14) pool.push('中午好，吃过饭了吗');else if (h >= 18) pool.push('晚上好，今天辛苦了');
  if (day === 1 && h < 12) pool.push('新的一周，今天有什么目标');
  if (day === 5 && h >= 14 && h < 22) pool.push('周五了，做完这张就轻松了');
  if ((day === 0 || day === 6) && h >= 5 && h < 22) pool.push('周末还在忙，辛苦了');
  var line = pool[Math.floor(Math.random() * pool.length)];
  return name ? line + '，' + name : line;
};
const AgentWelcome = ({
  skillProps,
  user
}) => {
  // Agent 模式专属欢迎页 —— 简约版
  var name = user ? String(user.nickname || user.username || '').trim() : '';
  var title = React.useMemo(function () {
    return pickAgentGreeting(name, new Date());
  }, [name]);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 13,
      background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.32 0.1 275) 100%)',
      color: 'white',
      display: 'grid',
      placeItems: 'center',
      boxShadow: '0 10px 24px rgba(20, 22, 40, 0.16), 0 0 0 4px oklch(0.55 0.22 275 / 0.08)'
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 19,
    stroke: 1.8
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      letterSpacing: '-0.015em',
      color: 'var(--ink)',
      textAlign: 'center'
    }
  }, title), skillProps && skillProps.onPickSkill ? /*#__PURE__*/React.createElement(WelcomeSkills, skillProps) : null));
};
const AGENT2_INTERNAL_TOOL_CODES = {
  submission_rejected: true,
  submission_needs_confirmation: true,
  skill_not_authorized: true,
  internal_validation: true
};
const AGENT2_INTERNAL_ERROR_RE = /尚未付费提交|尚未提交生图|尚未提交|请勿超量付费|不要追问|不得跳过|不要跳过|不要反复|请修正|请保留.{0,12}修正|请按.{0,14}修正|请重新核对|请重试核对|先不要核对|回复一句已收到|请向用户询问|问用户哪张|把它的\s*ID\s*填进|请使用对话里出现过的图片\s*ID|不得保存错误偏好|不要加载技能|未授权本轮使用该技能|请先抠图（remove_background）|请按模型分批生成|自动返修|已达到技能返修上限|技能参考图不能放在|这一轮要用技能参考图|技能套图每张输出|带编号的参考图必须保持|遗漏本轮用户明确指定的参考图|参考图\s*ID\s*重复|提示词引用了|这一轮指定了人物|返修对象或参考图不匹配|本轮只明确指定了一张参考图|参考图职责预检|提交内容与用户要求不一致|提交内容核对未得到有效结果|参考图用途需要用户确认|默认生图模型已被用户记忆禁用|所有可用生图模型均已被用户记忆禁用|用户明确指定\s+\w+=|用户指定的模型是|用户要求\s*\d+\s*张，本轮已提交|参数不是合法的\s*JSON|没有名为\s+.+\s+的工具|一次只能提一个问题|images\s*不能为空|一次最多生成|本轮最多生成|最多对照\s*\d+\s*张|只能是\s+|仅适用于\s+Seedream|Seedream\s*5\.5\s*仅支持|需要要核对的图片|请给出目标比例|颜色\s+.+\s+无法识别|原图已经是这个比例|需要服装图片|服装图最多|不是表格，也不是用户上传的表格截图|文件不存在或不在技能目录内|不是技能目录里的图片|记忆中的模型与用户|\b(?:reference_image_ids|reference_roles|repair_of|aspect_ratio|expand_percent|image_ids|remove_background|use_skill_image|generate_image|ask_user|img_[a-zA-Z0-9_]+)\b/i;
const AGENT2_PY_EXCEPTION_RE = /^([A-Z][A-Za-z0-9_]*(?:Error|Exception))\s*:\s*/;
const AGENT2_BUG_EXCEPTION_KINDS = {
  KeyError: true,
  AttributeError: true,
  TypeError: true,
  IndexError: true,
  NameError: true,
  UnboundLocalError: true,
  ZeroDivisionError: true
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
  if (Array.isArray(result.images) && result.images.length || Array.isArray(result.files) && result.files.length || result.zip_url) {
    return false;
  }
  var isStepTool = Boolean(AGENT2_STEP_TOOLS[tool]);
  if (!isStepTool && Array.isArray(result.failed) && result.failed.length) return false;
  if (result.hidden === true || result.internal === true) return true;
  if (result.submitted === false) return true;
  if (result.code && AGENT2_INTERNAL_TOOL_CODES[result.code]) return true;
  if (result.clarification) return true;
  if (isStepTool && (result.error || Array.isArray(result.failed) && result.failed.length)) return true;
  var err = String(result.error || '').trim();
  if (!err) return false;
  var body = err.replace(AGENT2_PY_EXCEPTION_RE, '').trim();
  return AGENT2_INTERNAL_ERROR_RE.test(body);
}

// 准备类工具（加载技能、读资料、运行脚本、看图、记忆）连续出现时合并成一张步骤卡，避免一步占一行
const AGENT2_STEP_TOOLS = {
  analyze_image: true,
  load_skill: true,
  plan_skill: true,
  plan_workflow: true,
  read_skill_file: true,
  use_skill_image: true,
  run_skill_script: true,
  remember: true,
  list_shared_folder: true,
  read_table: true
};
const groupAgentSteps = function (messages) {
  var out = [];
  messages.forEach(function (m) {
    var last = out[out.length - 1];
    // 只作参考、不展示的素材库取图也是准备步骤；但已产出成品图/文件的卡片（例如 run_skill_script 拼版）不折叠，保证对话与灯箱可见
    var hiddenFetch = (m.tool === 'find_product_images' || m.tool === 'use_shared_images') && m.args && m.args.show === false;
    var hasDeliverableMedia = Array.isArray(m.images) && m.images.length > 0 || Array.isArray(m.files) && m.files.length > 0 || m.result && (Array.isArray(m.result.images) && m.result.images.length > 0 || Array.isArray(m.result.files) && m.result.files.length > 0);
    if (m.type === 'agent2-tool' && (hiddenFetch || AGENT2_STEP_TOOLS[m.tool] && !hasDeliverableMedia)) {
      if (last && last.type === 'agent2-steps') {
        last.steps.push(m);
        return;
      }
      out.push({
        who: 'ai',
        meta: 'Agent',
        type: 'agent2-steps',
        steps: [m]
      });
      return;
    }
    out.push(m);
  });
  return out.map(function (g) {
    return g.type === 'agent2-steps' && g.steps.length === 1 ? g.steps[0] : g;
  });
};
const agent2StepLabel = function (m) {
  var args = m.args || {};
  if (m.tool === 'remember') return {
    add: '记住',
    update: '更新记忆',
    'delete': '删除记忆'
  }[args.action] || '记忆';
  return AGENT2_TOOL_LABELS[m.tool] || m.tool;
};

// 收集当前会话所有已展示图片（单张生图、批量生图、Agent 工具出图），按会话视觉顺序供 Lightbox 左右切换
function collectSessionLightboxItems(groupedMessages, apiBase) {
  var items = [];
  var base = typeof apiBase === 'string' ? apiBase : typeof window !== 'undefined' && (window.API_BASE || window.location && window.location.origin) || '';
  var absUrl = function (u) {
    if (!u) return '';
    return u.charAt(0) === '/' ? base + u : u;
  };
  (groupedMessages || []).forEach(function (m, msgIdx) {
    if (!m) return;
    if (m.type === 'ai-image-generating') {
      var batchImages = Array.isArray(m.images) && m.images.length > 0 ? m.images : null;
      if (batchImages) {
        batchImages.forEach(function (im, bi) {
          if (!im || im.status !== 'done' || !im.url) return;
          var full = absUrl(im.url);
          var shown = absUrl(im.previewUrl || im.url);
          items.push({
            key: msgIdx + ':batch:' + bi,
            src: shown || full,
            downloadUrl: full,
            title: m.prompt || ''
          });
        });
      } else if (m.status === 'done' && m.imageUrl) {
        var full = absUrl(m.imageUrl);
        var shown = absUrl(m.previewUrl || m.imagePreviewUrl || m.imageUrl);
        items.push({
          key: msgIdx + ':single',
          src: shown || full,
          downloadUrl: full,
          title: m.prompt || ''
        });
      }
      return;
    }
    if (m.type === 'agent2-tool') {
      var toolImages = Array.isArray(m.images) ? m.images : [];
      if (!toolImages.length) return;
      var label = agent2StepLabel(m);
      toolImages.map(function (im, ii) {
        return {
          im: im,
          ii: ii,
          order: im && im.position != null ? im.position : ii
        };
      }).filter(function (entry) {
        return entry.im && entry.im.url;
      }).sort(function (a, b) {
        return a.order - b.order || a.ii - b.ii;
      }).forEach(function (entry) {
        var u = absUrl(entry.im.url);
        items.push({
          key: msgIdx + ':tool:' + entry.ii,
          src: u,
          downloadUrl: u,
          title: entry.im.label || label
        });
      });
    }
  });
  return items;
}
const agent2StepDetail = function (m) {
  var args = m.args || {};
  if (m.tool === 'read_skill_file' || m.tool === 'run_skill_script') return args.name || '';
  if (m.tool === 'use_skill_image' || m.tool === 'use_shared_images') {
    var countText = (args.paths || []).length + ' 张';
    return m.tool === 'use_skill_image' && args.name ? args.name + ' · ' + countText : countText;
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
const agent2StepDot = function (status, small) {
  if (status === 'running') return /*#__PURE__*/React.createElement(PixelGridLoader, null);
  var boxSize = small ? 13 : 15;
  var iconSize = small ? 8.5 : 9.5;
  if (status === 'failed') {
    return /*#__PURE__*/React.createElement("span", {
      style: {
        width: boxSize,
        height: boxSize,
        borderRadius: 99,
        background: 'var(--warn-soft)',
        color: 'var(--warn-ink)',
        display: 'grid',
        placeItems: 'center',
        fontSize: small ? 9 : 10,
        fontWeight: 700,
        lineHeight: 1,
        flexShrink: 0
      }
    }, "!");
  }
  if (status === 'stopped') {
    return /*#__PURE__*/React.createElement("span", {
      style: {
        width: boxSize,
        height: boxSize,
        borderRadius: 99,
        background: 'var(--panel-2)',
        border: '1px solid var(--line)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 5,
        height: 5,
        borderRadius: 1,
        background: 'var(--ink-3)'
      }
    }));
  }
  return /*#__PURE__*/React.createElement("span", {
    style: {
      width: boxSize,
      height: boxSize,
      borderRadius: 99,
      background: 'var(--ok-soft)',
      color: 'var(--ok-ink)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.check, {
    size: iconSize,
    stroke: 2.6
  }));
};
const AgentStepsCard = ({
  steps
}) => {
  const [open, setOpen] = React.useState(false);
  var running = steps.some(function (s) {
    return s.status === 'running';
  });
  var failed = steps.some(function (s) {
    return s.status === 'failed';
  });
  var status = running ? 'running' : failed ? 'failed' : steps[steps.length - 1].status;
  // 按出现顺序统计同类步骤：加载技能 · 读取技能资料 ×4 · 看图 ×3
  var counts = [];
  steps.forEach(function (s) {
    var label = agent2StepLabel(s);
    var hit = counts.find(function (c) {
      return c.label === label;
    });
    if (hit) hit.n += 1;else counts.push({
      label: label,
      n: 1
    });
  });
  var summary = counts.map(function (c) {
    return c.label + (c.n > 1 ? ' ×' + c.n : '');
  }).join(' · ');
  var totalMs = steps.reduce(function (sum, s) {
    return sum + (s.durationMs || 0);
  }, 0);
  var seconds = totalMs ? Math.max(1, Math.round(totalMs / 1000)) : 0;
  var firstStartedAt = steps[0] && steps[0].startedAt;
  var Chevron = open ? I.chevronDown : I.chevronRight;
  return /*#__PURE__*/React.createElement("div", {
    className: "df-step-inline",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      padding: '6px 9px',
      maxWidth: '100%',
      boxSizing: 'border-box'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function () {
      setOpen(!open);
    },
    "aria-expanded": open,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minWidth: 0,
      padding: 0,
      border: 0,
      background: 'none',
      cursor: 'pointer',
      textAlign: 'left',
      color: 'inherit'
    }
  }, agent2StepDot(status, false), /*#__PURE__*/React.createElement("span", {
    className: running ? 'df-shimmer-text' : undefined,
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink-2)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, summary), running && firstStartedAt ? /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(ChatTimer, {
    startedAt: firstStartedAt,
    precise: true
  })) : null, seconds && !running ? /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      marginLeft: 'auto',
      fontSize: 10.5,
      color: 'var(--ink-3)',
      flexShrink: 0
    }
  }, seconds, "s") : null, /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: running && firstStartedAt || seconds && !running ? 2 : 'auto',
      color: 'var(--ink-3)',
      display: 'inline-flex',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(Chevron, {
    size: 12
  }))), open ? /*#__PURE__*/React.createElement("div", {
    className: "df-step-rail",
    style: {
      paddingTop: 2,
      paddingBottom: 2
    }
  }, steps.map(function (s) {
    var detail = agent2StepDetail(s);
    var secs = s.durationMs ? Math.max(1, Math.round(s.durationMs / 1000)) : 0;
    var error = s.status === 'failed' && s.result && s.result.error && !isInternalAgentToolError(s.tool, s.result) ? sanitizeAgentToolError(s.result.error) : '';
    return /*#__PURE__*/React.createElement("div", {
      key: s.callId,
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 3
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        minWidth: 0
      }
    }, agent2StepDot(s.status, true), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11.5,
        fontWeight: 500,
        color: 'var(--ink-2)',
        flexShrink: 0
      }
    }, agent2StepLabel(s)), detail ? /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, detail) : null, secs ? /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        marginLeft: 'auto',
        fontSize: 10.5,
        color: 'var(--ink-3)',
        flexShrink: 0
      }
    }, secs, "s") : null), error ? /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: 'var(--warn-ink)',
        background: 'var(--warn-soft)',
        border: '1px solid var(--warn-line)',
        borderRadius: 6,
        padding: '5px 8px',
        lineHeight: 1.45,
        wordBreak: 'break-word'
      }
    }, error) : null);
  })) : null);
};

// Agent 调用工具的过程卡片：媒体型工具无外框、单图撑满宽、统一精致状态图标与文件行
const AgentToolCard = ({
  m,
  msgIdx,
  openImage
}) => {
  var running = m.status === 'running';
  var result = m.result || {};
  var images = m.images || [];
  // 卡片里用了多个模型，或用的不是默认模型时，标出每张实际请求的模型（来自任务记录，不是模型写的名称）
  var imageModels = images.map(function (im) {
    return im.model || '';
  }).filter(Boolean);
  var showModel = imageModels.some(function (x) {
    return x !== imageModels[0] || x !== 'gpt-image-2.6';
  });
  // 工具结果里的文件优先；等待超时后由后台补回的文件来自 artifact.created 事件
  var files = Array.isArray(result.files) && result.files.length ? result.files : m.files || [];
  var layerCount = result.layer_count || files[0] && files[0].layer_count || 0;
  var args = m.args || {};
  var label = m.tool === 'remember' ? {
    add: '记住',
    update: '更新记忆',
    'delete': '删除记忆'
  }[args.action] || '记忆' : AGENT2_TOOL_LABELS[m.tool] || m.tool;
  var summary = '';
  var priceCounts = null;
  if (m.tool === 'generate_image') {
    var count = (args.images || []).length;
    summary = (args.aspect_ratio && args.aspect_ratio !== 'auto' ? args.aspect_ratio : '') + (args.group_type === 'set' ? ' · 套图' : args.group_type === 'variant' ? ' · 多方案' : '');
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
    outfit_change: true,
    outpaint_image: true,
    upscale_image: true,
    remove_background: true,
    fill_background: true,
    special_compose: true
  };
  var doneIdx = {};
  images.forEach(function (im) {
    doneIdx[im.position || 0] = true;
  });
  var pendingSlots = [];
  if (running && m.tool === 'generate_image') {
    var reqImages = Array.isArray(args.images) && args.images.length > 0 ? args.images : [{}];
    reqImages.forEach(function (item, idx) {
      if (!doneIdx[idx]) pendingSlots.push({
        idx: idx,
        label: item && item.label || '',
        progress: (m.progress || {})[idx] || 0
      });
    });
  } else if (running && AGENT2_SINGLE_IMAGE_TOOLS[m.tool] && images.length === 0) {
    pendingSlots.push({
      idx: 0,
      label: label,
      progress: (m.progress || {})[0] || 0
    });
  }
  var totalMediaSlots = images.length + pendingSlots.length;
  var isMediaTool = m.tool === 'generate_image' || AGENT2_SINGLE_IMAGE_TOOLS[m.tool] || totalMediaSlots > 0;
  var isSingleMedia = totalMediaSlots === 1;
  var failedItems = Array.isArray(result.failed) ? result.failed : [];
  var seconds = m.durationMs ? Math.max(1, Math.round(m.durationMs / 1000)) : 0;
  var genCount = m.tool === 'generate_image' ? (args.images || []).length || images.length : 0;
  return /*#__PURE__*/React.createElement("div", {
    className: isMediaTool ? undefined : 'df-step-inline',
    style: isMediaTool ? {
      display: 'flex',
      flexDirection: 'column',
      gap: 7,
      paddingTop: 2,
      width: '100%'
    } : {
      display: 'flex',
      flexDirection: 'column',
      gap: 7,
      padding: compact ? '6px 9px' : '8px 10px',
      width: compact ? 'auto' : '100%',
      maxWidth: '100%',
      boxSizing: 'border-box'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minWidth: 0
    }
  }, agent2StepDot(m.status, false), /*#__PURE__*/React.createElement("span", {
    className: running ? 'df-shimmer-text' : undefined,
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--ink)',
      flexShrink: 0
    }
  }, label), summary ? /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, summary) : null, genCount > 1 ? /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)',
      background: 'var(--panel-2)',
      padding: '0 5px',
      borderRadius: 4,
      flexShrink: 0
    }
  }, "\xD7", genCount) : null, running && m.startedAt ? /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(ChatTimer, {
    startedAt: m.startedAt,
    precise: true
  })) : null, !running && seconds ? /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      marginLeft: 'auto',
      fontSize: 10.5,
      color: 'var(--ink-3)',
      background: 'var(--panel-2)',
      padding: '1px 5px',
      borderRadius: 5,
      flexShrink: 0
    }
  }, seconds, "s") : null, m.status === 'stopped' ? /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 11,
      color: 'var(--ink-3)',
      flexShrink: 0
    }
  }, "\u5DF2\u505C\u6B62") : null, m.recovered ? /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 11,
      color: 'var(--ink-3)',
      flexShrink: 0
    }
  }, "\u670D\u52A1\u6062\u590D\u540E\u8865\u56DE") : null), running && m.log ? /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      lineHeight: 1.45
    }
  }, m.log) : null, priceCounts ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 5
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-metric-chip"
  }, "\u6838\u5BF9 ", result.checked || 0), /*#__PURE__*/React.createElement("span", {
    className: 'df-metric-chip ' + ((priceCounts['不一致'] || 0) > 0 ? 'is-danger' : 'is-ok')
  }, "\u4E0D\u4E00\u81F4 ", priceCounts['不一致'] || 0), priceCounts['文案待确认'] ? /*#__PURE__*/React.createElement("span", {
    className: "df-metric-chip is-warn"
  }, "\u6587\u6848\u5F85\u786E\u8BA4 ", priceCounts['文案待确认']) : null, priceCounts['未识别'] ? /*#__PURE__*/React.createElement("span", {
    className: "df-metric-chip is-warn"
  }, "\u5F85\u4EBA\u5DE5\u770B ", priceCounts['未识别']) : null) : null, totalMediaSlots > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: isSingleMedia ? '1fr' : 'repeat(2, minmax(0, 1fr))',
      gap: 6
    }
  }, images.map(function (im, ii) {
    var src = agent2AbsUrl(im.url);
    return /*#__PURE__*/React.createElement("div", {
      key: im.id || im.url,
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        minWidth: 0,
        order: im.position != null ? im.position : ii
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-media-wrap"
    }, /*#__PURE__*/React.createElement(RevealImage, {
      src: src,
      alt: im.label || label,
      aspectRatio: args.aspect_ratio,
      dragProps: canvasDragProps(src),
      onClick: function () {
        var items = images.map(function (x) {
          var u = agent2AbsUrl(x.url);
          return {
            src: u,
            downloadUrl: u,
            title: x.label || label
          };
        });
        openImage(src, src, im.label || label, items, ii, msgIdx + ':tool:' + ii);
      }
    }), /*#__PURE__*/React.createElement("div", {
      className: "df-media-overlay"
    }, /*#__PURE__*/React.createElement("a", {
      href: src,
      download: true,
      title: "\u4E0B\u8F7D\u539F\u56FE",
      "aria-label": "\u4E0B\u8F7D\u539F\u56FE",
      className: "df-media-icon-btn",
      onClick: function (e) {
        e.stopPropagation();
      }
    }, /*#__PURE__*/React.createElement(I.download, {
      size: 12
    })))), function () {
      var modelName = showModel && im.model ? AGENT2_MODEL_NAMES[im.model] || im.model : '';
      var text = [im.label, modelName && !(im.label || '').includes(modelName) ? modelName : ''].filter(Boolean).join(' · ');
      return text ? /*#__PURE__*/React.createElement("span", {
        title: modelName ? '实际使用模型：' + modelName : undefined,
        style: {
          fontSize: 11,
          color: 'var(--ink-3)',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }
      }, text) : null;
    }());
  }), pendingSlots.map(function (slot) {
    return /*#__PURE__*/React.createElement("div", {
      key: 'p' + slot.idx,
      style: {
        order: slot.idx
      }
    }, /*#__PURE__*/React.createElement(CreativeImagePlaceholder, {
      compact: !isSingleMedia,
      aspectRatio: args.aspect_ratio,
      startedAt: isSingleMedia ? m.startedAt : undefined,
      seed: slot.idx
    }));
  })) : null, m.status === 'failed' && result.error && !isInternalAgentToolError(m.tool, result) ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '7px 10px',
      borderRadius: 8,
      border: '1px solid var(--warn-line)',
      background: 'var(--warn-soft)',
      fontSize: 11.5,
      color: 'var(--warn-ink)',
      lineHeight: 1.5,
      wordBreak: 'break-word'
    }
  }, sanitizeAgentToolError(result.error)) : null, !AGENT2_STEP_TOOLS[m.tool] && failedItems.map(function (f, fi) {
    return /*#__PURE__*/React.createElement("div", {
      key: 'f' + fi,
      style: {
        fontSize: 11,
        color: 'var(--warn-ink)',
        background: 'var(--warn-soft)',
        borderRadius: 6,
        padding: '5px 8px',
        lineHeight: 1.45
      }
    }, (f.label || '第 ' + ((f.index || 0) + 1) + ' 张') + ' 失败：' + sanitizeAgentToolError(f.error || ''));
  }), m.status === 'done' && Array.isArray(result.warnings) && result.warnings.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '7px 10px',
      borderRadius: 8,
      border: '1px solid var(--warn-line)',
      background: 'var(--warn-soft)',
      fontSize: 11.5,
      color: 'var(--warn-ink)',
      lineHeight: 1.5,
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, result.warnings.map(function (w, wi) {
    return /*#__PURE__*/React.createElement("div", {
      key: 'w' + wi
    }, w);
  })) : null, files.length ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 5
    }
  }, files.map(function (f) {
    return /*#__PURE__*/React.createElement("a", {
      key: f.id || f.url,
      href: agent2AbsUrl(f.url),
      download: true,
      className: "df-file-row"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 26,
        height: 26,
        borderRadius: 7,
        background: 'var(--panel-2)',
        color: 'var(--ink-2)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.file, {
      size: 13
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 500,
        color: 'var(--ink)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, f.name || '结果文件'), layerCount ? /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)'
      }
    }, layerCount, " \u4E2A\u56FE\u5C42") : null), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--ink-3)',
        display: 'inline-flex',
        padding: 4,
        flexShrink: 0
      },
      title: "\u4E0B\u8F7D"
    }, /*#__PURE__*/React.createElement(I.download, {
      size: 13
    })));
  })) : null, result.zip_url ? /*#__PURE__*/React.createElement("a", {
    href: agent2AbsUrl(result.zip_url),
    className: "df-file-row"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: 7,
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.download, {
    size: 13
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink)',
      flex: 1
    }
  }, "\u6253\u5305\u4E0B\u8F7D\u5168\u90E8\u7ED3\u679C"), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)'
    }
  }, "ZIP")) : null);
};
const ChatReturned = ({
  messages,
  template,
  onCompose,
  isGenerating,
  user,
  greetingKey,
  onQuickReply,
  agentEnabled,
  onPublishInspiration,
  onUnpublishInspiration,
  onRetry,
  onEditResend,
  agentSkills,
  onPickSkill,
  onUploadSkill,
  onDeleteSkill,
  skillUploading
}) => {
  const scrollRef = React.useRef(null);
  const contentRef = React.useRef(null);
  const stickRef = React.useRef(true);
  const prevLenRef = React.useRef(messages.length);
  const [hasUnseen, setHasUnseen] = React.useState(false);
  const greeting = React.useMemo(() => pickGreeting(), [greetingKey]);
  const scrollToBottom = React.useCallback(smooth => {
    const el = scrollRef.current;
    if (el) el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });
  }, []);

  // 仅当用户本来就停在底部附近时才跟随新内容；往上翻阅时不打扰，改为提示「有新消息」
  React.useEffect(() => {
    const prevLen = prevLenRef.current;
    prevLenRef.current = messages.length;
    const last = messages[messages.length - 1];
    if (messages.length < prevLen || messages.length > prevLen && last && last.who === 'user') {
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
    const ro = new ResizeObserver(() => {
      if (stickRef.current) scrollToBottom(false);
    });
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
  messages.forEach((msg, idx) => {
    if (msg.type === 'ai-image-generating') lastAiCardIdx = idx;
  });
  const canRetryCard = (msg, idx) => {
    if (!msg.retryArgs) return false;
    if (/无法确认|图片已生成|仍在处理|任务可能|暂未完整保存/.test(formatAiImageError(msg.error))) return false;
    const isBatch = Array.isArray(msg.images) && msg.images.length > 0;
    if (msg.jobId && !isBatch) return true;
    return idx === lastAiCardIdx;
  };
  const groupedMessages = React.useMemo(function () {
    return groupAgentSteps(messages);
  }, [messages]);
  const sessionLightboxItems = React.useMemo(function () {
    return collectSessionLightboxItems(groupedMessages);
  }, [groupedMessages]);
  React.useEffect(function () {
    if (typeof window.dfUpdateLightboxItems === 'function') {
      window.dfUpdateLightboxItems('chat-session', sessionLightboxItems);
    }
  }, [sessionLightboxItems]);

  // 同一会话中的所有已生成图片在弹窗里都可左右切换；未命中时回退到传入的批次或单图
  const openImage = (src, full, title, items, index, entryKey) => {
    var gallery = sessionLightboxItems;
    var startIndex = entryKey ? gallery.findIndex(function (it) {
      return it.key === entryKey;
    }) : -1;
    if (startIndex < 0 && (full || src)) {
      var target = agent2AbsUrl(full || src);
      startIndex = gallery.findIndex(function (it) {
        return it.downloadUrl === target || it.src === target;
      });
    }
    if (startIndex >= 0 && gallery.length > 0) {
      window.dfOpenLightbox({
        src: gallery[startIndex].src,
        downloadUrl: gallery[startIndex].downloadUrl,
        title: gallery[startIndex].title,
        items: gallery,
        index: startIndex,
        source: 'chat-session'
      });
      return;
    }
    window.dfOpenLightbox({
      src: src || full,
      downloadUrl: full,
      title: title,
      items: items,
      index: index
    });
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minHeight: 0,
      position: 'relative',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: scrollRef,
    onScroll: handleScroll,
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: '12px 12px 14px',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: contentRef,
    style: {
      flex: '1 0 auto',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, messages.length === 0 ?
  // Agent 模式用专属欢迎页，否则随机轮播
  agentEnabled ? /*#__PURE__*/React.createElement(AgentWelcome, {
    user: user,
    skillProps: {
      agentSkills,
      onPickSkill,
      onUploadSkill,
      onDeleteSkill,
      skillUploading
    }
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 13,
      background: 'linear-gradient(135deg, var(--ink) 0%, oklch(0.32 0.1 275) 100%)',
      color: 'white',
      display: 'grid',
      placeItems: 'center',
      boxShadow: '0 10px 24px rgba(20, 22, 40, 0.16), 0 0 0 4px oklch(0.55 0.22 275 / 0.08)'
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 19,
    stroke: 1.8
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      letterSpacing: '-0.015em',
      color: 'var(--ink)'
    }
  }, greeting.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--ink-3)',
      textAlign: 'center',
      maxWidth: 260,
      lineHeight: 1.55
    }
  }, greeting.sub), onPickSkill && /*#__PURE__*/React.createElement(WelcomeSkills, {
    agentSkills: agentSkills,
    onPickSkill: onPickSkill,
    onUploadSkill: onUploadSkill,
    onDeleteSkill: onDeleteSkill,
    skillUploading: skillUploading
  })) : groupedMessages.map((m, i, list) => /*#__PURE__*/React.createElement(Bubble, {
    key: m.type === 'agent2-steps' ? 'steps-' + m.steps[0].callId : i,
    who: m.who,
    meta: m.type === 'ai-image-generating' ? null : m.meta,
    user: user,
    continued: i > 0 && m.meta === 'Agent' && list[i - 1].who === 'ai' && list[i - 1].meta === 'Agent'
  }, m.type === 'ai-image-generating' ? (() => {
    const fmtSecs = s => {
      const mm = Math.floor(s / 60),
        ss = s % 60;
      return mm > 0 ? mm + 'm ' + String(ss).padStart(2, '0') + 's' : ss + 's';
    };
    const promptPayload = m.promptPayload || null;
    const promptInstruction = promptPayload && promptPayload.instruction ? promptPayload.instruction : promptPayload && promptPayload.positive ? promptPayload.positive : m.prompt;
    const promptNegative = promptPayload && promptPayload.negative ? promptPayload.negative : '';
    const promptParams = promptPayload && promptPayload.parameters ? promptPayload.parameters : null;
    const promptConstraints = promptPayload && promptPayload.constraints ? promptPayload.constraints : null;
    const promptReasoning = promptPayload && promptPayload.reasoningForUser ? promptPayload.reasoningForUser : '';
    const resolvedPromptText = m.resolvedPrompt || '';
    const promptTraceText = m.promptTrace || '';
    const showPromptTrace = promptTraceText || resolvedPromptText && resolvedPromptText !== m.prompt;
    const fullImageUrl = m.imageUrl || '';
    const displayImageUrlRaw = m.previewUrl || m.imagePreviewUrl || m.imageUrl || '';
    const displayImageUrl = displayImageUrlRaw && displayImageUrlRaw.startsWith('/') ? (window.API_BASE || window.location.origin) + displayImageUrlRaw : displayImageUrlRaw;
    const batchImages = Array.isArray(m.images) && m.images.length > 0 ? m.images : null;
    const batchOkCount = batchImages ? batchImages.filter(function (im) {
      return im.status === 'done' && (im.url || im.previewUrl);
    }).length : 0;
    const isRunningCard = m.status !== 'done' && m.status !== 'failed';
    const runningStatusText = m.status === 'skill-planning' ? '执行 Skill · $' + m.activeSkill : m.status === 'skill-parsed' ? '提交生图' : m.status === 'queued' ? '提交中' : m.activeSkill && !m.promptTrace && (m.progress || 0) < 20 ? '整理 Prompt' : (m.progress || 0) < 20 ? '处理中' : (m.progress || 0) < 90 ? '生成中' : '下载结果';
    const totalCount = batchImages ? batchImages.length : Number(m.batchCount) > 1 ? Number(m.batchCount) : 0;
    return React.createElement('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        paddingTop: 2,
        width: '100%'
      }
    }, React.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        minWidth: 0
      }
    }, m.status === 'done' ? React.createElement('span', {
      style: {
        width: 15,
        height: 15,
        borderRadius: 99,
        background: 'var(--ok-soft)',
        color: 'var(--ok-ink)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, React.createElement(I.check, {
      size: 9.5,
      stroke: 2.6
    })) : m.status === 'failed' ? React.createElement('span', {
      style: {
        width: 15,
        height: 15,
        borderRadius: 99,
        background: 'var(--warn-soft)',
        color: 'var(--warn-ink)',
        display: 'grid',
        placeItems: 'center',
        fontSize: 10,
        fontWeight: 700,
        lineHeight: 1,
        flexShrink: 0
      }
    }, '!') : React.createElement(PixelGridLoader, null), React.createElement('span', {
      className: isRunningCard ? 'df-shimmer-text' : undefined,
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--ink)',
        flexShrink: 0
      }
    }, m.status === 'done' ? batchImages && batchOkCount < batchImages.length ? '生图完成（' + batchOkCount + '/' + batchImages.length + '）' : '生图完成' : m.status === 'failed' ? '生图失败' : runningStatusText), m.model ? React.createElement('span', {
      className: 'mono',
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, m.model) : null, totalCount > 1 ? React.createElement('span', {
      className: 'mono',
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)',
        background: 'var(--panel-2)',
        padding: '0 5px',
        borderRadius: 4,
        flexShrink: 0
      }
    }, '×' + totalCount) : null, m.finalElapsed != null ? React.createElement('span', {
      className: 'mono',
      style: {
        marginLeft: 'auto',
        fontSize: 10.5,
        color: 'var(--ink-3)',
        background: 'var(--panel-2)',
        padding: '1px 5px',
        borderRadius: 5,
        flexShrink: 0
      }
    }, fmtSecs(m.finalElapsed)) : m.startedAt && isRunningCard ? React.createElement('span', {
      style: {
        marginLeft: 'auto',
        flexShrink: 0
      }
    }, React.createElement(ChatTimer, {
      startedAt: m.startedAt,
      precise: true
    })) : null), isRunningCard && !batchImages && React.createElement(CreativeImagePlaceholder, {
      aspectRatio: m.size,
      startedAt: m.startedAt,
      seed: i
    }), m.status !== 'failed' && m.status !== 'done' && React.createElement(InlineRefStrip, {
      items: m.refPreviews
    }), showPromptTrace && React.createElement(PromptTraceBlock, {
      title: m.activeSkill ? 'Skill 解析 · $' + m.activeSkill : '生图 Prompt',
      text: promptTraceText || resolvedPromptText,
      autoCollapse: m.status === 'done'
    }), agentEnabled && promptInstruction && React.createElement('div', {
      style: {
        padding: '9px 10px',
        borderRadius: 8,
        background: 'var(--panel-2)',
        border: '1px solid var(--line-2)',
        display: 'flex',
        flexDirection: 'column',
        gap: 5
      }
    }, React.createElement('div', {
      className: 'mono',
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)',
        textTransform: 'uppercase',
        letterSpacing: '0.06em'
      }
    }, '执行标准'), React.createElement('div', {
      style: {
        fontSize: 11.5,
        color: 'var(--ink-2)',
        lineHeight: 1.5
      }
    }, String(promptInstruction).slice(0, 360), String(promptInstruction).length > 360 ? '...' : ''), promptReasoning ? React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        lineHeight: 1.45
      }
    }, '说明：', String(promptReasoning).slice(0, 180), String(promptReasoning).length > 180 ? '...' : '') : null, promptConstraints && Array.isArray(promptConstraints.mustInclude) && promptConstraints.mustInclude.length > 0 ? React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-2)',
        lineHeight: 1.45
      }
    }, '必须包含：', promptConstraints.mustInclude.join('； ')) : null, promptConstraints && Array.isArray(promptConstraints.preserve) && promptConstraints.preserve.length > 0 ? React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-2)',
        lineHeight: 1.45
      }
    }, '保留：', promptConstraints.preserve.join('； ')) : null, promptConstraints && Array.isArray(promptConstraints.avoid) && promptConstraints.avoid.length > 0 || promptNegative ? React.createElement('div', {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        lineHeight: 1.45
      }
    }, '避免：', promptConstraints && Array.isArray(promptConstraints.avoid) && promptConstraints.avoid.length > 0 ? promptConstraints.avoid.join('； ') : String(promptNegative).slice(0, 220) + (String(promptNegative).length > 220 ? '...' : '')) : null, promptParams ? React.createElement('div', {
      className: 'mono',
      style: {
        fontSize: 11,
        color: 'var(--ink-3)'
      }
    }, 'ratio=', promptParams.aspectRatio || promptParams.size || 'auto', ' · size=', promptParams.size || 'auto', ' · resolution=', promptParams.resolution || '默认') : null), m.status === 'done' && fullImageUrl && !batchImages && function () {
      return React.createElement('div', {
        className: 'df-media-wrap'
      }, React.createElement(RevealImage, {
        src: displayImageUrl || fullImageUrl,
        alt: m.prompt,
        aspectRatio: m.size,
        dragProps: canvasDragProps(fullImageUrl),
        onClick: () => openImage(displayImageUrl, fullImageUrl, m.prompt, null, 0, i + ':single')
      }), React.createElement('div', {
        className: 'df-media-overlay'
      }, React.createElement('a', {
        href: fullImageUrl,
        download: true,
        title: '下载原图',
        'aria-label': '下载原图',
        className: 'df-media-icon-btn',
        onClick: function (e) {
          e.stopPropagation();
        }
      }, React.createElement(I.download, {
        size: 12
      })), m.inspirationPostId ? React.createElement('button', {
        type: 'button',
        title: '已发布到灵感 · 点击取消',
        'aria-label': '取消发布到灵感',
        className: 'df-media-icon-btn is-ok',
        onClick: function (e) {
          e.stopPropagation();
          onUnpublishInspiration(m);
        }
      }, React.createElement(I.check, {
        size: 12
      })) : React.createElement('button', {
        type: 'button',
        title: '发布到灵感',
        'aria-label': '发布到灵感',
        className: 'df-media-icon-btn',
        onClick: function (e) {
          e.stopPropagation();
          onPublishInspiration(m);
        }
      }, React.createElement(I.sparkles, {
        size: 12
      }))));
    }(),
    // 批量卡：n 张图的网格，生成中/失败/完成分别渲染
    batchImages && React.createElement('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 6
      }
    }, batchImages.map(function (im, bi) {
      var imFull = im.url || '';
      var imShownRaw = im.previewUrl || im.url || '';
      var imShown = imShownRaw && imShownRaw.startsWith('/') ? (window.API_BASE || window.location.origin) + imShownRaw : imShownRaw;
      if (im.status === 'done' && imFull) {
        return React.createElement('div', {
          key: im.jobId || bi,
          className: 'df-media-wrap'
        }, React.createElement(RevealImage, {
          src: imShown || imFull,
          alt: (m.prompt || '') + ' #' + (bi + 1),
          aspectRatio: m.size,
          dragProps: canvasDragProps(imFull),
          onClick: function () {
            var items = [];
            var startIndex = 0;
            batchImages.forEach(function (x, xi) {
              if (x.status !== 'done' || !x.url) return;
              var shown = x.previewUrl || x.url;
              if (shown.startsWith('/')) shown = (window.API_BASE || window.location.origin) + shown;
              if (xi === bi) startIndex = items.length;
              items.push({
                src: shown,
                downloadUrl: x.url,
                title: m.prompt
              });
            });
            openImage(imShown, imFull, m.prompt, items, startIndex, i + ':batch:' + bi);
          }
        }), React.createElement('div', {
          className: 'df-media-overlay'
        }, React.createElement('a', {
          href: imFull,
          download: true,
          title: '下载原图',
          'aria-label': '下载原图',
          className: 'df-media-icon-btn',
          onClick: function (e) {
            e.stopPropagation();
          }
        }, React.createElement(I.download, {
          size: 12
        })), im.inspirationPostId ? React.createElement('button', {
          type: 'button',
          title: '已发布到灵感 · 点击取消',
          'aria-label': '取消发布到灵感',
          className: 'df-media-icon-btn is-ok',
          onClick: function (e) {
            e.stopPropagation();
            onUnpublishInspiration(Object.assign({}, m, {
              jobId: im.jobId,
              imageUrl: imFull,
              inspirationPostId: im.inspirationPostId,
              batchImageIndex: bi
            }));
          }
        }, React.createElement(I.check, {
          size: 12
        })) : React.createElement('button', {
          type: 'button',
          title: '发布到灵感',
          'aria-label': '发布到灵感',
          className: 'df-media-icon-btn',
          onClick: function (e) {
            e.stopPropagation();
            onPublishInspiration(Object.assign({}, m, {
              jobId: im.jobId,
              imageUrl: imFull,
              previewUrl: im.previewUrl || imFull,
              inspirationPostId: null,
              batchImageIndex: bi
            }));
          }
        }, React.createElement(I.sparkles, {
          size: 12
        }))));
      }
      if (im.status === 'failed') {
        return React.createElement('div', {
          key: im.jobId || bi,
          style: {
            minHeight: 118,
            borderRadius: 10,
            border: '1px solid var(--warn-line)',
            background: 'var(--warn-soft)',
            padding: '9px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            justifyContent: 'center'
          }
        }, React.createElement('div', {
          style: {
            fontSize: 11,
            color: 'var(--warn-ink)',
            lineHeight: 1.45,
            wordBreak: 'break-word'
          }
        }, '第 ' + (bi + 1) + ' 张失败：' + formatAiImageError(im.error, im.jobId)));
      }
      return React.createElement(CreativeImagePlaceholder, {
        key: im.jobId || bi,
        compact: true,
        aspectRatio: m.size,
        seed: bi
      });
    })), m.status === 'done' && m.vlmPending && React.createElement('div', {
      style: {
        padding: '9px 11px',
        borderRadius: 9,
        background: 'var(--panel-2)',
        border: '1px solid var(--line-2)'
      }
    }, React.createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 7
      }
    }, React.createElement(I.eye, {
      size: 12,
      style: {
        color: 'var(--accent)'
      }
    }), React.createElement('span', {
      className: 'df-shimmer-text',
      style: {
        fontSize: 11.5,
        fontWeight: 500
      }
    }, '图片已生成，VLM 质检中...'))),
    // VLM 质检反馈
    m.status === 'done' && m.vlm && m.vlm.status === 'checked' && function () {
      var scoreTone = function (v) {
        if (v >= 80) return {
          fg: 'var(--ok-ink)',
          bg: 'var(--ok-soft)',
          line: 'var(--ok-line)'
        };
        if (v >= 50) return {
          fg: 'var(--warn-ink)',
          bg: 'var(--warn-soft)',
          line: 'var(--warn-line)'
        };
        return {
          fg: 'var(--danger)',
          bg: 'var(--danger-soft)',
          line: 'var(--danger-line)'
        };
      };
      var qTone = scoreTone(m.vlm.qualityScore);
      var mTone = scoreTone(m.vlm.intentMatch);
      return React.createElement('div', {
        style: {
          padding: '10px 11px',
          borderRadius: 9,
          background: 'var(--panel-2)',
          border: '1px solid var(--line-2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 7
        }
      }, React.createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'wrap'
        }
      }, React.createElement(I.eye, {
        size: 12,
        style: {
          color: 'var(--accent)'
        }
      }), React.createElement('span', {
        style: {
          fontSize: 11.5,
          fontWeight: 600,
          color: 'var(--ink)'
        }
      }, 'VLM 质检'), React.createElement('div', {
        style: {
          marginLeft: 'auto',
          display: 'flex',
          gap: 5
        }
      }, React.createElement('span', {
        className: 'mono',
        style: {
          fontSize: 10.5,
          fontWeight: 600,
          padding: '1px 6px',
          borderRadius: 99,
          color: qTone.fg,
          background: qTone.bg,
          border: '1px solid ' + qTone.line
        }
      }, '质量 ' + m.vlm.qualityScore), React.createElement('span', {
        className: 'mono',
        style: {
          fontSize: 10.5,
          fontWeight: 600,
          padding: '1px 6px',
          borderRadius: 99,
          color: mTone.fg,
          background: mTone.bg,
          border: '1px solid ' + mTone.line
        }
      }, '匹配 ' + m.vlm.intentMatch))), m.vlm.userFacingSummary && React.createElement('div', {
        style: {
          fontSize: 11.5,
          color: 'var(--ink-2)',
          lineHeight: 1.55
        }
      }, m.vlm.userFacingSummary), m.vlm.problemElements && m.vlm.problemElements.length > 0 && React.createElement('div', {
        style: {
          fontSize: 11,
          color: 'var(--danger)',
          background: 'var(--danger-soft)',
          border: '1px solid var(--danger-line)',
          borderRadius: 6,
          padding: '5px 8px',
          lineHeight: 1.5
        }
      }, '问题：' + m.vlm.problemElements.join('；')), m.vlm.nextStepSuggestion && React.createElement('div', {
        style: {
          fontSize: 11,
          color: 'var(--ok-ink)',
          background: 'var(--ok-soft)',
          border: '1px solid var(--ok-line)',
          borderRadius: 6,
          padding: '5px 8px',
          lineHeight: 1.5
        }
      }, '建议：' + m.vlm.nextStepSuggestion));
    }(), m.status === 'failed' && !batchImages && React.createElement('div', {
      style: {
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--warn-soft)',
        border: '1px solid var(--warn-line)',
        fontSize: 11.5,
        color: 'var(--warn-ink)',
        lineHeight: 1.5,
        wordBreak: 'break-word'
      }
    }, formatAiImageError(m.error, m.jobId || m.job_id)), m.status === 'failed' && (onRetry || onEditResend) && React.createElement('div', {
      style: {
        display: 'flex',
        gap: 6,
        flexWrap: 'wrap'
      }
    }, onRetry && canRetryCard(m, i) && React.createElement('button', {
      type: 'button',
      disabled: isGenerating,
      onClick: function () {
        onRetry(m);
      },
      title: isGenerating ? '当前还有任务在生成，完成后再重试' : '用相同的描述、参考图和参数重新生成',
      style: {
        fontSize: 11,
        padding: '5px 11px',
        borderRadius: 7,
        background: 'var(--ink)',
        color: 'white',
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        cursor: isGenerating ? 'default' : 'pointer',
        opacity: isGenerating ? 0.5 : 1
      }
    }, React.createElement(I.refresh, {
      size: 10
    }), '重试'), onEditResend && (m.retryArgs || m.prompt) && React.createElement('button', {
      type: 'button',
      onClick: function () {
        onEditResend(m);
      },
      title: '把这次的描述放回输入框，修改后再发送',
      style: {
        fontSize: 11,
        padding: '5px 11px',
        borderRadius: 7,
        background: 'var(--panel)',
        color: 'var(--ink-2)',
        border: '1px solid var(--line)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        cursor: 'pointer'
      }
    }, React.createElement(I.edit, {
      size: 10
    }), '编辑后重发')));
  })() : m.type === 'parse-result' ? (() => {
    const matchedCount = m.data.products.filter(p => p.image_path).length;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        width: '100%'
      }
    }, /*#__PURE__*/React.createElement(TextBubble, {
      who: "ai"
    }, "\u627E\u5230 ", m.data.products.length, " \u4E2A\u4EA7\u54C1\uFF0C\u5176\u4E2D ", matchedCount, " \u4E2A\u5DF2\u5339\u914D\u56FE\u7247\uFF0C\u5EFA\u8BAE\u6A21\u677F\u7C7B\u578B\uFF1A", /*#__PURE__*/React.createElement("b", null, m.data.suggested_template_type)), /*#__PURE__*/React.createElement("div", {
      style: {
        width: '100%',
        borderRadius: 10,
        background: 'var(--panel)',
        border: '1px solid var(--line-2)',
        overflow: 'hidden'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '8px 11px',
        borderBottom: '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 22,
        height: 22,
        borderRadius: 6,
        background: 'var(--panel-2)',
        color: 'var(--ink-2)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.file, {
      size: 11
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--ink)'
      }
    }, m.data.products.length, " \u4E2A\u4EA7\u54C1"), /*#__PURE__*/React.createElement("div", {
      className: "mono",
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)'
      }
    }, "CSV \xB7 ", m.data.suggested_template_type))), m.fields && m.fields.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr '.repeat(m.fields.length).trim() + ' 54px',
        fontSize: 11
      }
    }, m.fields.map(f => /*#__PURE__*/React.createElement(HeadCell, {
      key: f
    }, f === 'image' ? '图片' : f === 'name' ? '产品名' : f === 'price' ? '价格' : f === 'tag' ? '标签' : f === 'spec' ? '规格' : f)), /*#__PURE__*/React.createElement(HeadCell, {
      right: true
    }, "\u5339\u914D"), m.data.products.map((p, j) => /*#__PURE__*/React.createElement(React.Fragment, {
      key: j
    }, m.fields.map(f => {
      const val = p[f === 'image' ? 'image_path' : f];
      return /*#__PURE__*/React.createElement(Cell, {
        key: f,
        top: j > 0
      }, f === 'image' ? val ? /*#__PURE__*/React.createElement("span", {
        style: {
          color: 'var(--ok-ink)',
          fontSize: 11
        }
      }, "\u5DF2\u5339\u914D") : /*#__PURE__*/React.createElement("span", {
        style: {
          color: 'var(--ink-3)',
          fontSize: 11
        }
      }, "\u672A\u5339\u914D") : /*#__PURE__*/React.createElement("span", {
        style: {
          fontWeight: f === 'name' ? 500 : 400
        }
      }, val || '—'));
    }), /*#__PURE__*/React.createElement(Cell, {
      top: j > 0,
      right: true
    }, p.image_path ? /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--ok-ink)',
        display: 'inline-flex',
        alignItems: 'center'
      }
    }, /*#__PURE__*/React.createElement(I.check, {
      size: 11,
      stroke: 2.4
    })) : /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--ink-3)',
        fontSize: 11
      }
    }, "\u2014"))))), matchedCount > 0 && !isGenerating && /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '9px 11px',
        borderTop: '1px solid var(--line-2)',
        display: 'flex',
        justifyContent: 'flex-end'
      }
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => onCompose && onCompose(template, m.data),
      style: {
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
        gap: 5
      }
    }, "\u5F00\u59CB\u751F\u56FE", /*#__PURE__*/React.createElement(I.arrowRight, {
      size: 11
    })))));
  })() : m.type === 'smart-distribute-loading' ? /*#__PURE__*/React.createElement("div", {
    className: "df-step-inline",
    style: {
      padding: '8px 10px',
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      boxSizing: 'border-box'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement(PixelGridLoader, null), /*#__PURE__*/React.createElement("span", {
    className: "df-shimmer-text",
    style: {
      fontSize: 12,
      fontWeight: 600,
      flexShrink: 0
    }
  }, m.modeLabel || '智能铺货'), m.startedAt ? /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(ChatTimer, {
    startedAt: m.startedAt,
    precise: true
  })) : null), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      lineHeight: 1.45,
      paddingLeft: 20
    }
  }, m.fileName ? '已接收 ' + m.fileName + '，正在解析 sheet 和替换字段…' : '正在解析 sheet 和替换字段…')) : m.type === 'smart-distribute' ? (() => {
    const data = m.data;
    const totalJobs = (data.jobs || []).length;
    const totalSlots = (data.jobs || []).reduce(function (acc, j) {
      return acc + (j.modules || []).reduce(function (a, m) {
        return a + (m.values || m.patches || []).length;
      }, 0);
    }, 0);
    const summary = data.summary || {};
    const formatCountMap = function (counts, opts) {
      opts = opts || {};
      return Object.keys(counts || {}).filter(function (k) {
        return !opts.exclude || opts.exclude.indexOf(k) < 0;
      }).map(function (k) {
        return k + ' ' + counts[k];
      }).join('，');
    };
    const specialText = formatCountMap(summary.typeCounts || {}, {
      exclude: ['海报']
    });
    const skippedText = summary.skippedRows ? '跳过 ' + summary.skippedRows + ' 行' + ((summary.typeCounts || {}).海报 ? '（海报 ' + (summary.typeCounts || {}).海报 + '）' : '') : '';
    const summaryText = '解析到 ' + (summary.templateCount || totalJobs) + ' 个模板，' + (summary.skuCount || 0) + ' 个 SKU × ' + (summary.fieldCount || 0) + ' 个字段，共 ' + (summary.totalSlots || totalSlots) + ' 个槽位' + (specialText ? '，特殊标记：' + specialText : '') + (skippedText ? '，' + skippedText : '');
    return React.createElement('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        width: '100%'
      }
    }, React.createElement(TextBubble, {
      who: 'ai'
    }, '已解析 ' + (data.source ? data.source.fileName : '') + '，' + summaryText + '。' + (m.copied ? '已自动复制第 1 个 JSON' : 'JSON 已生成')), data.warnings && data.warnings.length > 0 ? React.createElement('div', {
      style: {
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--warn-soft)',
        border: '1px solid var(--warn-line)',
        fontSize: 11.5,
        color: 'var(--warn-ink)',
        lineHeight: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 3
      }
    }, data.warnings.map(function (w, wi) {
      return React.createElement('div', {
        key: wi
      }, w);
    })) : null, React.createElement('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8
      }
    }, (data.jobs || []).map(function (job, ji) {
      var sheetJson = m.jobJsons && m.jobJsons[ji] || '';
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
            jobs: [job]
          }, null, 2);
        } catch (e) {
          sheetJson = '';
        }
      }
      var jobSlots = (job.modules || []).reduce(function (a, mod) {
        return a + (mod.values || mod.patches || []).length;
      }, 0);
      var jobModules = (job.modules || []).length;
      var jobSummary = job.summary || {};
      var jobSpecialText = formatCountMap(jobSummary.typeCounts || {}, {
        exclude: ['海报']
      });
      var jobSkippedText = jobSummary.skippedRows ? '跳过 ' + jobSummary.skippedRows + ' 行' + ((jobSummary.typeCounts || {}).海报 ? '（海报 ' + (jobSummary.typeCounts || {}).海报 + '）' : '') : '';
      var jobSummaryText = jobModules + ' 个模块 · ' + (jobSummary.skuCount || 0) + ' 个 SKU × ' + (jobSummary.fieldCount || 0) + ' 个字段 · ' + (jobSummary.totalSlots || jobSlots) + ' 个槽位' + (jobSpecialText ? ' · 特殊标记：' + jobSpecialText : '') + (jobSkippedText ? ' · ' + jobSkippedText : '');
      var batchLabel = job.batchLabel || (data.mode === 'patch' ? '增量' : '全量');
      var title = (data.mode === 'patch' ? batchLabel + ' - ' : '') + (job.sheetName || job.templateName || 'Sheet ' + (ji + 1));
      var badgeStyle = job.batchType === 'red' ? {
        background: 'var(--danger-soft)',
        color: 'var(--danger)'
      } : job.batchType === 'yellow' ? {
        background: 'var(--warn-soft)',
        color: 'var(--warn-ink)'
      } : {
        background: 'var(--panel-2)',
        color: 'var(--ink-2)'
      };
      return React.createElement('div', {
        key: (job.batchType || 'full') + ':' + (job.sheetName || ji),
        style: {
          width: '100%',
          borderRadius: 10,
          background: 'var(--panel)',
          border: '1px solid var(--line-2)',
          overflow: 'hidden'
        }
      }, React.createElement('div', {
        style: {
          padding: '8px 11px',
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }
      }, React.createElement('div', {
        style: Object.assign({
          width: 22,
          height: 22,
          borderRadius: 6,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0
        }, badgeStyle)
      }, React.createElement(I.file, {
        size: 11
      })), React.createElement('div', {
        style: {
          flex: 1,
          minWidth: 0
        }
      }, React.createElement('div', {
        style: {
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--ink)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }, title), React.createElement('div', {
        className: 'mono',
        style: {
          fontSize: 10.5,
          color: 'var(--ink-3)',
          lineHeight: 1.45
        }
      }, jobSummaryText)), React.createElement(CopyButton2, {
        jsonStr: sheetJson
      })), React.createElement('pre', {
        style: {
          margin: 0,
          padding: '9px 11px',
          fontSize: 11,
          color: 'var(--ink-2)',
          background: 'var(--panel-2)',
          overflow: 'auto',
          maxHeight: 168,
          borderTop: '1px solid var(--line-2)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-all',
          fontFamily: 'JetBrains Mono, ui-monospace, monospace'
        }
      }, sheetJson.slice(0, 1400) + (sheetJson.length > 1400 ? '\n/* ... 截断，完整 JSON 请复制 */' : '')));
    })));
  })() : m.type === 'generating' ? (() => {
    var fmtSecs = function (s) {
      var mm = Math.floor(s / 60),
        ss = s % 60;
      return mm > 0 ? mm + 'm ' + String(ss).padStart(2, '0') + 's' : ss + 's';
    };
    var isRunningGen = m.status !== 'done' && m.status !== 'failed';
    var stepStatus = m.status === 'done' ? 'done' : m.status === 'failed' ? 'failed' : 'running';
    var statusLabel = m.status === 'done' ? '生成完成' : m.status === 'failed' ? '生成失败' : '生成中';
    var specialCount = Array.isArray(m.specialUrls) ? m.specialUrls.length : 0;
    var noticeLogs = m.status === 'done' ? (m.logs || []).filter(function (l) {
      return String(l || '').trim().indexOf('提示：') === 0;
    }) : [];
    return /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        paddingTop: 2,
        width: '100%'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        minWidth: 0
      }
    }, agent2StepDot(stepStatus, false), /*#__PURE__*/React.createElement("span", {
      className: isRunningGen ? 'df-shimmer-text' : undefined,
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--ink)',
        flexShrink: 0
      }
    }, statusLabel), m.status === 'done' && specialCount > 0 ? /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)',
        background: 'var(--panel-2)',
        padding: '0 5px',
        borderRadius: 4,
        flexShrink: 0
      }
    }, "\xD7", specialCount) : null, m.finalElapsed != null ? /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        marginLeft: 'auto',
        fontSize: 10.5,
        color: 'var(--ink-3)',
        background: 'var(--panel-2)',
        padding: '1px 5px',
        borderRadius: 5,
        flexShrink: 0
      }
    }, fmtSecs(m.finalElapsed)) : isRunningGen && m.startedAt ? /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 'auto',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(ChatTimer, {
      startedAt: m.startedAt,
      precise: true
    })) : null), m.logs && m.logs.length > 0 && /*#__PURE__*/React.createElement(LogBox, {
      logs: m.logs,
      running: isRunningGen
    }), noticeLogs.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--warn-soft)',
        border: '1px solid var(--warn-line)',
        fontSize: 11.5,
        color: 'var(--warn-ink)',
        lineHeight: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 3
      }
    }, noticeLogs.map(function (tip, ti) {
      return /*#__PURE__*/React.createElement("div", {
        key: ti
      }, tip);
    })), m.status === 'done' && (m.zipUrl || m.penpotUrl) && /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 5
      }
    }, m.zipUrl && /*#__PURE__*/React.createElement("a", {
      href: m.zipUrl,
      target: "_blank",
      rel: "noreferrer",
      className: "df-file-row"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 26,
        height: 26,
        borderRadius: 7,
        background: 'var(--panel-2)',
        color: 'var(--ink-2)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.download, {
      size: 13
    })), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 500,
        color: 'var(--ink)',
        flex: 1
      }
    }, "\u6253\u5305\u4E0B\u8F7D\u5168\u90E8\u7ED3\u679C"), /*#__PURE__*/React.createElement("span", {
      className: "mono",
      style: {
        fontSize: 10.5,
        color: 'var(--ink-3)'
      }
    }, "ZIP")), m.penpotUrl && /*#__PURE__*/React.createElement("a", {
      href: m.penpotUrl,
      target: "_blank",
      rel: "noreferrer",
      className: "df-file-row"
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        width: 26,
        height: 26,
        borderRadius: 7,
        background: 'var(--panel-2)',
        color: 'var(--ink-2)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.edit, {
      size: 13
    })), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 500,
        color: 'var(--ink)',
        flex: 1
      }
    }, "\u5728 Penpot \u4E2D\u7F16\u8F91"), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--ink-3)',
        display: 'inline-flex',
        padding: 2,
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.externalLink, {
      size: 12
    })))), m.status === 'failed' && m.error && /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--warn-soft)',
        border: '1px solid var(--warn-line)',
        fontSize: 11.5,
        color: 'var(--warn-ink)',
        lineHeight: 1.5,
        wordBreak: 'break-word'
      }
    }, formatAiImageError(m.error)));
  })() : m.type === 'file-attach' ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '7px 10px',
      borderRadius: 9,
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 12,
      maxWidth: '100%'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 6,
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.file, {
    size: 12
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--ink)',
      fontWeight: 500,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, m.text || '文件'), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      color: 'var(--ink-3)',
      fontSize: 10.5,
      flexShrink: 0
    }
  }, "\u5DF2\u4E0A\u4F20")) : m.type === 'proxy-download-choice' ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12.5,
      color: 'var(--ink)',
      lineHeight: 1.55
    }
  }, m.text || '这个链接支持多种格式，请选择一种下载。'), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, (m.formats || []).map(function (fmt) {
    return React.createElement('button', {
      key: fmt,
      type: 'button',
      className: 'df-choice-pill',
      onClick: function () {
        m.onChoose && m.onChoose(fmt);
      }
    }, React.createElement('span', null, fmt), React.createElement('span', {
      className: 'df-choice-arrow'
    }, React.createElement(I.chevronRight, {
      size: 11
    })));
  }))) : m.type === 'proxy-download-result' ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 7,
      paddingTop: 2,
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minWidth: 0
    }
  }, agent2StepDot('done', false), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, "\u4E0B\u8F7D\u5B8C\u6210")), m.downloadUrl ? /*#__PURE__*/React.createElement("a", {
    href: m.downloadUrl,
    target: "_blank",
    rel: "noreferrer",
    download: true,
    className: "df-file-row"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: 7,
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.file, {
    size: 13
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, m.filename || '下载文件'), (m.format || m.sizeText) && /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)'
    }
  }, m.format ? m.format + (m.sizeText ? ' · ' : '') : '', m.sizeText || '')), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--ink-3)',
      display: 'inline-flex',
      padding: 4,
      flexShrink: 0
    },
    title: "\u4E0B\u8F7D\u6587\u4EF6"
  }, /*#__PURE__*/React.createElement(I.download, {
    size: 13
  }))) : /*#__PURE__*/React.createElement("div", {
    className: "df-file-row"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: 7,
      background: 'var(--panel-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.file, {
    size: 13
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, m.filename || '下载文件'), (m.format || m.sizeText) && /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontSize: 10.5,
      color: 'var(--ink-3)'
    }
  }, m.format ? m.format + (m.sizeText ? ' · ' : '') : '', m.sizeText || '')))) : m.type === 'agent2-tool' ? /*#__PURE__*/React.createElement(AgentToolCard, {
    m: m,
    msgIdx: i,
    openImage: openImage
  }) : m.type === 'agent2-steps' ? /*#__PURE__*/React.createElement(AgentStepsCard, {
    steps: m.steps
  }) : m.type === 'thinking' ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      paddingTop: 2
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7
    }
  }, /*#__PURE__*/React.createElement(PixelGridLoader, null), /*#__PURE__*/React.createElement("span", {
    className: "df-shimmer-text",
    style: {
      fontSize: 12,
      fontWeight: 500
    }
  }, m.meta === 'Agent' ? getThinkingPreview(m.thinkingStatus || m.text) : m.text || '思考中…'), m.startedAt ? /*#__PURE__*/React.createElement(ChatTimer, {
    startedAt: m.startedAt,
    precise: true
  }) : null), m.thinking ? /*#__PURE__*/React.createElement(ThinkingBlock, {
    text: m.thinking
  }) : null) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, m.thinking ? /*#__PURE__*/React.createElement(ThinkingBlock, {
    text: m.thinking
  }) : null, m.who === 'user' && !m.text && Array.isArray(m.attachments) && m.attachments.length ? null : /*#__PURE__*/React.createElement(CopyableTextBubble, {
    who: m.who,
    text: m.who === 'ai' && (m.feedbackError || m.meta === '错误' || /^(Agent .*失败|错误[:：]|解析错误|下载失败|设置头像失败)/.test(m.text || '')) ? formatAiImageError(m.feedbackError || m.text) : m.text,
    markdown: true
  }), m.brief || m.contract ? /*#__PURE__*/React.createElement(BriefCard, {
    brief: m.brief,
    contract: m.contract,
    completeness: m.completeness
  }) : null, Array.isArray(m.choices) && m.choices.length > 0 || Array.isArray(m.quickActions) && m.quickActions.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2
    }
  }, (m.choices || m.quickActions || []).map(function (opt, oi) {
    const isPrimary = Boolean(opt.primary) || Array.isArray(m.quickActions) && oi === 0 && /开始|确认|生成|继续/.test(String(opt.label || ''));
    return React.createElement('button', {
      key: oi,
      type: 'button',
      className: 'df-choice-pill' + (isPrimary ? ' is-primary' : ''),
      onClick: function () {
        onQuickReply(opt.value, opt.choicePayload || null);
      },
      disabled: isGenerating,
      style: {
        cursor: isGenerating ? 'default' : 'pointer',
        opacity: isGenerating ? 0.45 : 1
      }
    }, React.createElement('span', null, opt.label), React.createElement('span', {
      className: 'df-choice-arrow'
    }, React.createElement(I.chevronRight, {
      size: 11
    })));
  })) : null, m.who === 'user' && Array.isArray(m.characters) && m.characters.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'flex-end',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, /*#__PURE__*/React.createElement(I.user, {
    size: 11
  }), m.characters.map(function (card) {
    return card.name;
  }).join('、')) : null, m.who === 'user' && Array.isArray(m.attachments) && m.attachments.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'flex-end',
      display: 'inline-flex',
      flexWrap: 'wrap',
      gap: 6,
      justifyContent: 'flex-end'
    }
  }, m.attachments.map(function (name, idx) {
    return /*#__PURE__*/React.createElement("span", {
      key: idx,
      style: {
        fontSize: 11,
        padding: '3px 8px',
        borderRadius: 6,
        border: '1px solid var(--line-2)',
        background: 'var(--panel)',
        color: 'var(--ink-2)'
      }
    }, "\u8868\u683C \xB7 ", name);
  })) : null, m.who === 'user' && Array.isArray(m.refPreviews) && m.refPreviews.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'stretch',
      padding: '8px 10px',
      borderRadius: 10,
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      display: 'flex',
      flexDirection: 'column',
      gap: 7
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, "\u53C2\u8003\u56FE ", m.refPreviews.length, " \u5F20"), /*#__PURE__*/React.createElement(InlineRefStrip, {
    items: m.refPreviews,
    compact: true
  })) : null, m.who === 'user' && (!Array.isArray(m.refPreviews) || m.refPreviews.length === 0) && Array.isArray(m.refMeta) && m.refMeta.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      alignSelf: 'stretch',
      padding: '8px 10px',
      borderRadius: 10,
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, "\u53C2\u8003\u56FE ", m.refMeta.length, " \u5F20"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, m.refMeta.map(function (file, idx) {
    return /*#__PURE__*/React.createElement("div", {
      key: idx,
      style: {
        fontSize: 12,
        color: 'var(--ink-2)',
        display: 'flex',
        gap: 8,
        alignItems: 'center'
      }
    }, /*#__PURE__*/React.createElement(I.image, {
      size: 12
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, file.name || '参考图 ' + (idx + 1)));
  }))) : null))), /*#__PURE__*/React.createElement("style", null, `@keyframes pulse { 0%,100% { opacity:0.3; } 50% { opacity:1; } }`))), hasUnseen && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-unseen-pill df-pop-in",
    onClick: () => {
      stickRef.current = true;
      setHasUnseen(false);
      scrollToBottom(true);
    },
    style: {
      position: 'absolute',
      bottom: 12,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 2,
      height: 30,
      padding: '0 13px',
      borderRadius: 99,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: 12,
      fontWeight: 500
    }
  }, "\u2193 \u6709\u65B0\u6D88\u606F"));
};
const normalizeReferenceUrl = function (rawUrl) {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value, window.location.origin);
    const publicPrefixes = ['/ai-images/', '/results/', '/output/', '/avatars/'];
    if (publicPrefixes.some(function (prefix) {
      return parsed.pathname.indexOf(prefix) === 0;
    })) {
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
  return (Array.isArray(items) ? items : []).filter(function (item) {
    return referenceFileSize(item) > MAX_REFERENCE_IMAGE_BYTES;
  });
}
function formatOversizedReferenceAlert(items) {
  const names = items.map(function (item) {
    const name = item && (item.name || item.file && item.file.name) || '参考图';
    const size = referenceFileSize(item);
    return size ? name + '（' + (size / (1024 * 1024)).toFixed(1) + 'MB）' : name;
  });
  return '单张参考图不能超过 5MB，请先去掉超限图片再发送：\n' + names.slice(0, 5).join('\n') + (names.length > 5 ? '\n…共 ' + names.length + ' 张' : '');
}
function buildReferenceFileFromBlob(blobOrFile, name) {
  if (!blobOrFile) return null;
  const mime = blobOrFile.type || 'image/png';
  const ext = mime.indexOf('/') > -1 ? mime.split('/')[1] : 'png';
  const safeName = name && /\.[a-z0-9]+$/i.test(name) ? name : (name || 'reference') + '.' + ext;
  if (typeof File === 'function') {
    if (blobOrFile instanceof File && blobOrFile.name === safeName) return blobOrFile;
    return new File([blobOrFile], safeName, {
      type: mime
    });
  }
  return Object.assign({}, blobOrFile, {
    name: safeName,
    type: mime
  });
}
function computeRefReorderInsertIndex(fromIdx, targetIdx, position, length) {
  if (!Number.isInteger(fromIdx) || !Number.isInteger(targetIdx) || !Number.isInteger(length)) return -1;
  if (length <= 1 || fromIdx < 0 || fromIdx >= length || targetIdx < 0 || targetIdx >= length) return -1;
  if (position !== 'before' && position !== 'after') return -1;
  const insertAt = position === 'before' ? targetIdx : targetIdx + 1;
  if (insertAt === fromIdx || insertAt === fromIdx + 1) return -1;
  const adjusted = insertAt > fromIdx ? insertAt - 1 : insertAt;
  return Math.max(0, Math.min(length - 1, adjusted));
}
function reorderRefImages(list, draggedId, target) {
  if (!Array.isArray(list) || !draggedId || !target) return list;
  const fromIdx = list.findIndex(function (item) {
    return item && item.id === draggedId;
  });
  const adjustedInsert = computeRefReorderInsertIndex(fromIdx, target.index, target.position, list.length);
  if (adjustedInsert < 0) return list;
  const next = list.slice();
  const moved = next.splice(fromIdx, 1)[0];
  next.splice(adjustedInsert, 0, moved);
  return next;
}
function reconcileCanvasReferenceImages(prevList, incomingSpecs, maxCount, createId, blobCache) {
  const prev = Array.isArray(prevList) ? prevList : [];
  const specs = Array.isArray(incomingSpecs) ? incomingSpecs.filter(function (spec) {
    return spec && spec.sourceUrl;
  }) : [];
  const limit = typeof maxCount === 'number' && maxCount > 0 ? maxCount : MAX_REFERENCE_IMAGES;
  const makeId = typeof createId === 'function' ? createId : function () {
    return 'ref_' + Math.random().toString(36).slice(2);
  };
  const reusableByUrl = new Map();
  if (blobCache && typeof blobCache.forEach === 'function') {
    blobCache.forEach(function (val, key) {
      if (key && val) reusableByUrl.set(key, val);
    });
  }
  prev.forEach(function (entry) {
    if (entry && entry.origin === 'canvas' && entry.sourceUrl && entry.file && !entry.pending) {
      reusableByUrl.set(entry.sourceUrl, entry.file);
    }
  });
  const remainingSpecs = specs.slice();
  const kept = [];
  const removed = [];
  prev.forEach(function (entry) {
    if (!entry || entry.origin !== 'canvas') {
      kept.push(entry);
      return;
    }
    const specIdx = remainingSpecs.findIndex(function (spec) {
      return spec && spec.sourceUrl === entry.sourceUrl;
    });
    if (specIdx >= 0) {
      const matchedSpec = remainingSpecs.splice(specIdx, 1)[0];
      let updated = entry.name === matchedSpec.name ? entry : Object.assign({}, entry, {
        name: matchedSpec.name
      });
      if ((updated.pending || !updated.file) && reusableByUrl.has(updated.sourceUrl)) {
        updated = Object.assign({}, updated, {
          file: buildReferenceFileFromBlob(reusableByUrl.get(updated.sourceUrl), updated.name),
          pending: false
        });
      }
      kept.push(updated);
    } else {
      removed.push(entry);
    }
  });
  const slotsLeft = Math.max(0, limit - kept.length);
  const droppedCount = Math.max(0, remainingSpecs.length - slotsLeft);
  const added = remainingSpecs.slice(0, slotsLeft).map(function (spec) {
    const cached = reusableByUrl.get(spec.sourceUrl);
    if (cached) {
      return {
        id: makeId(),
        file: buildReferenceFileFromBlob(cached, spec.name),
        name: spec.name,
        previewUrl: spec.sourceUrl,
        sourceUrl: spec.sourceUrl,
        pending: false,
        origin: 'canvas'
      };
    }
    return {
      id: makeId(),
      file: null,
      name: spec.name,
      previewUrl: spec.sourceUrl,
      sourceUrl: spec.sourceUrl,
      pending: true,
      origin: 'canvas'
    };
  });
  const next = kept.concat(added).slice(0, limit);
  return {
    next: next,
    removed: removed,
    droppedCount: droppedCount
  };
}
const CHAT_INSPIRATION_CATEGORIES = [{
  id: 'share_card',
  label: '分享卡片'
}, {
  id: 'moments',
  label: '朋友圈'
}, {
  id: 'poster',
  label: '海报'
}, {
  id: 'long_image',
  label: '长图文'
}, {
  id: 'detail_page',
  label: '详情页'
}, {
  id: 'main_image',
  label: '主图'
}, {
  id: 'scene_compose',
  label: '场景合成'
}, {
  id: 'ai_model',
  label: 'AI模特'
}, {
  id: 'ai_tryon',
  label: 'AI换装'
}, {
  id: 'ai_wearable',
  label: 'AI穿戴'
}, {
  id: 'ai_pose',
  label: 'AI裂变姿势'
}];

// ---------- Composer ----------

const DEFAULT_COMPOSER_MODE = 'gpt-image-2.6';
const NO_SKILLS = [];
const createDraftAcceptance = function (draftRef, clear) {
  var original = draftRef.current;
  return function () {
    if (draftRef.current !== original) return false;
    clear();
    return true;
  };
};
const Composer = ({
  onSend,
  onStop,
  onParseTable,
  onSmartDistribute,
  isLoading,
  template,
  lastSubmittedMessage,
  agentEnabled,
  onToggleAgent,
  resetKey,
  onRequestSpecialTemplate,
  seedPrompt,
  onSeedConsumed,
  canvasReferenceSelection,
  agentSkills: agentSkillsProp,
  preferences
}) => {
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
  const nextRefImageId = React.useCallback(function () {
    refImageIdSeqRef.current += 1;
    return 'ref_' + refImageIdSeqRef.current + '_' + Date.now();
  }, []);
  const canvasBlobCacheRef = React.useRef(new Map());
  const inFlightCanvasUrlsRef = React.useRef(new Set());
  const composerMountedRef = React.useRef(true);
  React.useEffect(function () {
    composerMountedRef.current = true;
    return function () {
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
  if (!draftVersionRef.current || draftValues.some(function (value, i) {
    return value !== draftVersionRef.current[i];
  })) {
    draftVersionRef.current = draftValues;
  }
  const [characterEditing, setCharacterEditing] = React.useState(null);
  const [skillMenuDismissed, setSkillMenuDismissed] = React.useState(false);
  const taRef = React.useRef(null);
  const fileInputRef = React.useRef(null);
  const [composerHeight, setComposerHeight] = React.useState(null); // null = 默认自动高度
  const composerRef = React.useRef(null);
  const dragRef = React.useRef({
    dragging: false,
    startY: 0,
    startH: 0
  });
  const revokePreviewUrl = React.useCallback(function (url) {
    if (typeof url === 'string' && url.indexOf('blob:') === 0) {
      URL.revokeObjectURL(url);
    }
  }, []);
  const COLLAPSED_COMPOSER_HEIGHT = 176;
  const STATUS_COMPOSER_HEIGHT = 208;
  const MAX_COMPOSER_HEIGHT = 500;
  const minComposerHeightRef = React.useRef(COLLAPSED_COMPOSER_HEIGHT);
  const isSeedreamMode = selectedMode === 'seedream-5-5';
  const selectedWorkflowMode = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2' || selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || selectedMode === 'nano-banana-2.1' || isSeedreamMode ? 'ai-image' : selectedMode === 'special' || selectedMode === 'special_full' ? selectedMode : selectedMode === 'download' ? 'download' : selectedWorkflow;
  const normalizeBatchCount = React.useCallback(function (value) {
    const digits = String(value || '').replace(/\D+/g, '');
    if (!digits) return 1;
    const parsed = parseInt(digits, 10);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(1, Math.min(4, parsed));
  }, []);
  const parseSkillInvocation = React.useCallback(function (value) {
    const original = String(value || '');
    const trimmedLeft = original.trimStart();
    const match = trimmedLeft.match(/^\$([A-Za-z0-9_-]+)(?:\s+([\s\S]*))?$/);
    if (!match) return {
      skill: '',
      prompt: original
    };
    return {
      skill: match[1],
      prompt: String(match[2] || '').trimStart()
    };
  }, []);
  React.useEffect(function () {
    if (!selectedSkill || !agentSkills.length) return;
    if (!agentSkills.some(function (skill) {
      return skill && skill.name === selectedSkill;
    })) setSelectedSkill('');
  }, [agentSkills, selectedSkill]);
  const activeSkillInfo = React.useMemo(function () {
    const parsed = parseSkillInvocation(text);
    const skillName = selectedSkill || parsed.skill;
    if (!skillName) return null;
    const found = agentSkills.find(function (skill) {
      return skill && skill.name === skillName;
    });
    return found || {
      name: skillName,
      title: skillName,
      description: ''
    };
  }, [agentSkills, parseSkillInvocation, selectedSkill, text]);
  const skillSearch = React.useMemo(function () {
    const raw = String(text || '').trimStart();
    if (!raw.startsWith('$')) return '';
    return raw.slice(1).split(/\s+/)[0].toLowerCase();
  }, [text]);
  const isTypingSkillName = React.useMemo(function () {
    const raw = String(text || '').trimStart();
    return raw === '$' || /^\$[^\s]*$/.test(raw);
  }, [text]);
  const skillMenuOpen = Boolean(isTypingSkillName && !skillMenuDismissed || prototypePanel === 'skills');
  const filteredAgentSkills = React.useMemo(function () {
    const q = skillSearch;
    return agentSkills.filter(function (skill) {
      if (!skill || !skill.name) return false;
      if (!q) return true;
      return String(skill.name).toLowerCase().indexOf(q) >= 0 || String(skill.title || '').toLowerCase().indexOf(q) >= 0 || String(skill.description || '').toLowerCase().indexOf(q) >= 0;
    }).slice(0, 8);
  }, [agentSkills, skillSearch]);
  const skillCardDescription = React.useCallback(function (skill) {
    return String(skill && skill.summary || '').trim();
  }, []);
  const truncateSkillText = React.useCallback(function (value, maxLength) {
    const chars = Array.from(String(value || '').trim());
    if (chars.length <= maxLength) return chars.join('');
    return chars.slice(0, Math.max(0, maxLength - 1)).join('') + '…';
  }, []);
  const selectAgentSkill = React.useCallback(function (skill) {
    if (!skill || !skill.name) return;
    setSelectedSkill(skill.name);
    setSkillMenuDismissed(true);
    setText(function (prev) {
      const raw = String(prev || '');
      if (!raw.trimStart().startsWith('$')) return raw;
      const parsed = parseSkillInvocation(raw);
      return parsed.skill === skill.name ? parsed.prompt : '';
    });
    setPrototypePanel('');
    setTimeout(function () {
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
      setRefImages(function (prev) {
        let changed = false;
        const next = prev.filter(function (entry) {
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
    const incomingSpecs = canvasReferenceSelection.images.map(function (item, idx) {
      const src = normalizeReferenceUrl(item && item.src ? item.src : '');
      if (!src) return null;
      return {
        name: String(item && item.name ? item.name : 'reference-' + (idx + 1) + '.png'),
        sourceUrl: src
      };
    }).filter(Boolean);
    let droppedForToast = 0;
    setRefImages(function (prev) {
      const result = reconcileCanvasReferenceImages(prev, incomingSpecs, MAX_REFERENCE_IMAGES, nextRefImageId, canvasBlobCacheRef.current);
      result.removed.forEach(function (entry) {
        if (entry && entry.previewUrl) revokePreviewUrl(entry.previewUrl);
      });
      if (result.droppedCount > 0) {
        droppedForToast = result.droppedCount;
      }
      return result.next;
    });
    queueMicrotask(function () {
      if (droppedForToast > 0 && window.dfToast) {
        window.dfToast('参考图最多 ' + MAX_REFERENCE_IMAGES + ' 张，已忽略超出的 ' + droppedForToast + ' 张画布参考图', {
          tone: 'warn'
        });
      }
    });
  }, [canvasReferenceSelection, nextRefImageId, revokePreviewUrl]);

  // 独立拉取 refImages 中尚未加载完成的画布参考图（避免 React 18 batching / 重复 sourceUrl 卡在 pending）
  React.useEffect(() => {
    const urlsToFetch = [];
    const seen = new Set();
    refImages.forEach(function (entry) {
      if (!entry || entry.origin !== 'canvas' || !entry.pending || entry.file || !entry.sourceUrl) return;
      if (seen.has(entry.sourceUrl) || inFlightCanvasUrlsRef.current.has(entry.sourceUrl)) return;
      seen.add(entry.sourceUrl);
      urlsToFetch.push(entry.sourceUrl);
    });
    if (!urlsToFetch.length) return;
    urlsToFetch.forEach(function (url) {
      inFlightCanvasUrlsRef.current.add(url);
      (async function () {
        try {
          const response = await fetch(url, {
            credentials: 'include'
          });
          if (!response.ok) throw new Error('load_reference_failed');
          const blob = await response.blob();
          const cache = canvasBlobCacheRef.current;
          if (cache.size >= 64) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) cache.delete(oldestKey);
          }
          cache.set(url, blob);
          if (!composerMountedRef.current) return;
          setRefImages(function (prev) {
            let changed = false;
            const next = prev.map(function (entry) {
              if (!entry || entry.origin !== 'canvas' || entry.sourceUrl !== url) return entry;
              if (!entry.pending && entry.file) return entry;
              changed = true;
              return Object.assign({}, entry, {
                file: buildReferenceFileFromBlob(blob, entry.name),
                pending: false
              });
            });
            return changed ? next : prev;
          });
        } catch (err) {
          console.error('Load canvas reference images failed:', err);
          if (composerMountedRef.current) {
            setRefImages(function (prev) {
              let changed = false;
              const next = prev.map(function (entry) {
                if (!entry || entry.origin !== 'canvas' || entry.sourceUrl !== url || !entry.pending) return entry;
                changed = true;
                return Object.assign({}, entry, {
                  pending: false
                });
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
  const selectedCharacters = React.useMemo(function () {
    return selectedCharacterIds.map(function (id) {
      return characterCards.find(function (card) {
        return card.id === id;
      });
    }).filter(Boolean);
  }, [characterCards, selectedCharacterIds]);
  const characterImageCount = selectedCharacters.reduce(function (sum, card) {
    return sum + card.images.length;
  }, 0);
  const refreshCharacterCards = React.useCallback(function () {
    if (!window.API) return Promise.resolve();
    setCharacterLoading(true);
    return window.API.listCharacterCards().then(function (res) {
      const cards = res.cards || [];
      setCharacterCards(cards);
      setCharacterLimits(res.limits || null);
      // 同事删除或取消共享后，把已选的卡片也去掉，避免发送时才报错
      setSelectedCharacterIds(function (prev) {
        const next = prev.filter(function (id) {
          return cards.some(function (card) {
            return card.id === id;
          });
        });
        if (next.length === prev.length) return prev;
        window.dfToast('有角色已被删除或取消共享，已从选择中移除', {
          tone: 'warn'
        });
        return next;
      });
    }).catch(function (err) {
      console.error('Load character cards failed:', err);
    }).finally(function () {
      setCharacterLoading(false);
    });
  }, []);
  React.useEffect(function () {
    refreshCharacterCards();
  }, [refreshCharacterCards]);
  React.useEffect(function () {
    if (prototypePanel === 'characters') refreshCharacterCards();
  }, [prototypePanel, refreshCharacterCards]);
  const toggleCharacter = React.useCallback(function (card) {
    // 返回是否新选中了这张卡片
    if (selectedCharacterIds.indexOf(card.id) !== -1) {
      setSelectedCharacterIds(selectedCharacterIds.filter(function (id) {
        return id !== card.id;
      }));
      return false;
    }
    const maxCards = characterLimits && characterLimits.max_cards_per_request || 3;
    if (selectedCharacterIds.length >= maxCards) {
      window.dfToast('一次最多选 ' + maxCards + ' 个角色', {
        tone: 'warn'
      });
      return false;
    }
    if (refImages.length + characterImageCount + card.images.length > MAX_REFERENCE_IMAGES) {
      window.dfToast('参考图和角色图加起来不能超过 ' + MAX_REFERENCE_IMAGES + ' 张', {
        tone: 'warn'
      });
      return false;
    }
    setSelectedCharacterIds(selectedCharacterIds.concat([card.id]));
    return true;
  }, [characterImageCount, characterLimits, refImages.length, selectedCharacterIds]);

  // —— Composer 拖拽调整高度 ——
  const handleDragStart = React.useCallback(e => {
    e.preventDefault();
    const el = composerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      dragging: true,
      startY: e.clientY,
      startH: rect.height,
      minH: minComposerHeightRef.current
    };
    document.body.style.cursor = 'ns-resize';
  }, []);
  React.useEffect(() => {
    const onMove = e => {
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
    const onPointerDown = function (e) {
      if (!composerRef.current) return;
      if (!composerRef.current.contains(e.target)) {
        setPrototypePanel('');
        if (skillMenuOpen) setSkillMenuDismissed(true);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return function () {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [prototypePanel, skillMenuOpen]);

  // 外部触发：从灵感页“生成同款”传过来，自动选择生图模式并填入 prompt
  // seedPrompt 可以是字符串，或 { text, mode }（mode 缺省为 gpt-image-2.6，'' 表示默认问答）
  React.useEffect(() => {
    if (!seedPrompt) return;
    const seed = typeof seedPrompt === 'object' ? seedPrompt : {
      text: seedPrompt
    };
    if (seed.skill) {
      // 选技能只挂上技能并聚焦输入框，不改当前模式
      setSelectedSkill(seed.skill);
      setSkillMenuDismissed(true);
    } else {
      const mode = typeof seed.mode === 'string' ? seed.mode : 'gpt-image-2.6';
      setSelectedMode(mode);
      if (mode === 'special_full') setSpecialRouteMode('full');else if (mode === 'special') setSpecialRouteMode('auto');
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
    setSelectedMode(function (prev) {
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
  const IMAGE_TYPES = [{
    key: 'png',
    label: 'PNG'
  }, {
    key: 'white',
    label: '白底'
  }, {
    key: 'model',
    label: '模特'
  }, {
    key: 'shadow',
    label: '阴影'
  }, {
    key: 'white2x',
    label: '白底x2'
  }];
  const AI_QUALITIES = ['1K', '2K', '4K'];
  // 生图模型共用的比例和分辨率选项。
  const AI_OPTIONS = {
    auto: {
      label: 'auto',
      qualities: ['1K', '2K', '4K'],
      preview: 'auto',
      px: {
        '1K': 'auto',
        '2K': 'auto',
        '4K': 'auto'
      }
    },
    '1:1': {
      label: '1:1',
      qualities: ['1K', '2K', '4K'],
      preview: '1024×1024',
      px: {
        '1K': '1024×1024',
        '2K': '2048×2048',
        '4K': '2880×2880'
      }
    },
    '3:2': {
      label: '3:2',
      qualities: ['1K', '2K', '4K'],
      preview: '1536×1024',
      px: {
        '1K': '1536×1024',
        '2K': '2048×1360',
        '4K': '3520×2336'
      }
    },
    '2:3': {
      label: '2:3',
      qualities: ['1K', '2K', '4K'],
      preview: '1024×1536',
      px: {
        '1K': '1024×1536',
        '2K': '1360×2048',
        '4K': '2336×3520'
      }
    },
    '4:3': {
      label: '4:3',
      qualities: ['1K', '2K', '4K'],
      preview: '1024×768',
      px: {
        '1K': '1024×768',
        '2K': '2048×1536',
        '4K': '3312×2480'
      }
    },
    '3:4': {
      label: '3:4',
      qualities: ['1K', '2K', '4K'],
      preview: '768×1024',
      px: {
        '1K': '768×1024',
        '2K': '1536×2048',
        '4K': '2480×3312'
      }
    },
    '5:4': {
      label: '5:4',
      qualities: ['1K', '2K', '4K'],
      preview: '1280×1024',
      px: {
        '1K': '1280×1024',
        '2K': '2560×2048',
        '4K': '3216×2576'
      }
    },
    '16:9': {
      label: '16:9',
      qualities: ['1K', '2K', '4K'],
      preview: '1536×864',
      px: {
        '1K': '1536×864',
        '2K': '2048×1152',
        '4K': '3840×2160'
      }
    },
    '9:16': {
      label: '9:16',
      qualities: ['1K', '2K', '4K'],
      preview: '864×1536',
      px: {
        '1K': '864×1536',
        '2K': '1152×2048',
        '4K': '2160×3840'
      }
    }
  };
  const activeAiModel = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2' ? selectedMode : selectedMode === 'nano-banana-2.1' ? 'nano-banana-3' : selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || isSeedreamMode ? selectedMode : '';
  const activeMode = selectedMode === 'gpt-image-2.6' || selectedMode === 'gpt-image-2' || selectedMode === 'nano-banana-pro' || selectedMode === 'nano-banana-3' || selectedMode === 'nano-banana-2.1' || isSeedreamMode ? 'ai-image' : selectedMode === 'special_full' || selectedMode === 'special' ? selectedMode : selectedWorkflow === 'distribute' ? 'distribute' : selectedWorkflow === 'compose' ? 'compose' : 'chat';
  const isSpecialTemplate = Boolean(template && (template.is_special || template.is_special_full));
  const isImageTypeLocked = activeMode === 'ai-image' || activeMode === 'special' || activeMode === 'special_full' || isSpecialTemplate;
  const nanoBanana3Options = {
    auto: {
      label: 'auto',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '1024×1024',
      px: {
        '1K': '1024×1024',
        '2K': '2048×2048',
        '4K': '4096×4096',
        '8K': '8192×8192'
      }
    },
    '1:1': {
      label: '1:1',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '1024×1024',
      px: {
        '1K': '1024×1024',
        '2K': '2048×2048',
        '4K': '4096×4096',
        '8K': '8192×8192'
      }
    },
    '3:2': {
      label: '3:2',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '1248×832',
      px: {
        '1K': '1248×832',
        '2K': '2496×1664',
        '4K': '4992×3328',
        '8K': '9984×6656'
      }
    },
    '2:3': {
      label: '2:3',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '832×1248',
      px: {
        '1K': '832×1248',
        '2K': '1664×2496',
        '4K': '3328×4992',
        '8K': '6656×9984'
      }
    },
    '4:3': {
      label: '4:3',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '1152×896',
      px: {
        '1K': '1152×896',
        '2K': '2304×1792',
        '4K': '4608×3584',
        '8K': '9344×7008'
      }
    },
    '3:4': {
      label: '3:4',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '896×1152',
      px: {
        '1K': '896×1152',
        '2K': '1792×2304',
        '4K': '3584×4608',
        '8K': '7008×9344'
      }
    },
    '5:4': {
      label: '5:4',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '4:5': {
      label: '4:5',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '16:9': {
      label: '16:9',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '1376×768',
      px: {
        '1K': '1376×768',
        '2K': '2752×1536',
        '4K': '5504×3072',
        '8K': '10880×6120'
      }
    },
    '9:16': {
      label: '9:16',
      qualities: ['1K', '2K', '4K', '8K'],
      preview: '768×1376',
      px: {
        '1K': '768×1376',
        '2K': '1536×2752',
        '4K': '3072×5504',
        '8K': '6120×10880'
      }
    },
    '21:9': {
      label: '21:9',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '1:4': {
      label: '1:4',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '4:1': {
      label: '4:1',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '1:8': {
      label: '1:8',
      qualities: ['1K', '2K', '4K', '8K']
    },
    '8:1': {
      label: '8:1',
      qualities: ['1K', '2K', '4K', '8K']
    }
  };
  const seedreamOptions = {};
  ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '2:1', '1:2', '21:9'].forEach(function (ratio) {
    seedreamOptions[ratio] = {
      label: ratio,
      qualities: ['1K', '1.5K', '2K']
    };
  });
  const aiOptionMap = isSeedreamMode ? seedreamOptions : activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1' ? nanoBanana3Options : AI_OPTIONS;
  const AI_RATIOS = Object.keys(aiOptionMap);
  const currentAiRatioMeta = aiOptionMap[aiRatio] || aiOptionMap[AI_RATIOS[0]];
  const _rawQualities = currentAiRatioMeta ? currentAiRatioMeta.qualities : AI_QUALITIES;
  const allowedAiQualities = _rawQualities;
  const currentAiPx = currentAiRatioMeta && currentAiRatioMeta.px ? currentAiRatioMeta.px[aiQuality] || currentAiRatioMeta.preview : '';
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
  const selectWorkflow = React.useCallback(function (next) {
    if (agentEnabled) return;
    const mode = next && next.mode ? next.mode : '';
    setSelectedMode(mode);
    if (mode === 'special_full') setSpecialRouteMode('full');else if (mode === 'special') setSpecialRouteMode('auto');
    setSelectedSkill('');
    setSelectedWorkflow(next && next.workflow ? next.workflow : 'chat');
    setPrototypePanel('');
    setTimeout(() => {
      const el = taRef.current;
      if (el) el.focus();
    }, 0);
  }, [agentEnabled]);
  const restoreMessage = React.useCallback(message => {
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
    const smartFile = files.find(function (item) {
      return item.kind === 'smart-distribute' && item.file;
    });
    if (smartFile) {
      if (isLoading) return;
      if (onSmartDistribute) {
        onSmartDistribute(smartFile.file, smartFile.name, smartDistributeMode).catch(function (err) {
          console.error('Smart distribute send error:', err);
        });
      }
      setFiles(function (prev) {
        return prev.filter(function (item) {
          return item !== smartFile;
        });
      });
      setText('');
      return;
    }
    const message = selectedSkill ? '$' + selectedSkill + (body ? ' ' + body : '') : body;
    const skillInvocation = parseSkillInvocation(message);
    const sendMessage = message;
    const executionMessage = skillInvocation.skill ? skillInvocation.prompt : message;
    const tablesToSend = agentEnabled ? files.filter(function (item) {
      return item.kind === 'agent-table';
    }) : [];
    // Agent 模式下可以只发表格不写字（先发表格、下一句再说要做什么）
    if (!executionMessage && !tablesToSend.length || isLoading) return;
    if (refImages.some(function (item) {
      return item && item.pending;
    })) {
      window.dfToast('参考图还在加载，请稍候再发送');
      return;
    }
    const oversizedRefs = listOversizedReferences(refImages);
    if (oversizedRefs.length) {
      window.dfToast(formatOversizedReferenceAlert(oversizedRefs), {
        tone: 'warn',
        duration: 6000
      });
      return;
    }
    if (characterAvailable && refImages.length + characterImageCount > MAX_REFERENCE_IMAGES) {
      window.dfToast('参考图和角色图加起来不能超过 ' + MAX_REFERENCE_IMAGES + ' 张，请减少后再发送', {
        tone: 'warn',
        duration: 6000
      });
      return;
    }
    const imagesToSend = [...refImages];
    const normalizedBatchCount = normalizeBatchCount(aiBatchCount);
    const deferClearDraft = Boolean(agentEnabled && selectedWorkflowMode !== 'ai-image');
    const clearDraft = function () {
      if (tablesToSend.length) setFiles(function (prev) {
        return prev.filter(function (item) {
          return item.kind !== 'agent-table';
        });
      });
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
      batchCount: activeMode === 'ai-image' || Boolean(skillInvocation.skill) ? normalizedBatchCount : 1,
      skill: skillInvocation.skill || '',
      skillPrompt: executionMessage,
      characterIds: characterAvailable ? selectedCharacters.map(function (card) {
        return card.id;
      }) : [],
      characters: characterAvailable ? selectedCharacters.map(function (card) {
        return {
          id: card.id,
          name: card.name
        };
      }) : [],
      tables: tablesToSend.map(function (item) {
        return item.file;
      }),
      onDraftAccepted: deferClearDraft ? createDraftAcceptance(draftVersionRef, clearDraft) : null
    });
    if (!deferClearDraft) {
      clearDraft();
    }
  };
  const overlayRef = React.useRef(null);
  const hasRefTag = React.useMemo(() => /([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)/.test(text), [text]);
  const handleScrollSync = React.useCallback(e => {
    if (overlayRef.current) {
      overlayRef.current.scrollTop = e.target.scrollTop;
    }
  }, []);
  const renderFormattedOverlayText = React.useCallback(function (rawText) {
    if (!rawText) return null;
    const regex = /([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)/g;
    const parts = String(rawText).split(regex);
    return parts.map(function (part, i) {
      const isTag = /^([@＃#](?:图片|图)?\d+|(?:图|图片)\d+)$/.test(part);
      if (isTag) {
        return /*#__PURE__*/React.createElement("mark", {
          key: i,
          style: {
            background: 'rgba(99, 102, 241, 0.12)',
            color: 'transparent',
            borderRadius: 3,
            boxShadow: '0 0 0 2px rgba(99, 102, 241, 0.12)',
            padding: 0,
            margin: 0,
            font: 'inherit'
          }
        }, part);
      }
      return /*#__PURE__*/React.createElement("span", {
        key: i,
        style: {
          color: 'transparent'
        }
      }, part);
    });
  }, []);
  const insertRefTag = React.useCallback(idx => {
    const tag = `@图片${idx + 1} `;
    setText(function (prev) {
      const current = String(prev || '');
      const input = taRef.current;
      if (!input) return current + tag;
      const start = input.selectionStart ?? current.length;
      const end = input.selectionEnd ?? current.length;
      const next = current.slice(0, start) + tag + current.slice(end);
      setTimeout(function () {
        if (!taRef.current) return;
        taRef.current.focus();
        const newPos = start + tag.length;
        taRef.current.setSelectionRange(newPos, newPos);
      }, 0);
      return next;
    });
  }, []);
  const loadQuickPrompts = React.useCallback(function () {
    if (!window.API || !window.API.listQuickPrompts) return;
    setQuickPromptsLoading(true);
    window.API.listQuickPrompts().then(function (prompts) {
      setQuickPrompts(Array.isArray(prompts) ? prompts : []);
      setQuickPromptsLoaded(true);
    }).catch(function (err) {
      console.error('加载常用语失败', err);
      window.dfError(err, '常用语暂时无法加载，请稍后重新打开。');
    }).finally(function () {
      setQuickPromptsLoading(false);
    });
  }, []);
  React.useEffect(function () {
    if (prototypePanel === 'quick_prompts') {
      loadQuickPrompts();
    }
  }, [prototypePanel, loadQuickPrompts]);
  const insertPromptToComposer = React.useCallback(function (snippet) {
    if (!snippet) return;
    setText(function (prev) {
      const current = String(prev || '');
      const input = taRef.current;
      if (!input || !current.trim()) {
        const next = snippet;
        setTimeout(function () {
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
      setTimeout(function () {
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
  const handleDeleteQuickPrompt = React.useCallback(function (id) {
    if (!id || !window.API || !window.API.deleteQuickPrompt) return;
    window.API.deleteQuickPrompt(id).then(function () {
      setQuickPrompts(function (prev) {
        return prev.filter(function (p) {
          return p.id !== id;
        });
      });
    }).catch(function (err) {
      console.error('删除常用语失败', err);
      window.dfError(err, '常用语暂时无法删除，请稍后再试。');
    });
  }, []);
  const handleSaveQuickPrompt = React.useCallback(function () {
    if (!quickPromptEditing || !window.API) return;
    const content = String(quickPromptEditing.content || '').trim();
    if (!content) return;
    setQuickPromptSaving(true);
    const promise = quickPromptEditing.id ? window.API.updateQuickPrompt(quickPromptEditing.id, {
      content: content,
      title: content.slice(0, 30)
    }) : window.API.createQuickPrompt({
      content: content,
      title: content.slice(0, 30)
    });
    promise.then(function (saved) {
      if (!saved) return;
      setQuickPrompts(function (prev) {
        if (quickPromptEditing.id) {
          return prev.map(function (p) {
            return p.id === saved.id ? saved : p;
          });
        } else {
          return [saved].concat(prev.filter(function (p) {
            return p.id !== saved.id;
          }));
        }
      });
      setQuickPromptEditing(null);
    }).catch(function (err) {
      console.error('保存常用语失败', err);
      window.dfError(err, '常用语暂时无法保存，请稍后再试。');
    }).finally(function () {
      setQuickPromptSaving(false);
    });
  }, [quickPromptEditing]);
  const handleKeyDown = e => {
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
    if (e.key === 'Backspace' && start === end) {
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
    if (e.key === 'Backspace' && String(text || '').trimStart().startsWith('$') && start <= String(text || '').indexOf('$') + 1 && end <= String(text || '').indexOf('$') + 1) {
      e.preventDefault();
      setText('');
      setSelectedSkill('');
      setSkillMenuDismissed(true);
      setPrototypePanel('');
      return;
    }
    if (e.key === 'Backspace' && activeSkillInfo && start === 0 && end === 0) {
      e.preventDefault();
      setSelectedSkill('');
      setSkillMenuDismissed(true);
      return;
    }
    if (e.key === 'ArrowDown' && files.length === 0 && refImages.length === 0 && lastSubmittedMessage && currentMessage === lastSubmittedMessage) {
      e.preventDefault();
      clearComposer();
      return;
    }
    if (e.key === 'ArrowUp' && !text.trim() && files.length === 0 && refImages.length === 0 && lastSubmittedMessage) {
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
  const handleTextChange = e => {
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
  const handleFileSelect = e => {
    const fileList = Array.from(e.target.files || []);
    if (!fileList.length) return;
    const images = fileList.filter(f => f.type.startsWith('image/'));
    const others = fileList.filter(f => !f.type.startsWith('image/'));
    if (images.length) addImageFiles(images);
    if (others.length && agentEnabled) {
      // Agent 支持表格（价格核对等），随消息一起发给 Agent
      const tables = others.filter(f => /\.(xlsx|xlsm|csv)$/i.test(f.name));
      if (tables.length < others.length) window.dfToast('Agent 支持上传图片和表格（xlsx、xlsm、csv）', {
        tone: 'warn'
      });
      if (tables.length) {
        setFiles(prev => prev.concat(tables.map(f => ({
          name: f.name,
          size: formatFileSize(f.size),
          file: f,
          kind: 'agent-table'
        }))));
      }
    } else if (others.length) {
      const file = others[0];
      if (selectedWorkflow === 'distribute' && isSmartDistributeFile(file)) {
        addSmartDistributeFile(file);
      } else {
        const fileObj = {
          name: file.name,
          size: formatFileSize(file.size),
          file,
          imageType
        };
        setFiles(prev => [...prev, fileObj]);
        if (onParseTable) {
          onParseTable(file, file.name, imageType).catch(err => console.error('Parse table error:', err));
        }
      }
    }
    e.target.value = '';
  };
  const handlePaste = e => {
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
  const removeRefImage = idx => {
    resetRefDragState();
    setRefImages(function (prev) {
      const target = prev[idx];
      if (!target) return prev;
      revokePreviewUrl(target.previewUrl);
      return prev.filter(function (_, i) {
        return i !== idx;
      });
    });
  };
  const clearRefImages = React.useCallback(() => {
    resetRefDragState();
    setRefImages(function (prev) {
      prev.forEach(function (r) {
        if (r && r.previewUrl) revokePreviewUrl(r.previewUrl);
      });
      return [];
    });
  }, [resetRefDragState, revokePreviewUrl]);

  // 拖拽期间若卡片被外部卸载（如画布选区变更、resetKey），自动复位拖拽态，防止阻塞后续外部文件拖入
  React.useEffect(() => {
    const activeId = draggingRefIdRef.current;
    if (!activeId) return;
    if (refImages.length <= 1 || !refImages.some(function (item) {
      return item && item.id === activeId;
    })) {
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
    setRefImages(function (prev) {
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
    const position = e.clientX - rect.left < rect.width / 2 ? 'before' : 'after';
    const fromIdx = refImages.findIndex(function (item) {
      return item && item.id === activeId;
    });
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
      const nextTarget = {
        index: idx,
        position: position
      };
      refDropTargetRef.current = nextTarget;
      setRefDropTarget(nextTarget);
    }
  }, [refImages]);
  const handleRefStripDragOver = React.useCallback(e => {
    if (!draggingRefIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  }, []);
  const handleRefStripDragLeave = React.useCallback(e => {
    if (!draggingRefIdRef.current) return;
    if (e.currentTarget && e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
    if (refDropTargetRef.current !== null) {
      refDropTargetRef.current = null;
      setRefDropTarget(null);
    }
  }, []);
  const handleRefDrop = React.useCallback(e => {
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
  const addImageFiles = React.useCallback(files => {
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
        origin: 'manual'
      }));
      return [...prev, ...toAdd];
    });
    return Math.min(images.length, Math.max(0, MAX_REFERENCE_IMAGES - refImages.length));
  }, [nextRefImageId, refImages.length]);
  const handleDragEnter = e => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingOver(true);
  };
  const handleDragOver = e => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };
  const handleDragLeave = e => {
    if (draggingRefIdRef.current) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) setIsDraggingOver(false);
  };
  const handleDrop = e => {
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
      var excels = Array.from(files || []).filter(function (f) {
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
  const formatFileSize = bytes => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };
  const isSmartDistributeFile = function (file) {
    return file && /\.(xlsx|xlsm)$/i.test(file.name || '');
  };
  const addSmartDistributeFile = function (file) {
    if (!isSmartDistributeFile(file)) return false;
    const fileObj = {
      name: file.name,
      size: formatFileSize(file.size),
      file,
      kind: 'smart-distribute'
    };
    setFiles(function (prev) {
      return prev.filter(function (item) {
        return item.kind !== 'smart-distribute';
      }).concat(fileObj);
    });
    return true;
  };
  const canSend = Boolean(text.trim() || files.length) && !isLoading;
  const getTaskDefinitions = React.useCallback(function () {
    return [{
      id: 'chat',
      label: '问答',
      iconKey: 'sparkles',
      workflow: 'chat',
      mode: ''
    }, {
      id: 'gpt-image',
      label: 'GPT Image 2.6',
      iconKey: 'image',
      iconSrc: 'src/icon/openai.png',
      workflow: 'chat',
      mode: 'gpt-image-2.6'
    }, {
      id: 'gpt-image-2',
      label: 'GPT Image 2',
      iconKey: 'image',
      iconSrc: 'src/icon/openai.png',
      workflow: 'chat',
      mode: 'gpt-image-2'
    }, {
      id: 'nano-banana',
      label: 'Nano Banana Pro',
      iconKey: 'image',
      iconSrc: 'src/icon/gemini-color.png',
      workflow: 'chat',
      mode: 'nano-banana-pro'
    }, {
      id: 'nano-banana-3',
      label: 'Nano Banana 3',
      iconKey: 'image',
      iconSrc: 'src/icon/gemini-color.png',
      workflow: 'chat',
      mode: 'nano-banana-3'
    }, {
      id: 'seedream-5.5',
      label: 'Seedream 5.5',
      iconKey: 'image',
      iconSrc: 'src/icon/doubao.svg',
      workflow: 'chat',
      mode: 'seedream-5-5'
    }, {
      id: 'distribute',
      label: '智能铺货',
      iconKey: 'grid',
      workflow: 'distribute',
      mode: ''
    }, {
      id: 'special',
      label: '特殊品',
      iconKey: 'layers',
      workflow: 'chat',
      mode: template && template.is_special_full ? 'special_full' : 'special'
    }];
  }, [template && template.is_special_full, isSeedreamMode, selectedMode]);
  const getTaskIcon = React.useCallback(function (iconKey) {
    return I[iconKey] || I.sparkles;
  }, []);
  const characterAvailable = agentEnabled || activeMode === 'ai-image' || Boolean(activeSkillInfo);
  const activeTaskLabel = activeMode === 'ai-image' ? isSeedreamMode ? 'Seedream 5.5' : activeAiModel === 'nano-banana-3' ? 'Nano Banana 3' : activeAiModel === 'nano-banana-2.1' ? 'Nano Banana 3' : activeAiModel === 'nano-banana-pro' ? 'Nano Banana Pro' : activeAiModel === 'gpt-image-2' ? 'GPT Image 2' : 'GPT Image 2.6' : activeMode === 'special_full' ? '完整特殊品' : activeMode === 'special' ? '特殊品' : selectedWorkflow === 'compose' ? '智能铺品' : selectedWorkflow === 'distribute' ? '智能铺货' : selectedWorkflow === 'download' ? '花瓣下载' : '问答';
  const activeTaskIconKey = activeMode === 'ai-image' ? 'image' : activeMode === 'special' || activeMode === 'special_full' ? 'layers' : selectedWorkflow === 'compose' || selectedWorkflow === 'distribute' ? 'grid' : selectedWorkflow === 'download' ? 'download' : 'sparkles';
  const activeTaskIcon = getTaskIcon(activeTaskIconKey);
  const activeTaskIconSrc = activeMode === 'ai-image' ? isSeedreamMode ? 'src/icon/doubao.svg' : activeAiModel.indexOf('nano-banana') === 0 ? 'src/icon/gemini-color.png' : 'src/icon/openai.png' : null;
  const qualityMap = {
    auto: '自动',
    medium: '中等',
    xhigh: '高',
    max: '最高'
  };
  const qualityTag = activeAiModel === 'gpt-image-2.6' && aiQualityTier && aiQualityTier !== 'auto' ? ' · ' + (qualityMap[aiQualityTier] || aiQualityTier) : '';
  const modeParamLabel = activeMode === 'ai-image' ? aiRatio + ' · ' + aiQuality + (activeAiModel === 'gpt-image-2.6' ? ' · ' + ({
    flare: '快速',
    sunburst: '优质'
  }[aiVariant] || aiVariant) + qualityTag : '') : activeMode === 'special_full' ? '线路 完整' : activeMode === 'special' ? '线路 ' + (specialRouteMode === 'auto' ? '自动' : specialRouteMode === 'full' ? '完整' : '普通') : selectedWorkflow === 'compose' ? imageType ? '素材 ' + (IMAGE_TYPES.find(t => t.key === imageType)?.label || imageType) : '' : selectedWorkflow === 'distribute' ? smartDistributeMode === 'patch' ? '方式 增量' : '方式 全量' : '';
  const isSub2ApiRoute = activeMode === 'ai-image' && (aiProvider === 'sub2api' || aiProvider === 'auto' && (activeAiModel === 'gpt-image-2.6' || activeAiModel === 'gpt-image-2') && (aiQuality === '1K' || !aiQuality) && !(activeAiModel === 'gpt-image-2.6' && (aiQualityTier === 'max' || aiQualityTier === 'xhigh')));
  const selectedSettingBits = [activeSkillInfo ? '$' + (activeSkillInfo.title || activeSkillInfo.name) : '', activeSkillInfo ? '' : agentEnabled ? 'Agent' : activeTaskLabel, agentEnabled ? '沉浸创作' : activeMode === 'ai-image' ? '⚡ 智能' : '', agentEnabled ? '' : modeParamLabel, activeMode === 'ai-image' && normalizeBatchCount(aiBatchCount) > 1 ? 'x' + normalizeBatchCount(aiBatchCount) : '', refImages.length > 0 ? 'ref ' + refImages.length + '/' + MAX_REFERENCE_IMAGES : '', files.length > 0 ? '文件 ' + files.length : ''].filter(Boolean);
  const composerPlaceholder = agentEnabled ? '说一句需求，例如：生成 3 张小红书风格的跑步海报图' : activeMode === 'ai-image' ? activeAiModel.indexOf('nano-banana') === 0 ? '描述要怎么编辑参考图，例如：保留鞋型，换成雨天街拍背景' : '描述想生成的画面，例如：电商主图，白色跑鞋，清爽科技感' : activeMode === 'special_full' ? 'ABAW023-6，飓风2 极限之力 雷暴篮球专业比赛鞋，5月20日 10点发售' : activeMode === 'special' ? 'ABAW023-6，飓风2 极限之力 雷暴篮球专业比赛鞋，5月20日 10点发售' : selectedWorkflow === 'compose' ? '上传表格后补充合成要求，例如：优先使用白底图，文案保持简洁' : selectedWorkflow === 'distribute' ? '上传或拖入 Excel（.xlsx / .xlsm），确认参数后发送生成铺货 JSON' : selectedWorkflow === 'download' ? '输入花瓣项目 ID 或链接，格式会自动识别' : '忘了怎么用？试试直接提问吧';
  // Agent 模式只在选了技能时显示状态栏（用来展示和取消技能），其余信息不需要
  const statusBarVisible = agentEnabled ? Boolean(activeSkillInfo) : Boolean(text.trim() || selectedMode || modeParamLabel || refImages.length > 0 || files.length > 0 || activeSkillInfo || skillMenuOpen || !agentEnabled && prototypePanel);
  const minComposerHeight = statusBarVisible ? STATUS_COMPOSER_HEIGHT : COLLAPSED_COMPOSER_HEIGHT;
  minComposerHeightRef.current = minComposerHeight;
  const prototypeToolButton = function (panel, title, icon, label, options) {
    const open = prototypePanel === panel;
    return React.createElement('button', Object.assign({
      type: 'button',
      className: 'df-tool-btn',
      'data-active': open ? 'true' : 'false',
      onClick: function () {
        setPrototypePanel(open ? '' : panel);
      },
      onMouseDown: function (e) {
        e.preventDefault();
      },
      // 鼠标点击不抢焦点，避免按钮上出现浏览器的蓝色焦点框；键盘操作不受影响
      title: title,
      style: Object.assign({
        height: 36,
        minWidth: label ? 74 : 36,
        padding: label ? '0 12px' : 0,
        gap: 7,
        cursor: 'pointer',
        flexShrink: 0
      }, options || {})
    }), icon, label ? React.createElement('span', {
      style: {
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap'
      }
    }, label) : null);
  };
  const closeCharacterPanel = function () {
    setPrototypePanel('');
    if (taRef.current) taRef.current.focus();
  };
  const renderSkillMenu = function () {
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
        backdropFilter: 'blur(14px)'
      }
    }, filteredAgentSkills.length ? filteredAgentSkills.map(function (skill) {
      const active = activeSkillInfo && activeSkillInfo.name === skill.name;
      const cardDescription = skillCardDescription(skill);
      return React.createElement('button', {
        key: skill.name,
        type: 'button',
        onMouseDown: function (e) {
          e.preventDefault();
          selectAgentSkill(skill);
        },
        onClick: function (e) {
          e.preventDefault();
        },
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
          transition: 'background 140ms, border-color 140ms, transform 140ms'
        }
      }, React.createElement('span', {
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
          background: 'var(--panel-2)'
        }
      }, '✦'), React.createElement('span', {
        style: {
          fontSize: 13,
          fontWeight: 750,
          color: 'var(--ink)',
          flexShrink: 0,
          maxWidth: 150,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }
      }, truncateSkillText(skill.title || skill.name, 24)), cardDescription ? React.createElement('span', {
        style: {
          fontSize: 11,
          color: 'var(--ink-3)',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        },
        title: cardDescription
      }, truncateSkillText(cardDescription, 18)) : null);
    }) : React.createElement('div', {
      style: {
        padding: 12,
        fontSize: 12,
        color: 'var(--ink-3)'
      }
    }, '没有匹配的 Skill'));
  };
  const protoChipStyle = function (active) {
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
      minHeight: 30
    };
  };
  const protoPanelShell = function (children, width, options) {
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
      onClick: function () {
        setPrototypePanel('');
        setQuickPromptEditing(null);
      },
      style: {
        position: 'fixed',
        inset: 0,
        zIndex: 19
      }
    }), React.createElement('div', {
      key: 'panel',
      style: {
        position: 'absolute',
        left: fill ? 0 : fluid ? 8 : alignRight ? 'auto' : 0,
        right: fill ? 0 : fluid ? 8 : alignRight ? 0 : 'auto',
        bottom: 58,
        width: fill || fluid ? 'auto' : width || 360,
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
        boxSizing: 'border-box'
      }
    }, children));
  };
  const protoSectionLabel = function (text) {
    return React.createElement('div', {
      className: 'mono',
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        margin: '12px 0 7px'
      }
    }, text);
  };
  const renderPrototypePanel = function () {
    if (!prototypePanel) return null;
    if (prototypePanel === 'task') {
      const tasks = getTaskDefinitions();
      return protoPanelShell(React.createElement(React.Fragment, null, React.createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 12
        }
      }, React.createElement('div', {
        style: {
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: 'var(--ink)'
        }
      }, '选择功能'), React.createElement('div', {
        className: 'mono',
        style: {
          fontSize: 11,
          color: 'var(--ink-3)'
        }
      }, 'live')), React.createElement('div', {
        style: {
          marginTop: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 2
        }
      }, tasks.map(function (item) {
        const isAvailable = item.available !== false;
        const active = item.mode ? selectedMode === item.mode : !selectedMode && selectedWorkflow === item.workflow;
        const IconComp = getTaskIcon(item.iconKey);
        return React.createElement('button', {
          key: item.label,
          type: 'button',
          disabled: !isAvailable,
          onClick: function () {
            if (isAvailable) selectWorkflow(item);
          },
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
            opacity: isAvailable ? 1 : 0.4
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
            opacity: isAvailable ? 1 : 0.5
          }
        }, item.iconSrc ? React.createElement('img', {
          src: item.iconSrc,
          alt: '',
          style: {
            width: item.iconSrc.indexOf('gemini') >= 0 ? 15 : 14,
            height: item.iconSrc.indexOf('gemini') >= 0 ? 15 : 14,
            objectFit: 'contain',
            display: 'block'
          }
        }) : React.createElement(IconComp, {
          size: 12
        })), React.createElement('div', {
          style: {
            flex: 1,
            minWidth: 0
          }
        }, React.createElement('div', {
          style: {
            fontSize: 13,
            fontWeight: 700,
            color: 'var(--ink)'
          }
        }, item.label)));
      }))), 240);
    }
    if (prototypePanel === 'params') {
      const sizeItems = AI_RATIOS.map(function (ratio) {
        return [ratio, ratio === 'auto' ? '自动' : ratio];
      });
      const ratioIconSize = function (key) {
        const base = 10;
        if (key === 'auto') return {
          w: base,
          h: base
        };
        const parts = String(key).split(':');
        const rw = parseFloat(parts[0]) || 1;
        const rh = parseFloat(parts[1]) || 1;
        if (rw >= rh) {
          return {
            w: base + 3,
            h: Math.max(6, Math.round((base + 3) * rh / rw))
          };
        }
        return {
          w: Math.max(6, Math.round((base + 3) * rw / rh)),
          h: base + 3
        };
      };
      const isImageParams = activeMode === 'ai-image';
      const isSpecialParams = activeMode === 'special' || activeMode === 'special_full';
      const isComposeParams = activeMode === 'compose';
      const isDistributeParams = activeMode === 'distribute';
      const paramsTitle = isImageParams ? '生图参数' : isSpecialParams ? '特殊品参数' : isComposeParams ? '合成参数' : isDistributeParams ? '铺货参数' : '问答参数';
      const batchCountValue = normalizeBatchCount(aiBatchCount);
      const imageFieldLabel = function (text, extraStyle) {
        return React.createElement('div', {
          style: Object.assign({
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--ink-2)',
            letterSpacing: '-0.01em',
            marginBottom: 8
          }, extraStyle || {})
        }, text);
      };
      return protoPanelShell(React.createElement(React.Fragment, null, !isImageParams && React.createElement('div', {
        style: {
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: 'var(--ink)'
        }
      }, paramsTitle), isImageParams && React.createElement(React.Fragment, null, imageFieldLabel(activeAiModel === 'gpt-image-2' || activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1' || isSeedreamMode ? '比例' : '尺寸'), React.createElement('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          gap: 6
        }
      }, sizeItems.map(function (item) {
        const active = aiRatio === item[0];
        const dims = ratioIconSize(item[0]);
        return React.createElement('button', {
          key: item[0],
          type: 'button',
          onClick: function () {
            setAiRatio(item[0]);
          },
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
            minWidth: 0
          }
        }, item[0] === 'auto' ? active ? React.createElement(I.check, {
          size: 12,
          stroke: 2.2
        }) : React.createElement('div', {
          style: {
            width: 10,
            height: 10,
            borderRadius: 2.5,
            border: '1.5px solid currentColor',
            opacity: 0.7,
            flexShrink: 0
          }
        }) : React.createElement('div', {
          style: {
            width: dims.w,
            height: dims.h,
            borderRadius: 2,
            border: '1.5px solid currentColor',
            opacity: active ? 0.95 : 0.7,
            flexShrink: 0
          }
        }), React.createElement('span', {
          style: {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }
        }, item[1]));
      })), activeAiModel === 'gpt-image-2.6' && React.createElement('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 16,
          alignItems: 'start',
          marginTop: 12
        }
      }, React.createElement('div', null, imageFieldLabel('类型'), React.createElement('div', {
        style: {
          display: 'flex',
          width: '100%',
          alignItems: 'stretch',
          border: '1px solid var(--line)',
          borderRadius: 9,
          overflow: 'hidden',
          background: 'var(--panel)'
        }
      }, [['flare', '快速'], ['sunburst', '优质']].map(function (item, idx) {
        const active = aiVariant === item[0];
        return React.createElement('button', {
          key: item[0],
          type: 'button',
          onClick: function () {
            setAiVariant(item[0]);
          },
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
            letterSpacing: '-0.01em'
          }
        }, item[1]);
      }))), React.createElement('div', null, imageFieldLabel('质量'), React.createElement('div', {
        style: {
          display: 'flex',
          width: '100%',
          alignItems: 'stretch',
          border: '1px solid var(--line)',
          borderRadius: 9,
          overflow: 'hidden',
          background: 'var(--panel)'
        }
      }, [['auto', '自动'], ['medium', '中等'], ['xhigh', '高'], ['max', '最高']].map(function (item, idx) {
        const active = aiQualityTier === item[0];
        return React.createElement('button', {
          key: item[0],
          type: 'button',
          onClick: function () {
            setAiQualityTier(item[0]);
          },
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
            letterSpacing: '-0.01em'
          }
        }, item[1]);
      })))), React.createElement('div', {
        style: {
          height: 1,
          background: 'var(--line)',
          margin: '12px 0 12px'
        }
      }), React.createElement('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 16,
          alignItems: 'start'
        }
      }, React.createElement('div', null, imageFieldLabel(activeAiModel === 'gpt-image-2' || activeAiModel === 'nano-banana-3' || activeAiModel === 'nano-banana-2.1' || isSeedreamMode ? '分辨率' : '清晰度'), React.createElement('div', {
        style: {
          display: 'flex',
          width: '100%',
          alignItems: 'stretch',
          border: '1px solid var(--line)',
          borderRadius: 9,
          overflow: 'hidden',
          background: 'var(--panel)'
        }
      }, allowedAiQualities.map(function (q, idx) {
        const disabled = !allowedAiQualities.includes(q);
        const active = aiQuality === q;
        return React.createElement('button', {
          key: q,
          type: 'button',
          disabled: disabled,
          onClick: function () {
            if (!disabled) setAiQuality(q);
          },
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
            letterSpacing: '-0.01em'
          }
        }, q);
      }))), React.createElement('div', null, imageFieldLabel('并发数 1-4 张'), React.createElement('div', {
        style: {
          display: 'flex',
          width: '100%',
          alignItems: 'center',
          height: 30,
          border: '1px solid var(--line)',
          borderRadius: 9,
          overflow: 'hidden',
          background: 'var(--panel)'
        }
      }, React.createElement('button', {
        type: 'button',
        disabled: batchCountValue <= 1,
        onClick: function () {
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
          flexShrink: 0
        }
      }, '−'), React.createElement('div', {
        style: {
          flex: 1,
          textAlign: 'center',
          fontSize: 12,
          fontWeight: 650,
          color: 'var(--ink)',
          letterSpacing: '-0.01em'
        }
      }, String(batchCountValue)), React.createElement('button', {
        type: 'button',
        disabled: batchCountValue >= 4,
        onClick: function () {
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
          flexShrink: 0
        }
      }, '+'))))), activeMode === 'chat' && React.createElement('div', {
        style: {
          marginTop: 12,
          padding: '12px',
          borderRadius: 12,
          background: 'var(--panel-2)',
          color: 'var(--ink-3)',
          fontSize: 12,
          lineHeight: 1.5
        }
      }, '问答模式暂无额外参数，直接输入问题即可。'), isDistributeParams && React.createElement(React.Fragment, null, protoSectionLabel('铺货方式'), React.createElement('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8
        }
      }, [{
        key: 'full',
        label: '全量',
        desc: '按 Sheet 依次返回'
      }, {
        key: 'patch',
        label: '增量',
        desc: '仅黄/红标记内容'
      }].map(function (item) {
        const active = smartDistributeMode === item.key;
        return React.createElement('button', {
          key: item.key,
          type: 'button',
          onClick: function () {
            setSmartDistributeMode(item.key);
          },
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
            boxShadow: 'none'
          }
        }, React.createElement('span', {
          style: {
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1.1
          }
        }, item.label), React.createElement('span', {
          style: {
            fontSize: 11,
            lineHeight: 1.2,
            color: active ? 'rgba(255,255,255,0.68)' : 'var(--ink-3)',
            fontWeight: 500
          }
        }, item.desc));
      }))), isSpecialParams && React.createElement(React.Fragment, null, protoSectionLabel('模板线路'), React.createElement('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 7
        }
      }, [{
        mode: 'auto',
        label: '自动'
      }, {
        mode: 'special',
        label: '普通'
      }, {
        mode: 'special_full',
        label: '完整'
      }].map(function (item) {
        const active = item.mode === 'auto' ? selectedMode === 'special' && specialRouteMode === 'auto' : item.mode === 'special' ? selectedMode === 'special' && specialRouteMode === 'normal' : selectedMode === 'special_full' && specialRouteMode === 'full';
        return React.createElement('button', {
          key: item.mode,
          type: 'button',
          onClick: function () {
            setSpecialRouteMode(item.mode === 'special_full' ? 'full' : item.mode === 'special' ? 'normal' : 'auto');
            setSelectedMode(item.mode === 'auto' ? 'special' : item.mode);
            setSelectedSkill('');
            setSelectedWorkflow('chat');
            if (onRequestSpecialTemplate) {
              onRequestSpecialTemplate(item.mode === 'special_full' ? 'full' : item.mode === 'special' ? 'normal' : 'auto');
            }
            setPrototypePanel('');
            setTimeout(function () {
              const el = taRef.current;
              if (el) el.focus();
            }, 0);
          },
          style: Object.assign({}, protoChipStyle(active), {
            cursor: 'pointer',
            borderRadius: 10,
            minHeight: 36
          })
        }, item.label);
      }))), !isImageParams && !isSpecialParams && !isDistributeParams && activeMode !== 'chat' && React.createElement(React.Fragment, null, protoSectionLabel(isSpecialParams ? '特殊品输入' : '素材类型'), React.createElement('div', {
        style: {
          display: 'flex',
          gap: 7,
          flexWrap: 'wrap'
        }
      }, IMAGE_TYPES.map(function (t) {
        return React.createElement('button', {
          key: t.key,
          type: 'button',
          onClick: function () {
            setImageType(t.key);
          },
          style: Object.assign({}, protoChipStyle(imageType === t.key), {
            cursor: 'pointer'
          })
        }, t.label);
      })), protoSectionLabel('执行方式'), React.createElement('div', {
        style: {
          display: 'flex',
          gap: 7,
          flexWrap: 'wrap'
        }
      }, React.createElement('div', {
        style: protoChipStyle(true)
      }, '当前模板'), React.createElement('div', {
        style: protoChipStyle(false)
      }, '自动匹配素材')))), isImageParams ? 'fill' : 'fluid');
    }
    if (prototypePanel === 'characters') {
      return protoPanelShell(React.createElement(window.CharacterPickerPanel, {
        cards: characterCards,
        loading: characterLoading,
        selectedIds: selectedCharacterIds,
        onToggle: function (card) {
          if (toggleCharacter(card)) closeCharacterPanel();
        },
        onEdit: function (card) {
          setCharacterEditing(card);
        },
        onCreate: function () {
          setCharacterEditing({});
        }
      }), 'fill');
    }
    if (prototypePanel === 'quick_prompts') {
      const filtered = quickPrompts.filter(function (p) {
        if (!quickPromptsSearch.trim()) return true;
        const kw = quickPromptsSearch.trim().toLowerCase();
        return String(p.content || '').toLowerCase().indexOf(kw) !== -1 || String(p.title || '').toLowerCase().indexOf(kw) !== -1;
      });
      if (quickPromptEditing) {
        return protoPanelShell(React.createElement(React.Fragment, null, React.createElement('div', {
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 8,
            borderBottom: '1px solid var(--line)'
          }
        }, React.createElement('div', {
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }
        }, React.createElement('button', {
          type: 'button',
          onClick: function () {
            setQuickPromptEditing(null);
          },
          style: {
            border: 'none',
            background: 'transparent',
            color: 'var(--ink-2)',
            cursor: 'pointer',
            padding: '2px 4px',
            fontSize: 12
          }
        }, '← 返回'), React.createElement('div', {
          style: {
            fontSize: 13,
            fontWeight: 700,
            color: 'var(--ink)'
          }
        }, quickPromptEditing.id ? '编辑常用语' : '新建常用语'))), React.createElement('div', {
          style: {
            marginTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }
        }, React.createElement('textarea', {
          rows: 5,
          autoFocus: true,
          value: quickPromptEditing.content || '',
          onChange: function (e) {
            const val = e.target.value;
            setQuickPromptEditing(function (prev) {
              return Object.assign({}, prev, {
                content: val
              });
            });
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
            lineHeight: 1.5
          }
        }), React.createElement('div', {
          style: {
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8
          }
        }, React.createElement('button', {
          type: 'button',
          onClick: function () {
            setQuickPromptEditing(null);
          },
          style: {
            height: 28,
            padding: '0 12px',
            borderRadius: 6,
            border: '1px solid var(--line)',
            background: 'transparent',
            color: 'var(--ink-2)',
            fontSize: 12,
            cursor: 'pointer'
          }
        }, '取消'), React.createElement('button', {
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
            opacity: !String(quickPromptEditing.content || '').trim() ? 0.5 : 1
          }
        }, quickPromptSaving ? '保存中...' : '保存')))), 380, {
          align: 'right'
        });
      }
      return protoPanelShell(React.createElement(React.Fragment, null, React.createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingBottom: 8,
          borderBottom: '1px solid var(--line)'
        }
      }, React.createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }
      }, React.createElement(I.bookmark, {
        size: 14,
        style: {
          color: 'var(--ink)'
        }
      }), React.createElement('span', {
        style: {
          fontSize: 13,
          fontWeight: 700,
          color: 'var(--ink)'
        }
      }, '常用语'), React.createElement('span', {
        style: {
          fontSize: 11,
          fontWeight: 600,
          padding: '1px 6px',
          borderRadius: 999,
          background: 'var(--panel-2)',
          color: 'var(--ink-3)'
        }
      }, String(filtered.length))), React.createElement('button', {
        type: 'button',
        onClick: function () {
          setQuickPromptEditing({
            id: null,
            content: ''
          });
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
          gap: 4
        }
      }, React.createElement(I.plus, {
        size: 10
      }), '新建')), React.createElement('div', {
        style: {
          position: 'relative',
          marginTop: 10
        }
      }, React.createElement('input', {
        type: 'text',
        value: quickPromptsSearch,
        onChange: function (e) {
          setQuickPromptsSearch(e.target.value);
        },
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
          boxSizing: 'border-box'
        }
      }), React.createElement('div', {
        style: {
          position: 'absolute',
          left: 8,
          top: 8,
          color: 'var(--ink-3)',
          pointerEvents: 'none',
          display: 'grid',
          placeItems: 'center'
        }
      }, React.createElement(I.search, {
        size: 13
      }))), React.createElement('div', {
        style: {
          marginTop: 10,
          maxHeight: 280,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 7
        }
      }, quickPromptsLoading && quickPrompts.length === 0 ? React.createElement('div', {
        style: {
          padding: '24px 0',
          textAlign: 'center',
          color: 'var(--ink-3)',
          fontSize: 12
        }
      }, '加载中...') : filtered.length === 0 ? React.createElement('div', {
        style: {
          padding: '24px 0',
          textAlign: 'center',
          color: 'var(--ink-3)',
          fontSize: 12
        }
      }, React.createElement('div', null, quickPrompts.length === 0 ? '暂无常用语' : '未找到相关常用语'), quickPrompts.length === 0 ? React.createElement('button', {
        type: 'button',
        onClick: function () {
          if (window.API && window.API.seedDefaultQuickPrompts) {
            setQuickPromptsLoading(true);
            window.API.seedDefaultQuickPrompts().then(function (res) {
              setQuickPrompts(res || []);
            }).finally(function () {
              setQuickPromptsLoading(false);
            });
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
          cursor: 'pointer'
        }
      }, '导入推荐预设') : null) : filtered.map(function (p) {
        return React.createElement('div', {
          key: p.id,
          onClick: function () {
            insertPromptToComposer(p.content);
          },
          title: '点击直接填入输入框',
          style: {
            padding: '9px 11px',
            borderRadius: 8,
            border: '1px solid var(--line)',
            background: 'var(--panel-2)',
            cursor: 'pointer',
            position: 'relative',
            transition: 'background 120ms, border-color 120ms'
          },
          onMouseEnter: function (e) {
            e.currentTarget.style.borderColor = 'var(--ink-3)';
            e.currentTarget.style.background = 'var(--panel)';
            const actions = e.currentTarget.querySelector('.qp-actions');
            if (actions) actions.style.opacity = '1';
          },
          onMouseLeave: function (e) {
            e.currentTarget.style.borderColor = 'var(--line)';
            e.currentTarget.style.background = 'var(--panel-2)';
            const actions = e.currentTarget.querySelector('.qp-actions');
            if (actions) actions.style.opacity = '0';
          }
        }, React.createElement('div', {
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
            boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
          }
        }, React.createElement('button', {
          type: 'button',
          title: '编辑',
          onClick: function (e) {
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
            padding: 0
          }
        }, React.createElement(I.edit, {
          size: 11
        })), React.createElement('button', {
          type: 'button',
          title: '删除',
          onClick: function (e) {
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
            padding: 0
          }
        }, React.createElement(I.trash, {
          size: 11
        }))), React.createElement('div', {
          style: {
            fontSize: 12,
            color: 'var(--ink)',
            lineHeight: 1.5,
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'break-word',
            paddingRight: 16
          }
        }, p.content));
      }))), 380, {
        align: 'right'
      });
    }
    return null;
  };
  return /*#__PURE__*/React.createElement("div", {
    ref: composerRef,
    onDragEnter: handleDragEnter,
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
    style: {
      flexShrink: 0,
      borderTop: 'none',
      background: 'var(--panel)',
      position: 'relative',
      height: composerHeight || 'auto',
      minHeight: composerHeight ? minComposerHeight : undefined,
      display: 'flex',
      flexDirection: 'column'
    }
  }, isDraggingOver && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 8,
      zIndex: 50,
      background: 'oklch(0.96 0.03 275 / 0.78)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
      border: '1.5px dashed var(--accent)',
      borderRadius: 16,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement(I.file, {
    size: 26,
    style: {
      color: 'var(--accent)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--accent-ink)'
    }
  }, "\u677E\u624B\u6DFB\u52A0\u6587\u4EF6"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u652F\u6301\u56FE\u7247\u548C Excel\uFF08.xlsx / .xlsm\uFF09")), /*#__PURE__*/React.createElement("div", {
    onMouseDown: handleDragStart,
    title: "\u4E0A\u4E0B\u62D6\u62FD\u8C03\u6574\u8F93\u5165\u6846\u9AD8\u5EA6",
    style: {
      height: 8,
      flexShrink: 0,
      cursor: 'ns-resize',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'transparent',
      userSelect: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 3,
      borderRadius: 999,
      background: 'var(--line)',
      transition: 'background 150ms'
    },
    onMouseEnter: e => {
      e.currentTarget.style.background = 'var(--ink-3)';
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'var(--line)';
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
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
      transition: 'opacity 160ms ease, max-height 160ms ease, min-height 160ms ease, margin 160ms ease, transform 160ms ease, border-color 160ms ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: isSub2ApiRoute ? 'var(--ok)' : agentEnabled ? 'var(--ink)' : 'var(--accent)',
      flexShrink: 0,
      transition: 'background 160ms ease'
    },
    title: isSub2ApiRoute ? 'Sub2API 渠道' : undefined
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center',
      flexWrap: 'nowrap',
      minWidth: 0,
      flex: 1,
      overflow: 'hidden',
      whiteSpace: 'nowrap'
    }
  }, selectedSettingBits.map(function (bit, idx) {
    const isSkillBit = typeof bit === 'string' && bit.startsWith('$');
    if (isSkillBit) {
      return /*#__PURE__*/React.createElement("span", {
        key: idx,
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--accent)',
          whiteSpace: 'nowrap',
          flexShrink: 0
        }
      }, /*#__PURE__*/React.createElement(I.wand, {
        size: 12
      }), bit.slice(1), /*#__PURE__*/React.createElement("button", {
        type: "button",
        onClick: () => {
          setSelectedSkill('');
          setSkillMenuDismissed(true);
          setText(function (prev) {
            return parseSkillInvocation(prev).prompt;
          });
        },
        title: "\u53D6\u6D88\u6280\u80FD",
        "aria-label": "\u53D6\u6D88\u6280\u80FD",
        style: {
          width: 16,
          height: 16,
          display: 'grid',
          placeItems: 'center',
          borderRadius: 4,
          color: 'var(--ink-3)',
          cursor: 'pointer'
        },
        onMouseEnter: e => {
          e.currentTarget.style.background = 'var(--panel-2)';
          e.currentTarget.style.color = 'var(--ink)';
        },
        onMouseLeave: e => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--ink-3)';
        }
      }, /*#__PURE__*/React.createElement(I.close, {
        size: 10
      })));
    }
    return /*#__PURE__*/React.createElement("span", {
      key: idx,
      style: {
        fontSize: 12,
        fontWeight: idx === 0 ? 600 : 400,
        color: idx === 0 ? 'var(--ink)' : 'var(--ink-3)',
        whiteSpace: 'nowrap',
        flexShrink: 0
      }
    }, bit);
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      margin: '0 12px 12px',
      borderRadius: 18,
      border: '1px solid var(--line)',
      background: 'var(--panel)',
      padding: statusBarVisible ? '18px 10px 10px' : '10px',
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      boxShadow: 'none',
      transition: 'box-shadow 150ms, border-color 150ms, transform 150ms',
      position: 'relative'
    }
  }, renderPrototypePanel(), characterEditing && React.createElement(window.CharacterEditorModal, {
    card: characterEditing,
    limits: characterLimits,
    onClose: function () {
      setCharacterEditing(null);
    },
    // 卡片已被别处改过或删掉：手里的版本作废，关掉弹窗并重新拉列表
    onStale: function () {
      setCharacterEditing(null);
      refreshCharacterCards();
    },
    onSaved: function (card) {
      const isNew = !characterEditing.id;
      setCharacterEditing(null);
      // 先合入列表再选中，标签才能立刻显示
      setCharacterCards(function (prev) {
        return isNew ? [card].concat(prev) : prev.map(function (entry) {
          return entry.id === card.id ? card : entry;
        });
      });
      if (isNew && toggleCharacter(card)) closeCharacterPanel();
      window.dfToast('角色已保存', {
        tone: 'ok'
      });
    },
    onDeleted: function (card) {
      setCharacterEditing(null);
      setCharacterCards(function (prev) {
        return prev.filter(function (entry) {
          return entry.id !== card.id;
        });
      });
      setSelectedCharacterIds(function (prev) {
        return prev.filter(function (id) {
          return id !== card.id;
        });
      });
    }
  }), renderSkillMenu(), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%',
      flex: composerHeight ? 1 : undefined,
      minHeight: composerHeight ? 56 : 92,
      maxHeight: composerHeight ? undefined : 180
    }
  }, hasRefTag && /*#__PURE__*/React.createElement("div", {
    ref: overlayRef,
    style: {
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
      zIndex: 0
    }
  }, renderFormattedOverlayText(displayValue)), /*#__PURE__*/React.createElement("textarea", {
    className: "composer-textarea",
    ref: taRef,
    value: displayValue,
    onChange: handleTextChange,
    onKeyDown: handleKeyDown,
    onScroll: handleScrollSync,
    onPaste: handlePaste,
    onClick: clampSelection,
    onSelect: clampSelection,
    onFocus: clampSelection,
    placeholder: composerPlaceholder,
    rows: 2,
    style: {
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
      zIndex: 1
    }
  })), /*#__PURE__*/React.createElement("style", null, `
          .composer-textarea::placeholder {
            color: oklch(0.62 0.02 80);
            font-style: normal;
            font-size: 13px;
            opacity: 1;
          }
        `), /*#__PURE__*/React.createElement("input", {
    type: "file",
    ref: fileInputRef,
    onChange: handleFileSelect,
    accept: "image/*,.xlsx,.xlsm,.csv",
    multiple: true,
    style: {
      display: 'none'
    }
  }), characterAvailable && selectedCharacters.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, selectedCharacters.map(function (card) {
    return /*#__PURE__*/React.createElement("span", {
      key: card.id,
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        height: 28,
        padding: '0 6px 0 3px',
        borderRadius: 99,
        border: '1px solid var(--line-2)',
        background: 'var(--panel-2)',
        maxWidth: 170
      }
    }, /*#__PURE__*/React.createElement(window.CharacterAvatar, {
      src: card.avatar_url,
      size: 22
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--ink)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, card.name), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: function () {
        toggleCharacter(card);
      },
      "aria-label": '取消选择 ' + card.name,
      style: {
        width: 16,
        height: 16,
        padding: 0,
        borderRadius: 99,
        border: 'none',
        background: 'transparent',
        color: 'var(--ink-3)',
        display: 'grid',
        placeItems: 'center',
        cursor: 'pointer',
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(I.close, {
      size: 9,
      stroke: 2.4
    })));
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u53C2\u8003\u56FE ", refImages.length, " + \u89D2\u8272\u56FE ", characterImageCount, " / ", MAX_REFERENCE_IMAGES)), refImages.length > 0 && /*#__PURE__*/React.createElement("div", {
    onDragOver: handleRefStripDragOver,
    onDragLeave: handleRefStripDragLeave,
    onDrop: handleRefDrop,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, refImages.map((img, idx) => {
    const isOversized = referenceFileSize(img) > MAX_REFERENCE_IMAGE_BYTES;
    const isDraggingThis = Boolean(draggingRefId && draggingRefId === img.id);
    const showBeforeLine = Boolean(draggingRefId && draggingRefId !== img.id && refDropTarget && refDropTarget.index === idx && refDropTarget.position === 'before');
    const showAfterLine = Boolean(draggingRefId && draggingRefId !== img.id && refDropTarget && refDropTarget.index === idx && refDropTarget.position === 'after');
    const canReorder = refImages.length > 1;
    return /*#__PURE__*/React.createElement("div", {
      key: img.id || idx,
      draggable: canReorder,
      onPointerDown: e => {
        if (!(e.target && e.target.closest && e.target.closest('button'))) {
          suppressRefDragRef.current = false;
        }
      },
      onDragStart: e => handleRefDragStart(e, img),
      onDragOver: e => handleRefItemDragOver(e, idx),
      onDrop: handleRefDrop,
      onDragEnd: handleRefDragEnd,
      style: {
        position: 'relative',
        display: 'inline-flex',
        cursor: canReorder ? draggingRefId ? 'grabbing' : 'grab' : 'default',
        opacity: isDraggingThis ? 0.38 : 1,
        transform: isDraggingThis ? 'scale(0.94)' : 'none',
        transition: 'opacity 120ms ease, transform 120ms ease',
        userSelect: 'none'
      },
      title: isOversized ? '超过 5MB，发送前需去掉' : canReorder ? '拖拽可调整参考图顺序' : undefined
    }, showBeforeLine && /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        top: -1,
        bottom: -1,
        left: -4,
        width: 2.5,
        borderRadius: 2,
        background: 'var(--accent, #2563eb)',
        boxShadow: '0 0 0 1px rgba(255,255,255,0.85)',
        pointerEvents: 'none',
        zIndex: 3
      }
    }), showAfterLine && /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        top: -1,
        bottom: -1,
        right: -4,
        width: 2.5,
        borderRadius: 2,
        background: 'var(--accent, #2563eb)',
        boxShadow: '0 0 0 1px rgba(255,255,255,0.85)',
        pointerEvents: 'none',
        zIndex: 3
      }
    }), /*#__PURE__*/React.createElement("img", {
      src: img.previewUrl,
      alt: `参考图${idx + 1}`,
      draggable: false,
      style: {
        width: 44,
        height: 44,
        objectFit: 'cover',
        borderRadius: 6,
        border: isOversized ? '1px solid var(--danger)' : '1px solid var(--line)',
        pointerEvents: 'none'
      }
    }), isOversized && /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        top: 2,
        left: 2,
        padding: '1px 3px',
        borderRadius: 3,
        background: 'var(--danger)',
        color: 'white',
        fontSize: 11,
        fontWeight: 700,
        lineHeight: 1,
        pointerEvents: 'none'
      }
    }, "5MB"), /*#__PURE__*/React.createElement("button", {
      type: "button",
      draggable: false,
      onPointerDown: () => {
        suppressRefDragRef.current = true;
      },
      onMouseDown: e => {
        e.stopPropagation();
        suppressRefDragRef.current = true;
      },
      onPointerUp: () => {
        suppressRefDragRef.current = false;
      },
      onClick: () => {
        suppressRefDragRef.current = false;
        insertRefTag(idx);
      },
      title: `点击在 Prompt 中插入 @图片${idx + 1}`,
      style: {
        position: 'absolute',
        bottom: 2,
        left: 2,
        padding: '1px 3px',
        borderRadius: 4,
        background: 'rgba(20, 22, 40, 0.72)',
        color: 'white',
        fontSize: 11,
        fontWeight: 600,
        lineHeight: 1,
        cursor: 'pointer',
        backdropFilter: 'blur(4px)',
        border: 'none'
      }
    }, "@", idx + 1), /*#__PURE__*/React.createElement("button", {
      type: "button",
      draggable: false,
      onPointerDown: () => {
        suppressRefDragRef.current = true;
      },
      onMouseDown: e => {
        e.stopPropagation();
        suppressRefDragRef.current = true;
      },
      onPointerUp: () => {
        suppressRefDragRef.current = false;
      },
      onClick: () => {
        suppressRefDragRef.current = false;
        removeRefImage(idx);
      },
      style: {
        position: 'absolute',
        top: 0,
        right: 0,
        transform: 'translate(50%, -50%)',
        width: 16,
        height: 16,
        padding: 0,
        borderRadius: 99,
        background: 'var(--ink)',
        color: 'white',
        display: 'grid',
        placeItems: 'center',
        cursor: 'pointer',
        border: 'none'
      }
    }, /*#__PURE__*/React.createElement(I.close, {
      size: 9,
      stroke: 2.4
    })));
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, refImages.length, "/", MAX_REFERENCE_IMAGES)), files.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, files.map(function (item, idx) {
    return /*#__PURE__*/React.createElement("div", {
      key: idx,
      style: {
        minWidth: 0,
        maxWidth: '100%',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        padding: '6px 8px',
        borderRadius: 10,
        border: '1px solid var(--line)',
        background: 'var(--panel-2)',
        color: 'var(--ink)'
      }
    }, /*#__PURE__*/React.createElement(I.file, {
      size: 13
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        maxWidth: 160,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }
    }, item.name), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        whiteSpace: 'nowrap'
      }
    }, item.kind === 'smart-distribute' ? '待铺货' : item.size), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: function () {
        setFiles(function (prev) {
          return prev.filter(function (_, i) {
            return i !== idx;
          });
        });
      },
      style: {
        width: 16,
        height: 16,
        borderRadius: 999,
        background: 'transparent',
        color: 'var(--ink-3)',
        display: 'grid',
        placeItems: 'center',
        fontSize: 12,
        lineHeight: 1,
        cursor: 'pointer'
      }
    }, "\xD7"));
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      position: 'relative',
      marginBottom: 4,
      flexShrink: 0
    }
  }, !agentEnabled && prototypeToolButton('task', '功能/模型选择：' + activeTaskLabel, activeTaskIconSrc ? React.createElement('img', {
    src: activeTaskIconSrc,
    alt: '',
    style: {
      width: 16,
      height: 16,
      borderRadius: 3,
      objectFit: 'contain'
    }
  }) : React.createElement(activeTaskIcon, {
    size: 14
  }), null, {
    width: 34,
    minWidth: 34,
    height: 34,
    background: 'transparent',
    color: 'var(--ink-2)'
  }), !agentEnabled && prototypeToolButton('params', '参数设置', React.createElement(I.settings, {
    size: 14
  }), null, {
    width: 34,
    minWidth: 34,
    height: 34
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-tool-btn",
    "data-active": refImages.length > 0 ? 'true' : 'false',
    onClick: () => fileInputRef.current?.click(),
    style: {
      height: 34,
      width: 34,
      minWidth: 34,
      padding: 0,
      cursor: 'pointer',
      gap: 7,
      flexShrink: 0
    },
    title: refImages.length > 0 ? `已附加 ${refImages.length} 张参考图` : agentEnabled ? '附加参考图给 Agent' : '附加图片或文件'
  }, /*#__PURE__*/React.createElement(I.paperclip, {
    size: 14
  })), characterAvailable && prototypeToolButton('characters', selectedCharacters.length ? '已选 ' + selectedCharacters.length + ' 个角色' : '选择角色', React.createElement(I.user, {
    size: 14
  }), null, Object.assign({
    width: 34,
    minWidth: 34,
    height: 34
  }, selectedCharacters.length ? {
    color: 'var(--ink)'
  } : {})), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), prototypeToolButton('quick_prompts', '常用语', React.createElement(I.bookmark, {
    size: 14
  }), null, {
    width: 34,
    minWidth: 34,
    height: 34
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-send-btn",
    "data-ready": canSend || isLoading && onStop ? 'true' : 'false',
    onClick: isLoading && onStop ? onStop : handleSend,
    title: isLoading && onStop ? '停止' : undefined,
    "aria-label": isLoading && onStop ? '停止' : '发送',
    style: {
      width: 34,
      height: 34,
      background: canSend || isLoading && onStop ? 'var(--ink)' : 'var(--line)',
      color: canSend || isLoading && onStop ? 'white' : 'var(--ink-3)',
      cursor: canSend || isLoading && onStop ? 'pointer' : 'default'
    }
  }, isLoading && onStop ? /*#__PURE__*/React.createElement(I.stop, {
    size: 14
  }) : isLoading ? /*#__PURE__*/React.createElement(PixelGridLoader, null) : /*#__PURE__*/React.createElement(I.arrowUp, {
    size: 14,
    stroke: 2.2
  })))));
};

// ---------- Main ----------

const AGENT_MODE_KEY = 'designflow_agent_mode_enabled';
const AGENT2_SESSION_KEY = 'designflow_agent2_session_id';
const AGENT3_SESSION_KEY = 'designflow_agent3_session_id';

// Agent 版本配置解析器：必须等后端明确确认 enabled 后才可发送；配置失败时不假定 v3 可用，下次发送自动重试。
const createAgentConfigResolver = function (fetchConfig) {
  var state = {
    status: 'idle',
    enabled: false,
    isAdmin: false,
    promise: null
  };
  var resolve = function () {
    if (state.status === 'ready') {
      return Promise.resolve({
        enabled: state.enabled,
        isAdmin: state.isAdmin
      });
    }
    if (state.promise) return state.promise;
    state.status = 'loading';
    state.promise = Promise.resolve().then(function () {
      return fetchConfig();
    }).then(function (cfg) {
      if (!cfg || typeof cfg.enabled !== 'boolean') {
        throw new Error('无法确认 Agent 配置状态');
      }
      state.status = 'ready';
      state.enabled = Boolean(cfg.enabled);
      state.isAdmin = Boolean(cfg.is_admin);
      state.promise = null;
      return {
        enabled: state.enabled,
        isAdmin: state.isAdmin
      };
    }).catch(function (err) {
      state.status = 'failed';
      state.enabled = false;
      state.promise = null;
      throw err;
    });
    return state.promise;
  };
  var reset = function () {
    state = {
      status: 'idle',
      enabled: false,
      isAdmin: false,
      promise: null
    };
  };
  var getState = function () {
    return {
      status: state.status,
      enabled: state.enabled,
      isAdmin: state.isAdmin
    };
  };
  return {
    resolve: resolve,
    reset: reset,
    getState: getState
  };
};

// A lost response does not prove rejection. Read persisted events before allowing
// another submission; never replay an uncertain POST automatically.
const reconcileAgentSubmission = async function (opts) {
  var pending = opts.turnRef.uncertainSubmission;
  if (!pending) return false;
  var data = await opts.fetchSession(pending.sessionId, pending.afterSeq);
  var accepted = false;
  (data && data.events || []).forEach(function (ev) {
    if (pending.requestId && ev.payload && ev.payload.request_id === pending.requestId && Number(ev.seq) > pending.afterSeq && (pending.mode === 'answer' ? ev.type === 'input.answered' && ev.turn_id === pending.waitingTurnId : ev.type === 'turn.started')) {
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
const prepareAgentSendTarget = async function (opts) {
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
      promotedFromLegacy: false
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
      promotedFromLegacy: true
    };
  }
  var activeId = (opts.getActiveSessionId ? opts.getActiveSessionId(true) : opts.currentSessionId) || '';
  if (activeId) {
    return {
      mode: 'message',
      useV3: true,
      sessionId: activeId,
      promotedFromLegacy: false
    };
  }
  var created = await opts.createV3Session();
  if (!created || !created.id) throw new Error('创建新对话失败，请稍后重试');
  if (opts.onNewSessionCreated) opts.onNewSessionCreated(created.id, true);
  return {
    mode: 'message',
    useV3: true,
    sessionId: created.id,
    promotedFromLegacy: false
  };
};
const AGENT2_TOOL_LABELS = {
  generate_image: '生成图片',
  analyze_image: '看图',
  load_skill: '加载技能',
  plan_skill: '执行步骤',
  plan_workflow: '执行步骤',
  read_skill_file: '读取技能资料',
  use_skill_image: '读取技能参考图',
  run_skill_script: '运行技能脚本',
  list_shared_folder: '查看共享文件夹',
  use_shared_images: '共享盘取图',
  read_table: '读取表格',
  check_prices: '价格文案核对',
  special_compose: '特殊品合成',
  remember: '记忆',
  remove_background: '抠图',
  find_product_images: '素材库取图',
  fill_background: '换底色',
  upscale_image: '高清放大',
  vectorize_image: '转矢量图',
  split_layers: '拆分 PSD 图层',
  outpaint_image: '扩图',
  outfit_change: 'AI 换装'
};
// 回复末尾的 [[NEXT: ...]] 由界面渲染成快捷按钮；流式过程中先把它隐藏
const agent2StripNext = function (text) {
  return String(text || '').replace(/\[\[[\s\S]*$/, '').trimEnd();
};
const AGENT2_MODEL_NAMES = {
  'gpt-image-2.6': 'GPT Image 2.6',
  'gpt-image-2.5': 'GPT Image 2.5',
  'gpt-image-2': 'GPT Image 2',
  'nano-banana-pro': 'Nano Banana Pro',
  'nano-banana-3': 'Nano Banana 3',
  'nano-banana-3-ext': 'Nano Banana 3',
  'gemini-nano-banana-3': 'Nano Banana 3',
  'nano-banana-2.1': 'Nano Banana 2.1',
  'seedream-5-5': 'Seedream 5.5',
  'seedream-5.5': 'Seedream 5.5',
  'seedream-5.0-pro': 'Seedream 5.0 Pro',
  'seedream-5.0-flash': 'Seedream 5.0 Flash'
};
const AGENT2_TERMINAL = {
  'turn.finished': true,
  'turn.failed': true,
  'turn.cancelled': true,
  'input.required': true
};
const agent2Sleep = function (ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
};
const agent2AbsUrl = function (u) {
  return u && u.charAt(0) === '/' ? (window.API_BASE || window.location.origin) + u : u || '';
};

// 用户消息里随附的上传：图片显示缩略图，表格显示文件名标签
const agent2UploadDisplay = function (uploads) {
  var list = Array.isArray(uploads) ? uploads : [];
  return {
    refPreviews: list.filter(function (u) {
      return u.kind !== 'table';
    }).map(function (u) {
      return agent2AbsUrl(u.url);
    }),
    attachments: list.filter(function (u) {
      return u.kind === 'table';
    }).map(function (u) {
      return u.name || '表格';
    })
  };
};

// 新版 Agent 的事件 → 现有消息格式。实时推送和历史回放共用这一个归约函数。
const agent2Reduce = function (msgs, ev) {
  var p = ev && ev.payload || {};
  var prevThinking = msgs.find(function (m) {
    return m.a2Thinking;
  });
  var list = msgs.filter(function (m) {
    return !m.a2Thinking;
  });
  var thinking = {
    who: 'ai',
    type: 'thinking',
    meta: 'Agent',
    text: '正在思考…',
    a2Thinking: true,
    startedAt: prevThinking && prevThinking.startedAt || Date.now()
  };
  var updateCard = function (callId, fn) {
    return list.map(function (m) {
      return m.type === 'agent2-tool' && m.callId === callId ? fn(m) : m;
    });
  };
  var lastTextIdx = function () {
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].a2Text) return i;
      if (list[i].who === 'user') return -1;
    }
    return -1;
  };
  switch (ev && ev.type) {
    case 'turn.started':
      return list.concat([{
        who: 'user',
        text: p.text || '',
        refPreviews: agent2UploadDisplay(p.uploads).refPreviews,
        attachments: agent2UploadDisplay(p.uploads).attachments,
        characters: p.characters || []
      }, thinking]);
    case 'message.delta':
      {
        var last = list[list.length - 1];
        if (last && last.a2Text && !last.a2Closed) {
          var raw = (last.a2Raw || '') + (p.text || '');
          return list.slice(0, -1).concat([Object.assign({}, last, {
            a2Raw: raw,
            text: agent2StripNext(raw)
          })]);
        }
        return list.concat([{
          who: 'ai',
          meta: 'Agent',
          a2Text: true,
          a2Raw: p.text || '',
          text: agent2StripNext(p.text)
        }]);
      }
    case 'message.reset':
      {
        // Drafts are buffered by the server. Never retract an already visible reply,
        // including while replaying old events that lack the draft_only marker.
        return list;
      }
    case 'tool.started':
      return list.map(function (m) {
        return m.a2Text ? Object.assign({}, m, {
          a2Closed: true
        }) : m;
      }).concat([{
        who: 'ai',
        meta: 'Agent',
        type: 'agent2-tool',
        callId: p.call_id,
        tool: p.tool,
        args: p.args || {},
        status: 'running',
        progress: {},
        log: '',
        images: [],
        startedAt: Date.now()
      }]);
    case 'tool.progress':
      return updateCard(p.call_id, function (m) {
        if (p.message) return Object.assign({}, m, {
          log: p.message
        });
        var progress = Object.assign({}, m.progress);
        progress[p.index || 0] = p.progress || 0;
        return Object.assign({}, m, {
          progress: progress
        });
      });
    case 'artifact.created':
      return updateCard(p.call_id, function (m) {
        var art = p.artifact || {};
        // 后台补回（服务重启、等待超时后完成）：卡片从失败/中断转为完成
        var recovered = p.recovered ? {
          status: 'done',
          recovered: true
        } : {};
        // PSD、SVG 等文件只给下载，不当图片展示
        if (art.kind === 'file') return Object.assign({}, m, {
          files: (m.files || []).concat([art])
        }, recovered);
        var images = m.images.concat([art]).sort(function (a, b) {
          return (a.position || 0) - (b.position || 0);
        });
        return Object.assign({}, m, {
          images: images
        }, recovered);
      });
    case 'context.compacting':
      return list.concat([Object.assign({}, thinking, {
        text: '对话较长，正在整理较早的内容…'
      })]);
    case 'tool.finished':
      {
        var res = p.result || {};
        var isV3UiChannel = ev && ev.channel === 'ui';
        var hidden = isV3UiChannel ? Boolean(p.hidden || res.hidden) : Boolean(p.hidden || res.hidden || !p.ok && isInternalAgentToolError(p.tool, res));
        var displayRes = !hidden && !p.ok && typeof res.error === 'string' && !isV3UiChannel ? Object.assign({}, res, {
          error: sanitizeAgentToolError(res.error)
        }) : res;
        var done = hidden ? list.filter(function (m) {
          return !(m.type === 'agent2-tool' && m.callId === p.call_id);
        }) : updateCard(p.call_id, function (m) {
          return Object.assign({}, m, {
            status: p.ok ? 'done' : 'failed',
            result: displayRes,
            durationMs: p.duration_ms
          });
        });
        var stillRunning = done.some(function (m) {
          return m.type === 'agent2-tool' && m.status === 'running';
        });
        return stillRunning ? done : done.concat([thinking]);
      }
    case 'input.required':
      {
        var structOpts = Array.isArray(p.structured_options) && p.structured_options.length ? p.structured_options : null;
        var choices = structOpts ? structOpts.map(function (o) {
          return {
            label: o.label,
            value: o.label,
            choicePayload: o
          };
        }) : (p.options || []).map(function (o) {
          return {
            label: o,
            value: o
          };
        });
        return list.concat([{
          who: 'ai',
          meta: 'Agent',
          text: p.question || '',
          a2Ask: ev.turn_id,
          choices: choices
        }]);
      }
    case 'input.answered':
      return list.map(function (m) {
        return m.a2Ask ? Object.assign({}, m, {
          choices: []
        }) : m;
      }).concat([Object.assign({
        who: 'user',
        text: p.answer || ''
      }, agent2UploadDisplay(p.uploads)), thinking]);
    case 'suggestions':
      {
        var actions = (p.options || []).map(function (o) {
          return {
            label: o,
            value: o
          };
        });
        var si = lastTextIdx();
        if (si < 0) return list;
        return list.map(function (m, i) {
          return i === si ? Object.assign({}, m, {
            quickActions: actions
          }) : m;
        });
      }
    case 'turn.finished':
      {
        var fi = lastTextIdx();
        if (fi < 0) return list;
        if (p.text == null || !String(p.text).trim()) {
          return list.map(function (m, i) {
            return i === fi ? Object.assign({}, m, {
              a2Closed: true
            }) : m;
          });
        }
        var closed = list.map(function (m, i) {
          return i === fi ? Object.assign({}, m, {
            a2Closed: true
          }) : m;
        });
        if (agent2StripNext(list[fi].text) === agent2StripNext(p.text)) return closed;
        return closed.concat([{
          who: 'ai',
          meta: 'Agent',
          a2Text: true,
          a2Closed: true,
          a2Raw: p.text,
          text: agent2StripNext(p.text)
        }]);
      }
    case 'turn.failed':
    case 'turn.cancelled':
      {
        var stopped = ev.type === 'turn.cancelled';
        var settled = list.map(function (m) {
          return m.type === 'agent2-tool' && m.status === 'running' ? Object.assign({}, m, {
            status: stopped ? 'stopped' : 'failed',
            log: ''
          }) : m;
        });
        return settled.concat([{
          who: 'ai',
          meta: 'Agent',
          text: stopped ? '已停止。' : '出错了：' + (p.message || '未知错误')
        }]);
      }
    default:
      return msgs;
  }
};
const Chat = ({
  template,
  onComposeComplete,
  user,
  onRequestSpecialTemplate,
  seedPrompt,
  onSeedConsumed,
  canvasReferenceSelection,
  quickEditRequest,
  onPendingImagesChange
}) => {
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
                seed: bi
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
              seed: ci
            });
          }
        }
      } else if (m.type === 'agent2-tool' && m.status === 'running') {
        const args = m.args || {};
        if (m.tool === 'generate_image') {
          const doneByPos = {};
          (m.images || []).forEach(im => {
            doneByPos[im.position || 0] = im;
          });
          const reqImages = Array.isArray(args.images) && args.images.length > 0 ? args.images : [{}];
          reqImages.forEach((item, idx) => {
            if (doneByPos[idx]) return;
            pending.push({
              id: 'agent-' + (m.callId || mi) + '-' + idx,
              label: item && item.label || 'Agent 生图',
              aspectRatio: args.aspect_ratio || '1:1',
              startedAt: m.startedAt || Date.now(),
              seed: idx
            });
          });
        } else if (m.tool === 'outfit_change' || m.tool === 'outpaint_image' || m.tool === 'upscale_image' || m.tool === 'remove_background' || m.tool === 'fill_background') {
          if (Array.isArray(m.images) && m.images.length > 0) return;
          pending.push({
            id: 'agent-' + (m.callId || mi) + '-0',
            label: AGENT2_TOOL_LABELS[m.tool] || 'Agent 出图',
            aspectRatio: args.aspect_ratio || '1:1',
            startedAt: m.startedAt || Date.now(),
            seed: 0
          });
        }
      }
    });
    onPendingImagesChange(pending);
  }, [messages, onPendingImagesChange]);
  React.useEffect(() => () => {
    if (onPendingImagesChange) onPendingImagesChange([]);
  }, [onPendingImagesChange]);
  const [defaultMessages, setDefaultMessages] = React.useState([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [lastSubmittedMessage, setLastSubmittedMessage] = React.useState('');
  const [currentAiChatId, setCurrentAiChatId] = React.useState('');
  const [composerResetKey, setComposerResetKey] = React.useState(0);
  const [greetingResetKey, setGreetingResetKey] = React.useState(0);
  const [agentEnabled, setAgentEnabled] = React.useState(function () {
    try {
      return localStorage.getItem(AGENT_MODE_KEY) === '1';
    } catch (e) {
      return false;
    }
  });
  const [agentV3Available, setAgentV3Available] = React.useState(false);
  const [agentV3ConfigLoaded, setAgentV3ConfigLoaded] = React.useState(false);
  const [agentV3IsAdmin, setAgentV3IsAdmin] = React.useState(false);
  const [agentLegacyReadonly, setAgentLegacyReadonly] = React.useState(false);
  const agentV3Active = Boolean(agentV3ConfigLoaded && agentV3Available);
  const agentV3Ready = agentV3ConfigLoaded;
  const agentConfigResolverRef = React.useRef(null);
  if (!agentConfigResolverRef.current) {
    agentConfigResolverRef.current = createAgentConfigResolver(function () {
      if (!window.API || !window.API.getAgent3Config) {
        return Promise.resolve({
          enabled: false,
          is_admin: false
        });
      }
      return window.API.getAgent3Config();
    });
  }
  const [traceModal, setTraceModal] = React.useState(null);
  const [agentSessionId, setAgentSessionId] = React.useState(function () {
    try {
      return localStorage.getItem(AGENT3_SESSION_KEY) || '';
    } catch (e) {
      return '';
    }
  });
  // turnId：当前轮次；waitingTurnId：Agent 正在等用户回答的轮次
  const agentTurnRef = React.useRef({
    turnId: '',
    waitingTurnId: ''
  });
  // cursor：当前会话的事件游标（见 agent2Cursor.js）；followToken 变化时停止旧的轮询
  const agentStreamRef = React.useRef({
    followToken: 0,
    cursor: window.Agent2Cursor.create('')
  });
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
          window.dfError(m.error, '本次任务未完成，请稍后查看任务记录。', {
            key: 'task:' + key
          });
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
  const getTemplateFields = React.useCallback(t => {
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
  React.useEffect(function () {
    try {
      localStorage.setItem(AGENT_MODE_KEY, agentEnabled ? '1' : '0');
    } catch (e) {}
  }, [agentEnabled]);
  React.useEffect(function () {
    if (!user) return;
    var cancelled = false;
    var resolver = agentConfigResolverRef.current;
    resolver.reset();
    setAgentV3ConfigLoaded(false);
    resolver.resolve().then(function (cfg) {
      if (cancelled) return;
      setAgentV3Available(Boolean(cfg.enabled));
      setAgentV3IsAdmin(Boolean(cfg.isAdmin));
      if (!cfg.enabled) {
        try {
          setAgentSessionId(localStorage.getItem(AGENT2_SESSION_KEY) || '');
        } catch (e) {}
      }
      setAgentV3ConfigLoaded(true);
    }).catch(function () {
      if (cancelled) return;
      // 配置获取失败时不假定 v3 已启用；保持未就绪态，发送时会自动重查配置
      setAgentV3Available(false);
      setAgentV3ConfigLoaded(false);
    });
    return function () {
      cancelled = true;
    };
  }, [user]);
  React.useEffect(function () {
    if (!agentV3Ready || agentLegacyReadonly) return;
    try {
      var key = agentV3Active ? AGENT3_SESSION_KEY : AGENT2_SESSION_KEY;
      if (agentSessionId) localStorage.setItem(key, agentSessionId);else localStorage.removeItem(key);
    } catch (e) {}
  }, [agentSessionId, agentV3Active, agentV3Ready, agentLegacyReadonly]);
  const pushAgentImagesToCanvas = React.useCallback(function (result) {
    var items = result && Array.isArray(result.images) ? result.images : [];
    if (!items.length || !onComposeComplete) return;
    // Agent 是多轮对话，结果放进画布但不自动选中，避免每轮把上一批图带成参考图；用户在画布上手动点选仍会带上
    onComposeComplete(null, null, items.map(function (im) {
      return {
        url: im.url,
        prompt: im.label || '',
        originalPrompt: im.label || '',
        model: 'agent',
        jobId: im.id || '',
        createdAt: Date.now()
      };
    }), null, {
      select: false
    });
  }, [onComposeComplete]);

  // 切换会话身份（新建、删除、加载、首次创建）时换新游标：每个会话的 seq 都从 1 开始
  const resetAgentCursor = React.useCallback(function (sessionId) {
    var st = agentStreamRef.current;
    st.followToken++;
    st.cursor = window.Agent2Cursor.create(sessionId);
  }, []);

  // 实时推送和续接轮询共用：应用一个事件，返回它是否结束了当前轮次
  const applyAgentEvent = React.useCallback(function (ev) {
    var cursor = agentStreamRef.current.cursor;
    if (!window.Agent2Cursor.accept(cursor, ev)) return false;
    if (ev.turn_id && !AGENT2_TERMINAL[ev.type] && ev.type !== 'artifact.created') agentTurnRef.current.turnId = ev.turn_id;
    if (ev.type === 'input.required') agentTurnRef.current.waitingTurnId = ev.turn_id;
    if (ev.type === 'input.answered' || AGENT2_TERMINAL[ev.type] && ev.type !== 'input.required') agentTurnRef.current.waitingTurnId = '';
    setMessages(function (msgs) {
      return agent2Reduce(msgs, ev);
    });
    var p = ev.payload || {};
    // 每生成完一张图片立即按图片 ID 交付到画布（立即可选中操作，同时由 deliverOnce 避免重复落位）
    if (ev.type === 'artifact.created' && p.artifact && p.artifact.kind !== 'file' && p.artifact.url) {
      var artKey = 'img:' + (p.artifact.id || p.artifact.url);
      if (window.Agent2Cursor.deliverOnce(cursor, artKey)) {
        pushAgentImagesToCanvas({
          images: [p.artifact]
        });
      }
    }
    if (ev.type === 'tool.finished' && p.ok && window.Agent2Cursor.deliverOnce(cursor, 'call:' + p.call_id)) {
      var resultImages = p.result && Array.isArray(p.result.images) ? p.result.images : [];
      var undelivered = resultImages.filter(function (im) {
        if (!im || !im.url) return false;
        return window.Agent2Cursor.deliverOnce(cursor, 'img:' + (im.id || im.url));
      });
      if (undelivered.length) {
        pushAgentImagesToCanvas({
          images: undelivered
        });
      }
    }
    return !!AGENT2_TERMINAL[ev.type];
  }, [pushAgentImagesToCanvas]);

  // 按 seq 补拉事件。busy：这一轮仍在运行（刷新或断线后），期间锁定输入并保留停止按钮；
  // 轮次结束后如果还有后台生图未完成（例如服务重启后在恢复），继续低频轮询，补回的图片自动出现。
  const followAgentTurn = React.useCallback(async function (sessionId, busy) {
    var st = agentStreamRef.current;
    var token = ++st.followToken;
    var release = function () {
      if (!busy) return;
      busy = false;
      setMessages(function (msgs) {
        return msgs.filter(function (m) {
          return !m.a2Thinking;
        });
      });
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
          data = pollV3 ? await window.API.getAgent3Session(sessionId, st.cursor.floor) : await window.API.getAgent2Session(sessionId, st.cursor.floor);
        } catch (e) {
          continue;
        }
        if (st.followToken !== token) return;
        var ended = false;
        (data && data.events || []).forEach(function (ev) {
          if (applyAgentEvent(ev)) ended = true;
        });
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
  const stopAgentTurn = React.useCallback(function () {
    var turnId = agentTurnRef.current.turnId;
    if (!turnId) return;
    window.API.cancelAgent3Turn(turnId).catch(function (e) {
      window.dfToast(e && e.message ? e.message : '停止失败', {
        tone: 'danger'
      });
    });
  }, []);
  const loadAgentSession = React.useCallback(async function (sessionId, isLegacy) {
    resetAgentCursor(sessionId);
    const cursor = agentStreamRef.current.cursor;
    const useLegacy = Boolean(isLegacy);
    const data = !useLegacy && agentV3Active ? await window.API.getAgent3Session(sessionId) : await window.API.getAgent2Session(sessionId);
    const events = (data && data.events || []).filter(function (ev) {
      return window.Agent2Cursor.accept(cursor, ev);
    });
    const active = useLegacy ? null : data && data.active_turn;
    const running = !!(active && active.status === 'running');
    // 回放时去掉残留的"思考中"占位；这一轮仍在运行时保留，随后续接事件
    const replayed = events.reduce(agent2Reduce, []);
    const mapped = running ? replayed : replayed.filter(function (m) {
      return !m.a2Thinking;
    });
    // 历史里已有的结果不再重复交付到画布（恢复会话时另由 restoreAgentSession 放回最近一组）
    events.forEach(function (ev) {
      var p = ev.payload || {};
      if (ev.type === 'tool.finished') window.Agent2Cursor.deliverOnce(cursor, 'call:' + p.call_id);
      if (ev.type === 'artifact.created' && p.artifact) window.Agent2Cursor.deliverOnce(cursor, 'img:' + p.artifact.id);
    });
    agentTurnRef.current = {
      turnId: running ? active.id : '',
      waitingTurnId: active && active.status === 'waiting_user' ? active.id : ''
    };
    setAgentLegacyReadonly(useLegacy);
    setAgentSessionId(sessionId);
    setMessages(mapped);
    if (!useLegacy && (running || data && data.pending_jobs)) followAgentTurn(sessionId, running);
    return mapped;
  }, [followAgentTurn, resetAgentCursor, agentV3Active]);
  const ensureAgentSession = React.useCallback(async function () {
    if (agentSessionId && !agentLegacyReadonly) return agentSessionId;
    const created = await window.API.createAgent3Session();
    setAgentLegacyReadonly(false);
    setAgentSessionId(created.id);
    return created.id;
  }, [agentSessionId, agentLegacyReadonly]);
  const openAgent3Traces = React.useCallback(async function () {
    if (!agentV3Active || agentLegacyReadonly || !agentV3IsAdmin || !agentSessionId) return;
    setTraceModal({
      loading: true,
      data: null,
      error: ''
    });
    try {
      const data = await window.API.getAgent3Traces(agentSessionId);
      setTraceModal({
        loading: false,
        data: data,
        error: ''
      });
    } catch (e) {
      setTraceModal({
        loading: false,
        data: null,
        error: e && e.message || '加载轨迹失败'
      });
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
    loadAgentSession(agentSessionId).catch(function () {
      if (cancelled) return;
      setAgentSessionId('');
      setMessages([]);
    });
    return function () {
      cancelled = true;
    };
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
        const results = await Promise.allSettled([window.API.listAgent3Sessions(), window.API.listAgent2Sessions()]);
        const v3List = results[0].status === 'fulfilled' && Array.isArray(results[0].value) ? results[0].value : [];
        const v2List = results[1].status === 'fulfilled' && Array.isArray(results[1].value) ? results[1].value : [];
        if (results[0].status === 'rejected' && results[1].status === 'rejected') {
          throw results[0].reason;
        }
        const seen = {};
        const merged = [];
        v3List.forEach(function (item) {
          if (!item || !item.id || seen[item.id]) return;
          seen[item.id] = true;
          merged.push(Object.assign({}, item, {
            legacy: false
          }));
        });
        v2List.forEach(function (item) {
          if (!item || !item.id || seen[item.id]) return;
          seen[item.id] = true;
          merged.push(Object.assign({}, item, {
            legacy: true
          }));
        });
        merged.sort(function (a, b) {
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
    setHistoryOpen(function (prev) {
      const next = !prev;
      if (!prev) {
        if (agentEnabled) loadAgentSessionHistory();else loadAiChatHistory();
      }
      return next;
    });
  }, [agentEnabled, loadAgentSessionHistory, loadAiChatHistory]);
  const restoreAiChatSession = React.useCallback(async sessionId => {
    try {
      const data = await window.API.getAiChat(sessionId);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setCurrentAiChatId(sessionId);
      setHistoryOpen(false);
      const lastUser = (data.messages || []).filter(function (m) {
        return m && m.who === 'user' && m.text;
      }).slice(-1)[0];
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
      const lastCard = mapped.slice().reverse().find(function (m) {
        return m.type === 'agent2-tool' && (m.images || []).length > 0;
      });
      if (lastCard) pushAgentImagesToCanvas({
        images: lastCard.images
      });
    } catch (e) {
      console.error('restore agent session failed:', e);
      window.dfToast(e && e.message ? e.message : '恢复 Agent 对话失败', {
        tone: 'danger'
      });
    }
  }, [loadAgentSession, pushAgentImagesToCanvas]);
  const deleteAiChatHistory = React.useCallback(async sessionId => {
    if (!sessionId) return;
    try {
      await window.API.deleteAiChat(sessionId);
      setHistorySessions(function (prev) {
        return prev.filter(function (session) {
          return session.id !== sessionId;
        });
      });
      if (currentAiChatId === sessionId) {
        setMessages([]);
        setCurrentAiChatId('');
        setComposerResetKey(function (prev) {
          return prev + 1;
        });
      }
    } catch (e) {
      console.error('delete ai chat history failed:', e);
      window.dfToast(e && e.message ? e.message : '删除失败，请稍后重试', {
        tone: 'danger'
      });
    }
  }, [currentAiChatId]);
  const deleteAgentSession = React.useCallback(async (sessionId, isLegacy) => {
    if (!sessionId) return;
    try {
      if (!isLegacy && agentV3Active) await window.API.deleteAgent3Session(sessionId);else await window.API.deleteAgent2Session(sessionId);
      setHistorySessions(function (prev) {
        return prev.filter(function (session) {
          return session.id !== sessionId;
        });
      });
      if (agentSessionId === sessionId) {
        setAgentLegacyReadonly(false);
        setAgentSessionId('');
        agentTurnRef.current = {
          turnId: '',
          waitingTurnId: ''
        };
        resetAgentCursor('');
        setMessages([]);
        setComposerResetKey(function (prev) {
          return prev + 1;
        });
      }
    } catch (e) {
      console.error('delete agent session failed:', e);
      window.dfToast(e && e.message ? e.message : '删除失败，请稍后重试', {
        tone: 'danger'
      });
    }
  }, [agentSessionId, agentV3Active, resetAgentCursor]);
  const startNewAiChat = React.useCallback(() => {
    if (isLoading) return;
    if (agentEnabled) {
      // 新会话在发送第一条消息时才创建，避免产生空会话
      setAgentLegacyReadonly(false);
      setAgentSessionId('');
      agentTurnRef.current = {
        turnId: '',
        waitingTurnId: ''
      };
      resetAgentCursor('');
      setMessages([]);
      setHistoryOpen(false);
      setComposerResetKey(function (prev) {
        return prev + 1;
      });
      setGreetingResetKey(function (prev) {
        return prev + 1;
      });
      return;
    }
    setMessages([]);
    setDefaultMessages([]);
    setCurrentAiChatId('');
    setHistoryOpen(false);
    setComposerResetKey(function (prev) {
      return prev + 1;
    });
    setGreetingResetKey(function (prev) {
      return prev + 1;
    });
  }, [agentEnabled, isLoading]);
  React.useEffect(() => {
    if (!historyOpen) return;
    const handlePointerDown = function (event) {
      if (!historyWrapRef.current) return;
      if (!historyWrapRef.current.contains(event.target)) {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return function () {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [historyOpen]);
  React.useEffect(function () {
    if (!modeMenuOpen) return;
    const onDown = function (event) {
      if (modeMenuRef.current && !modeMenuRef.current.contains(event.target)) setModeMenuOpen(false);
    };
    const onKey = function (event) {
      if (event.key === 'Escape') setModeMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return function () {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [modeMenuOpen]);
  const materializeReferenceImages = React.useCallback(async function (refImages) {
    var refs = Array.isArray(refImages) ? refImages : [];
    return Promise.all(refs.map(async function (item, idx) {
      if (item && item.file) return item;
      var src = normalizeReferenceUrl(item && item.sourceUrl ? item.sourceUrl : item && item.previewUrl ? item.previewUrl : item && item.src ? item.src : item && item.url ? item.url : '');
      if (!src) throw new Error('参考图缺少可读取地址');
      var response = await fetch(src, {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('参考图读取失败: HTTP ' + response.status);
      var blob = await response.blob();
      var ext = blob.type && blob.type.indexOf('/') > -1 ? blob.type.split('/')[1] : 'png';
      var name = String(item && item.name ? item.name : 'reference-' + (idx + 1) + '.' + ext);
      if (!/\.[a-z0-9]+$/i.test(name)) name = name + '.' + ext;
      return Object.assign({}, item || {}, {
        file: new File([blob], name, {
          type: blob.type || 'image/png'
        }),
        name: name,
        pending: false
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
          provider: m.provider
        };
      }
    }
    return null;
  }, [messages]);
  const normalizeAiImageModel = React.useCallback(function (model) {
    const value = String(model || '').trim().toLowerCase();
    if (!value) return '';
    if (/^seedream-5[.-](?:5|0-(?:pro|flash))$/.test(value)) return 'seedream-5-5';
    if (value === 'nano-banana-3' || value === 'nano-banana-3-ext' || value === 'gemini-nano-banana-3' || value === 'gemini-nano-banana-3-preview' || value === 'google/nano-banana-3' || value === 'google/gemini-nano-banana-3' || value === 'nano-banana-2.1' || value === 'gemini-nano-banana-2.1' || value === 'gemini-nano-banana-2.1-ext') return 'nano-banana-3';
    if (value.includes('nano') || value.includes('banana') || value.includes('gemini')) return 'nano-banana-pro';
    if (/^gpt[\s_-]*image[\s_-]*2$/.test(value)) return 'gpt-image-2';
    if (value.includes('gpt') || value.includes('image')) return 'gpt-image-2.6';
    return value;
  }, []);
  const hasDoneAiImageInCurrentThread = React.useCallback(function () {
    return messages.some(function (m) {
      return m && m.type === 'ai-image-generating' && m.status === 'done' && (m.imageUrl || m.previewUrl);
    });
  }, [messages]);
  const isLikelyAiImageFollowup = React.useCallback(function (value) {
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
  const fileToThumbDataUrl = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxSize = 200;
      let w = img.width,
        h = img.height;
      if (w > h && w > maxSize) {
        h = Math.round(h * maxSize / w);
        w = maxSize;
      } else if (h > maxSize) {
        w = Math.round(w * maxSize / h);
        h = maxSize;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });

  // —— 发布/取消发布灵感 ——
  const handlePublishInspiration = React.useCallback(async msg => {
    if (!msg) return;
    setPublishDialog({
      msg: msg,
      category: 'share_card',
      tags: '',
      submitting: false
    });
  }, []);
  const confirmPublishInspiration = React.useCallback(async () => {
    const dialog = publishDialog;
    const msg = dialog && dialog.msg;
    if (!msg) return;
    // 优先用 jobId（生图时记录在消息上）；历史消息恢复后没有 jobId，回退到用 image_url
    const payload = msg.jobId ? {
      job_id: msg.jobId
    } : msg.imageUrl ? {
      image_url: msg.imageUrl
    } : null;
    if (!payload) {
      window.dfToast('这张图片暂时无法发布，请等待生成完成后再试。', {
        tone: 'warn'
      });
      return;
    }
    payload.category = dialog.category || 'share_card';
    payload.tags = String(dialog.tags || '').split(/[,，、\s]+/).map(function (t) {
      return t.trim().replace(/^#/, '');
    }).filter(Boolean);
    setPublishDialog(function (prev) {
      return prev ? Object.assign({}, prev, {
        submitting: true
      }) : prev;
    });
    // 乐观更新（批量卡按 batchImageIndex 落到对应那张图）
    setMessages(function (msgs) {
      return patchMessageOrImage(msgs, msg, {
        inspirationPublishing: true
      });
    });
    try {
      const res = await window.API.publishInspiration(payload);
      const post = res && res.post;
      setMessages(function (msgs) {
        return patchMessageOrImage(msgs, msg, {
          inspirationPostId: post ? post.id : null,
          inspirationPublishing: false
        });
      });
      setPublishDialog(null);
    } catch (e) {
      setMessages(function (msgs) {
        return patchMessageOrImage(msgs, msg, {
          inspirationPublishing: false
        });
      });
      setPublishDialog(function (prev) {
        return prev ? Object.assign({}, prev, {
          submitting: false
        }) : prev;
      });
      window.dfToast('发布失败：' + (e.message || '未知错误'), {
        tone: 'danger'
      });
    }
  }, [publishDialog]);
  const handleUnpublishInspiration = React.useCallback(async msg => {
    if (!msg || !msg.inspirationPostId) return;
    if (!(await window.dfConfirm({
      title: '下架这条灵感？',
      message: '下架后其他人将看不到这张图。',
      confirmText: '下架',
      danger: true
    }))) return;
    const postId = msg.inspirationPostId;
    setMessages(function (msgs) {
      return patchMessageOrImage(msgs, msg, {
        inspirationPublishing: true
      });
    });
    try {
      await window.API.unpublishInspiration(postId);
      setMessages(function (msgs) {
        return patchMessageOrImage(msgs, msg, {
          inspirationPostId: null,
          inspirationPublishing: false
        });
      });
    } catch (e) {
      setMessages(function (msgs) {
        return patchMessageOrImage(msgs, msg, {
          inspirationPublishing: false
        });
      });
      window.dfToast('下架失败：' + (e.message || '未知错误'), {
        tone: 'danger'
      });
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
      } catch (e) {
        refPreviews = [];
      }
    } catch (e) {
      const failedAt = Date.now();
      var prepClientId = newClientRequestId();
      var prepErr = formatAiImageError('准备参考图/素材时出错：' + (e && e.message || '未知原因'), null);
      reportAiImageClientEvent({
        type: 'prepare_failed',
        phase: 'prepare',
        clientRequestId: prepClientId,
        model: model,
        provider: provider,
        error: e && e.message || String(e || ''),
        reachedServer: false
      });
      setMessages(msgs => [...msgs, {
        who: 'ai',
        type: 'ai-image-generating',
        model,
        provider,
        prompt,
        size: lastSize,
        resolution: lastResolution,
        variant: variant,
        quality: quality,
        status: 'failed',
        failPhase: 'prepare',
        clientRequestId: prepClientId,
        error: prepErr,
        finalElapsed: 0,
        startedAt: failedAt,
        activeSkill: activeSkill,
        meta: 'AI',
        hasReference: refImages.length > 0,
        refCount: refImages.length,
        refPreviews: [],
        retryArgs: [model, prompt, displayText, refImages, aiOptions]
      }]);
      setIsLoading(false);
      return;
    }

    // 批量也只建一张卡：n 张图渲染在这张卡的 images 网格里
    const slots = [];
    const baseAt = Date.now();
    slots.push(baseAt);
    setMessages(msgs => [...msgs, {
      who: 'ai',
      type: 'ai-image-generating',
      model,
      provider,
      prompt,
      size: lastSize,
      resolution: lastResolution,
      variant: variant,
      quality: quality,
      status: activeSkill ? 'skill-planning' : 'running',
      startedAt: baseAt,
      progress: 0,
      activeSkill: activeSkill,
      meta: batchCount > 1 ? 'AI · ×' + batchCount : 'AI',
      hasReference: refImages.length > 0,
      refCount: refImages.length,
      refPreviews: [],
      batchCount: batchCount,
      images: batchCount > 1 ? [] : undefined,
      retryArgs: [model, prompt, displayText, refImages, aiOptions]
    }]);

    // 按原任务重试时，后端会复用原任务的最终提示词，不再重新跑 Skill 规划
    if (activeSkill && !plannedPrompt && !aiOptions.retryFromJobId && window.API && window.API.streamSkillPlan) {
      const primarySlotAt = slots[0];
      var streamedTrace = '';
      var plannerRefImages = (Array.isArray(finalRefImages) ? finalRefImages : []).slice(0, 3).map(function (r) {
        return r && r.file;
      }).filter(Boolean);
      try {
        await window.API.streamSkillPlan(activeSkill, finalPrompt, plannerRefImages, {
          characterIds: aiOptions.characterIds,
          onEvent: function (eventName) {
            if (eventName !== 'reset') return;
            streamedTrace = '';
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === primarySlotAt ? Object.assign({}, m, {
              promptTrace: ''
            }) : m));
          },
          onDelta: function (payload) {
            var delta = String(payload && payload.text || '');
            if (!delta) return;
            streamedTrace += delta;
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === primarySlotAt ? Object.assign({}, m, {
              status: 'skill-planning',
              promptTrace: streamedTrace,
              progress: Math.max(m.progress || 0, 8)
            }) : m));
          },
          onDone: function (payload) {
            plannedPrompt = String(payload && payload.final_prompt || '').trim();
            plannedPromptTrace = String(payload && payload.prompt_trace || streamedTrace || '').trim();
            if (plannedPrompt) finalPrompt = plannedPrompt;
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === primarySlotAt ? Object.assign({}, m, {
              status: 'skill-parsed',
              resolvedPrompt: plannedPrompt || m.resolvedPrompt,
              promptTrace: plannedPromptTrace || m.promptTrace,
              progress: Math.max(m.progress || 0, 15)
            }) : m));
          },
          onError: function (payload) {
            plannedPrompt = String(payload && payload.fallback_prompt || '').trim();
            plannedPromptTrace = String(payload && payload.prompt_trace || streamedTrace || '').trim();
            if (plannedPrompt) finalPrompt = plannedPrompt;
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === primarySlotAt ? Object.assign({}, m, {
              status: 'skill-parsed',
              resolvedPrompt: plannedPrompt || m.resolvedPrompt,
              promptTrace: plannedPromptTrace || m.promptTrace,
              progress: Math.max(m.progress || 0, 15)
            }) : m));
          }
        });
      } catch (e) {
        console.warn('Skill planner stream failed, falling back to backend planner:', e);
      }
    }
    const apiBase = window.API_BASE || window.location.origin;
    const tryFlushCollected = function () {};
    const submitOne = function (slotAt, index) {
      return new Promise(function (resolve) {
        const clientRequestId = newClientRequestId();
        // 提交前就把 client 号写到卡片上，即使请求没到后端也能对照控制台
        setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
          clientRequestId: clientRequestId,
          status: m.status === 'skill-planning' ? m.status : 'queued',
          progress: Math.max(m.progress || 0, 5)
        }) : m));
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
          refCount: finalRefImages.length
        });

        // 已有任务编号的失败重试走 /ai-image/retry，复用原任务的完整提示词和参考图集合
        (aiOptions.retryFromJobId ? window.API.retryAiImage(aiOptions.retryFromJobId, currentAiChatId) : postAiImageForm(apiBase, fd, {
          clientRequestId: clientRequestId,
          maxAttempts: 2,
          timeoutMs: 120000
        })).then(function (data) {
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
              error: 'response missing job_id'
            });
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
              status: 'failed',
              failPhase: 'submit',
              error: formatAiImageError(noJobErr, null),
              finalElapsed: finalElapsed,
              clientRequestId: clientRequestId
            }) : m));
            tryFlushCollected();
            resolve();
            return;
          }
          pushAiImageClientEvent({
            type: 'submit_accepted',
            phase: 'submit',
            clientRequestId: clientRequestId,
            jobId: jobId,
            reachedServer: true
          });
          setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
            jobId: jobId,
            clientRequestId: clientRequestId,
            status: activeSkill ? 'skill-parsed' : 'processing',
            resolvedPrompt: data.resolved_prompt || m.resolvedPrompt,
            promptTrace: data.prompt_trace || m.promptTrace,
            progress: Math.max(m.progress || 0, 12)
          }) : m));
          var pollFails = 0;
          const failSlot = function (errorText, extra) {
            clearInterval(pollInterval);
            const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
            var phase = extra && extra.phase || 'poll_or_job';
            var errText = formatAiImageError(errorText, jobId, Object.assign({
              clientRequestId: clientRequestId
            }, extra || {}));
            reportAiImageClientEvent({
              type: 'job_failed',
              phase: phase,
              clientRequestId: clientRequestId,
              jobId: jobId,
              taskId: extra && extra.taskId,
              httpStatus: extra && extra.httpStatus,
              error: String(errorText || '').slice(0, 400),
              reachedServer: true
            });
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
              status: 'failed',
              failPhase: phase,
              error: errText,
              finalElapsed: finalElapsed,
              jobId: jobId,
              clientRequestId: clientRequestId,
              taskId: extra && extra.taskId || m.taskId,
              refPreviews: refPreviews.length ? refPreviews : m.refPreviews
            }) : m));
            loadAiChatHistory();
            tryFlushCollected();
            resolve();
          };
          const pollInterval = setInterval(function () {
            fetch(apiBase + '/ai-image/' + jobId, {
              credentials: 'include',
              headers: {
                'X-Client-Request-Id': clientRequestId
              }
            }).then(function (r) {
              if (!r.ok) {
                pollFails += 1;
                return r.json().catch(function () {
                  return {};
                }).then(function (errBody) {
                  var detail = errBody && (errBody.detail || errBody.message || errBody.error) || '';
                  if (typeof detail === 'object' && detail) detail = detail.message || JSON.stringify(detail);
                  if (isTerminalAiImagePollStatus(r.status)) {
                    failSlot(detail || '查询任务状态失败 HTTP ' + r.status, {
                      httpStatus: r.status
                    });
                  }
                  return null;
                });
              }
              pollFails = 0;
              return r.json();
            }).then(function (statusData) {
              if (!statusData) return;
              setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
                status: statusData.status === 'failed' || statusData.status === 'done' ? statusData.status : statusData.status || m.status,
                progress: statusData.progress || m.progress,
                originalPrompt: statusData.original_prompt || m.originalPrompt,
                resolvedPrompt: statusData.resolved_prompt || m.resolvedPrompt,
                promptTrace: statusData.prompt_trace || m.promptTrace,
                provider: statusData.provider || m.provider,
                providerSwitched: statusData.providerSwitched || m.providerSwitched,
                taskId: statusData.task_id || m.taskId,
                jobId: jobId,
                clientRequestId: clientRequestId
              }) : m));
              if (statusData.status === 'done' && statusData.image_url) {
                clearInterval(pollInterval);
                const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
                setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
                  status: 'done',
                  imageUrl: statusData.image_url,
                  previewUrl: statusData.preview_url || statusData.image_url,
                  finalElapsed: finalElapsed,
                  progress: 100,
                  refPreviews: refPreviews.length ? refPreviews : m.refPreviews,
                  originalPrompt: statusData.original_prompt || m.originalPrompt,
                  resolvedPrompt: statusData.resolved_prompt || m.resolvedPrompt,
                  promptTrace: statusData.prompt_trace || m.promptTrace,
                  variant: statusData.variant || m.variant || 'flare',
                  jobId: jobId,
                  taskId: statusData.task_id || m.taskId,
                  clientRequestId: clientRequestId
                }) : m));
                loadAiChatHistory();
                if (onComposeComplete) {
                  onComposeComplete(null, null, [{
                    url: statusData.image_url,
                    index: index,
                    prompt: finalPrompt,
                    originalPrompt: statusData && statusData.original_prompt || originalPrompt || finalPrompt,
                    resolvedPrompt: statusData && statusData.resolved_prompt || plannedPrompt || finalPrompt,
                    promptTrace: statusData && statusData.prompt_trace || plannedPromptTrace || '',
                    model: model,
                    provider: statusData && statusData.provider || provider,
                    jobId: jobId,
                    clientRequestId: clientRequestId,
                    size: aiOptions.size || '1024x1024',
                    resolution: aiOptions.resolution || '1K',
                    variant: statusData && statusData.variant || aiOptions.variant || 'flare',
                    quality: quality || 'auto',
                    skill: activeSkill || '',
                    hasReference: refImages.length > 0,
                    refCount: refImages.length,
                    createdAt: Date.now()
                  }], null, {
                    select: batchCount === 1
                  });
                }
                tryFlushCollected();
                resolve();
              } else if (statusData.status === 'done' && !statusData.image_url) {
                // done 但无图：当失败处理，避免卡片卡在完成态空白
                failSlot('任务标记完成但未返回图片地址', {
                  taskId: statusData.task_id,
                  phase: 'download'
                });
              } else if (statusData.status === 'failed') {
                failSlot(statusData.error, {
                  taskId: statusData.task_id,
                  phase: 'generate'
                });
              }
            }).catch(function (pollErr) {
              pollFails += 1;
              console.warn('[ai-image] poll error job=' + jobId + ' client=' + clientRequestId, pollErr);
            });
          }, 2000);
        }).catch(function (err) {
          const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
          var failPhase = err && err.phase || (err && err.unreached ? 'network' : 'submit');
          var submitErr = formatAiImageError(err && err.message || '提交失败', null, {
            clientRequestId: clientRequestId,
            httpStatus: err && err.httpStatus
          });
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
            error: String(err && err.message || '').slice(0, 500),
            refCount: finalRefImages.length
          });
          setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
            status: 'failed',
            failPhase: failPhase,
            error: submitErr,
            finalElapsed: finalElapsed,
            clientRequestId: clientRequestId
          }) : m));
          tryFlushCollected();
          resolve();
        });
      });
    };

    // 批量提交：一次 POST batch_count=n（一条用户消息、一次改写、一个会话），
    // 返回 n 个 job_id 后并行轮询，全部更新到同一张卡的 images 网格
    const submitBatch = function (slotAt) {
      return new Promise(function (resolve) {
        const clientRequestId = newClientRequestId();
        setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
          clientRequestId: clientRequestId,
          status: m.status === 'skill-planning' ? m.status : 'queued',
          progress: Math.max(m.progress || 0, 5)
        }) : m));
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
          batchCount: batchCount
        });
        postAiImageForm(apiBase, fd, {
          clientRequestId: clientRequestId,
          maxAttempts: 2,
          timeoutMs: 120000
        }).then(function (data) {
          if (data.chat_session_id) setCurrentAiChatId(data.chat_session_id);
          var jobIds = Array.isArray(data.job_ids) && data.job_ids.length ? data.job_ids : data.job_id ? [data.job_id] : [];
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
              error: 'response missing job_ids'
            });
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
              status: 'failed',
              failPhase: 'submit',
              error: formatAiImageError(noJobErr, null),
              finalElapsed: finalElapsed,
              clientRequestId: clientRequestId
            }) : m));
            resolve();
            return;
          }
          pushAiImageClientEvent({
            type: 'submit_accepted',
            phase: 'submit',
            clientRequestId: clientRequestId,
            jobId: jobIds.join(','),
            reachedServer: true
          });
          setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
            jobId: jobIds[0],
            batchId: data.batch_id || '',
            clientRequestId: clientRequestId,
            status: activeSkill ? 'skill-parsed' : 'processing',
            resolvedPrompt: data.resolved_prompt || m.resolvedPrompt,
            promptTrace: data.prompt_trace || m.promptTrace,
            progress: Math.max(m.progress || 0, 12),
            refPreviews: refPreviews.length ? refPreviews : m.refPreviews,
            images: jobIds.map(function (jid) {
              return {
                jobId: jid,
                status: 'processing',
                progress: 0
              };
            })
          }) : m));
          var terminal = {}; // jobId -> {status, url, previewUrl, error}
          var pollFails = {}; // jobId -> 连续查询失败次数
          var finished = false;
          const patchImage = function (jid, patch) {
            if (finished) return;
            setMessages(msgs => msgs.map(m => {
              if (!(m.type === 'ai-image-generating' && m.startedAt === slotAt)) return m;
              var images = (m.images || []).map(function (im) {
                return im.jobId === jid ? Object.assign({}, im, patch) : im;
              });
              var total = 0;
              images.forEach(function (im) {
                total += im.status === 'done' || im.status === 'failed' ? 100 : im.progress || 0;
              });
              var agg = images.length ? Math.floor(total / images.length) : m.progress || 0;
              return Object.assign({}, m, {
                images: images,
                progress: Math.max(m.progress || 0, Math.min(agg, 99)),
                status: m.status === 'skill-parsed' ? m.status : 'processing',
                provider: patch.provider || m.provider,
                variant: patch.variant || m.variant || 'flare',
                quality: patch.quality || m.quality || 'auto',
                providerSwitched: patch.providerSwitched || m.providerSwitched
              });
            }));
          };
          const buildBatchCanvasItem = function (jid, i, t) {
            return {
              url: t.url,
              index: i,
              prompt: finalPrompt,
              originalPrompt: t && t.original_prompt || originalPrompt || finalPrompt,
              resolvedPrompt: plannedPrompt || finalPrompt,
              promptTrace: plannedPromptTrace || '',
              model: model,
              provider: t.provider || provider,
              jobId: jid,
              clientRequestId: clientRequestId,
              size: aiOptions.size || '1024x1024',
              resolution: aiOptions.resolution || '1K',
              variant: t && t.variant || aiOptions.variant || 'flare',
              quality: quality || 'auto',
              skill: activeSkill || '',
              hasReference: refImages.length > 0,
              refCount: refImages.length,
              createdAt: Date.now()
            };
          };
          const finishIfAllTerminal = function () {
            if (finished) return;
            if (jobIds.some(function (jid) {
              return !terminal[jid];
            })) return;
            finished = true;
            clearInterval(pollInterval);
            const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
            var okOrdered = [];
            jobIds.forEach(function (jid, i) {
              var t = terminal[jid];
              if (t.status === 'done' && t.url) {
                okOrdered.push(buildBatchCanvasItem(jid, i, t));
              }
            });
            var failCount = jobIds.length - okOrdered.length;
            var firstErr = null;
            jobIds.some(function (jid) {
              var t = terminal[jid];
              if (t.status === 'failed' && t.error) {
                firstErr = t.error;
                return true;
              }
              return false;
            });
            var cardStatus = okOrdered.length ? 'done' : 'failed';
            setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
              status: cardStatus,
              progress: 100,
              finalElapsed: finalElapsed,
              error: cardStatus === 'failed' ? formatAiImageError(firstErr || '生图失败', jobIds[0]) : null,
              imageUrl: okOrdered.length ? okOrdered[0].url : m.imageUrl
            }) : m));
            if (failCount > 0) {
              if (okOrdered.length) window.dfError({
                kind: 'batch-generation',
                successCount: okOrdered.length,
                failureCount: failCount,
                cause: firstErr
              });
              var summary = okOrdered.length ? '本次 ' + jobIds.length + ' 张中有 ' + failCount + ' 张失败：' + formatAiImageError(firstErr || '未知原因', null) : formatAiImageError(firstErr || '生图失败', jobIds[0]);
              reportAiImageClientEvent({
                type: 'job_failed',
                phase: 'generate',
                clientRequestId: clientRequestId,
                jobId: jobIds.join(','),
                error: String(firstErr || '').slice(0, 400),
                reachedServer: true
              });
            }
            loadAiChatHistory();
            resolve();
          };
          const markTerminal = function (jid, t) {
            if (terminal[jid]) return;
            terminal[jid] = t;
            patchImage(jid, t.status === 'done' ? {
              status: 'done',
              url: t.url,
              previewUrl: t.previewUrl,
              progress: 100,
              provider: t.provider,
              variant: t.variant,
              quality: t.quality,
              providerSwitched: t.providerSwitched
            } : {
              status: 'failed',
              error: t.error,
              progress: 100,
              provider: t.provider,
              variant: t.variant,
              quality: t.quality,
              providerSwitched: t.providerSwitched
            });
            // 出图完成一张即刻落位到画布，用户在其余并发槽位仍在生成时即可直接点选/拖拽
            if (t.status === 'done' && t.url && onComposeComplete) {
              onComposeComplete(null, null, [buildBatchCanvasItem(jid, jobIds.indexOf(jid), t)], null, {
                select: jobIds.length === 1
              });
            }
            finishIfAllTerminal();
          };
          const pollInterval = setInterval(function () {
            jobIds.forEach(function (jid) {
              if (terminal[jid]) return;
              fetch(apiBase + '/ai-image/' + jid, {
                credentials: 'include',
                headers: {
                  'X-Client-Request-Id': clientRequestId
                }
              }).then(function (r) {
                if (!r.ok) {
                  pollFails[jid] = (pollFails[jid] || 0) + 1;
                  return r.json().catch(function () {
                    return {};
                  }).then(function (errBody) {
                    var detail = errBody && (errBody.detail || errBody.message || errBody.error) || '';
                    if (typeof detail === 'object' && detail) detail = detail.message || JSON.stringify(detail);
                    if (isTerminalAiImagePollStatus(r.status)) {
                      markTerminal(jid, {
                        status: 'failed',
                        error: formatAiImageError(detail || '查询任务状态失败 HTTP ' + r.status, jid)
                      });
                    }
                    return null;
                  });
                }
                pollFails[jid] = 0;
                return r.json();
              }).then(function (sd) {
                if (!sd) return;
                if (sd.status === 'done' && sd.image_url) {
                  markTerminal(jid, {
                    status: 'done',
                    url: sd.image_url,
                    previewUrl: sd.preview_url || sd.image_url,
                    provider: sd.provider,
                    variant: sd.variant,
                    quality: sd.quality,
                    providerSwitched: sd.providerSwitched
                  });
                } else if (sd.status === 'done' && !sd.image_url) {
                  markTerminal(jid, {
                    status: 'failed',
                    error: formatAiImageError('任务标记完成但未返回图片地址', jid),
                    provider: sd.provider,
                    providerSwitched: sd.providerSwitched
                  });
                } else if (sd.status === 'failed') {
                  markTerminal(jid, {
                    status: 'failed',
                    error: formatAiImageError(sd.error || '生图失败', jid),
                    provider: sd.provider,
                    variant: sd.variant,
                    quality: sd.quality,
                    providerSwitched: sd.providerSwitched
                  });
                } else {
                  patchImage(jid, {
                    progress: sd.progress || 0,
                    provider: sd.provider,
                    variant: sd.variant,
                    quality: sd.quality,
                    providerSwitched: sd.providerSwitched
                  });
                }
              }).catch(function (pollErr) {
                pollFails[jid] = (pollFails[jid] || 0) + 1;
                console.warn('[ai-image] batch poll error job=' + jid + ' client=' + clientRequestId, pollErr);
              });
            });
          }, 2000);
        }).catch(function (err) {
          const finalElapsed = Math.floor((Date.now() - slotAt) / 1000);
          var failPhase = err && err.phase || (err && err.unreached ? 'network' : 'submit');
          var submitErr = formatAiImageError(err && err.message || '提交失败', null, {
            clientRequestId: clientRequestId,
            httpStatus: err && err.httpStatus
          });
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
            error: String(err && err.message || '').slice(0, 500),
            refCount: finalRefImages.length,
            batchCount: batchCount
          });
          setMessages(msgs => msgs.map(m => m.type === 'ai-image-generating' && m.startedAt === slotAt ? Object.assign({}, m, {
            status: 'failed',
            failPhase: failPhase,
            error: submitErr,
            finalElapsed: finalElapsed,
            clientRequestId: clientRequestId
          }) : m));
          resolve();
        });
      });
    };
    try {
      if (batchCount > 1) await submitBatch(slots[0]);else await submitOne(slots[0], 0);
    } finally {
      setIsLoading(false);
    }
  }, [currentAiChatId, loadAiChatHistory, onComposeComplete]);
  const handleSend = React.useCallback(async (text, refImages = [], aiOptions = {}) => {
    const tablesOnly = agentEnabled && (aiOptions.tables || []).length > 0;
    if (!text.trim() && !tablesOnly || isLoading) return;
    const activeSkill = String(aiOptions.skill || '').trim();
    const executionText = String(aiOptions.skillPrompt || text).trim();
    setLastSubmittedMessage(text);
    refImages = await materializeReferenceImages(refImages);
    const oversizedRefs = listOversizedReferences(refImages);
    if (oversizedRefs.length) {
      window.dfToast(formatOversizedReferenceAlert(oversizedRefs), {
        tone: 'warn',
        duration: 6000
      });
      return;
    }

    // 计算用户消息中的参考图预览
    var userRefPreviews = [];
    var userRefMeta = [];
    if (refImages.length > 0) {
      try {
        userRefPreviews = await Promise.all(refImages.map(function (item) {
          return fileToThumbDataUrl(item.file);
        }));
      } catch (e) {
        userRefPreviews = [];
      }
      userRefMeta = refImages.map(function (item) {
        return {
          name: item.name || item.file && item.file.name || ''
        };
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
        skill: activeSkill
      });
      setMessages(msgs => [...msgs, {
        who: 'user',
        text,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta,
        activeSkill: activeSkill,
        characters: aiOptions.characters
      }]);
      await runAiImageGeneration(normalizeAiImageModel(aiOptions.model || 'gpt-image-2.6') || 'gpt-image-2.6', executionText, text.trim(), refImages, skillImageOptions);
      return;
    }
    if (agentEnabled && aiOptions.workflow !== 'ai-image') {
      setIsLoading(true);
      agentStreamRef.current.followToken++; // 停掉低频轮询，本轮由实时推送接管
      agentTurnRef.current.turnId = '';
      var ended = false;
      var draftCleared = false;
      var acceptSubmittedDraft = aiOptions && aiOptions.onDraftAccepted;
      var requestId = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
      var clearDraftOnce = function () {
        if (draftCleared) return;
        draftCleared = true;
        if (typeof acceptSubmittedDraft === 'function') {
          acceptSubmittedDraft();
        }
      };
      var onAgentEvent = function (ev) {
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
            fetchSession: function (id, seq) {
              return window.API.getAgent3Session(id, seq);
            },
            onEvent: applyAgentEvent,
            onAccepted: clearDraftOnce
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
          createV3Session: function () {
            return window.API.createAgent3Session();
          },
          getActiveSessionId: function () {
            if (!agentV3ConfigLoaded) {
              try {
                return localStorage.getItem(AGENT3_SESSION_KEY) || '';
              } catch (e) {
                return '';
              }
            }
            return agentSessionId || '';
          },
          onConfigResolved: function (cfg) {
            setAgentV3Available(Boolean(cfg.enabled));
            setAgentV3IsAdmin(Boolean(cfg.isAdmin));
            setAgentV3ConfigLoaded(true);
          },
          onPromoteFromLegacy: function (newId) {
            setAgentLegacyReadonly(false);
            agentTurnRef.current = {
              turnId: '',
              waitingTurnId: ''
            };
            setAgentSessionId(newId);
            resetAgentCursor(newId);
            setMessages([]);
            window.dfToast('旧对话为只读，已在新对话中继续');
          },
          onNewSessionCreated: function (newId) {
            setAgentLegacyReadonly(false);
            setAgentSessionId(newId);
            resetAgentCursor(newId);
          }
        });
      } catch (prepErr) {
        // 配置确认失败或创建新会话失败：完整保留旧会话及输入框中的文字、参考图、表格与技能草稿，用户可直接重试
        window.dfError(prepErr, '暂时无法发起新对话，请稍后重试。');
        setIsLoading(false);
        return;
      }
      sessionId = target.sessionId;
      if (agentStreamRef.current.cursor.sessionId !== sessionId) resetAgentCursor(sessionId);
      var submission = Object.assign({}, target, {
        afterSeq: agentStreamRef.current.cursor.floor,
        requestId: requestId,
        onAccepted: clearDraftOnce
      });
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
              fetchSession: function (id, seq) {
                return window.API.getAgent3Session(id, seq);
              },
              onEvent: function (ev) {
                if (applyAgentEvent(ev)) ended = true;
              },
              onAccepted: clearDraftOnce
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
        setMessages(function (msgs) {
          return agent2Reduce(msgs, {
            type: 'turn.failed',
            payload: {
              message: streamError && streamError.message || '网络异常，请稍后重试'
            }
          });
        });
      }
      setMessages(function (msgs) {
        return msgs.filter(function (m) {
          return !m.a2Thinking;
        });
      });
      setIsLoading(false);
      // 本轮期间可能有后台补回的图片：低频检查一次，有未完成的生图就继续跟进
      if (sessionId) followAgentTurn(sessionId, false);
      return;
    }

    // ── 设为头像 ──────────────────────────────────────────────────────────────
    const trimmed = text.trimStart();
    if ((trimmed === '设为头像' || trimmed === '設置頭像') && refImages.length > 0) {
      setMessages(msgs => [...msgs, {
        who: 'user',
        text,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta
      }]);
      setIsLoading(true);
      try {
        const apiBase = window.API_BASE || window.location.origin;
        const fd = new FormData();
        fd.append('image', refImages[0].file);
        const res = await fetch(apiBase + '/auth/avatar', {
          method: 'POST',
          body: fd,
          credentials: 'include'
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || '设置头像失败');
        }
        const data = await res.json();
        setMessages(msgs => [...msgs, {
          who: 'ai',
          text: '头像设置成功，刷新页面后生效。以后也可以在右上角菜单的「个人设置」里更换。'
        }]);
      } catch (e) {
        setMessages(msgs => [...msgs, {
          who: 'ai',
          feedbackAt: Date.now(),
          feedbackError: e.message,
          text: formatAiImageError(e.message)
        }]);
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
      setMessages(msgs => [...msgs, {
        who: 'user',
        text: args || text,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta
      }]);
      if (!match) {
        setMessages(msgs => [...msgs, {
          who: 'ai',
          text: '请直接输入花瓣链接或项目 ID；如果素材有多个格式，我会让你点击选择。',
          meta: '花瓣下载'
        }]);
        return;
      }
      const normalizeHuabanSource = function (value) {
        const raw = (value || '').trim();
        if (!raw) return raw;
        if (/^https?:\/\//i.test(raw)) return raw;
        if (/^\d+$/.test(raw)) return 'https://huaban.com/pins/' + raw;
        return 'https://huaban.com/pins/' + raw.replace(/^\/+|\/+$/g, '');
      };
      const sourceUrl = normalizeHuabanSource(match[1]);
      const selectedFormat = match[2] || '';
      const fmtBytes = function (bytes) {
        var n = Number(bytes || 0);
        if (!n) return '';
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace(/\\.0$/, '') + ' KB';
        return (n / (1024 * 1024)).toFixed(1).replace(/\\.0$/, '') + ' MB';
      };
      const runProxyDownload = async function (url, format, replaceIndex) {
        setIsLoading(true);
        const isFirstCall = replaceIndex == null;
        let pendingIdx = replaceIndex;
        if (isFirstCall) {
          setMessages(msgs => {
            pendingIdx = msgs.length;
            return [...msgs, {
              who: 'ai',
              type: 'thinking',
              text: '正在打开花瓣页面…',
              meta: '花瓣下载'
            }];
          });
        } else {
          setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
            who: 'ai',
            type: 'thinking',
            text: '正在下载文件…',
            meta: '花瓣下载'
          } : m));
        }
        // 轮换提示文字，让用户感知进度
        const stages = isFirstCall ? [{
          after: 6000,
          text: '正在查找下载按钮…'
        }, {
          after: 15000,
          text: '页面加载较慢，请耐心等待…'
        }, {
          after: 30000,
          text: '还在等待花瓣页面响应，若账号失效会自动报错…'
        }, {
          after: 60000,
          text: '下载代理仍在处理，稍后会给出成功或失败结果…'
        }] : [{
          after: 8000,
          text: '文件较大，仍在下载中…'
        }, {
          after: 20000,
          text: '网络较慢，请耐心等待…'
        }, {
          after: 45000,
          text: '仍在等待文件流返回…'
        }];
        let stageIdx = 0;
        let progressTimer = null;
        const scheduleNext = () => {
          if (stageIdx >= stages.length) return;
          const delay = stages[stageIdx].after - (Date.now() - startedAt);
          progressTimer = setTimeout(() => {
            const s = stages[stageIdx];
            if (s && typeof pendingIdx === 'number') {
              setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? Object.assign({}, m, {
                text: s.text
              }) : m));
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
              onChoose: function (fmt) {
                runProxyDownload(url, fmt, pendingIdx);
              }
            } : m));
          } else {
            setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
              who: 'ai',
              type: 'proxy-download-result',
              meta: '花瓣下载',
              filename: res.filename,
              format: res.format,
              sizeText: fmtBytes(res.size),
              downloadUrl: (window.API_BASE || window.location.origin) + res.download_url
            } : m));
          }
        } catch (e) {
          clearTimeout(progressTimer);
          setMessages(msgs => msgs.map((m, idx) => idx === pendingIdx ? {
            who: 'ai',
            feedbackAt: Date.now(),
            feedbackError: e.message,
            text: formatAiImageError(e.message),
            meta: '花瓣下载'
          } : m));
        }
        setIsLoading(false);
      };
      await runProxyDownload(sourceUrl, selectedFormat, null);
      return;
    }

    // ── AI 生图指令匹配 ────────────────────────────────────────────────────────
    // 用户通过 UI 功能面板选择模型，输入框仅作为图片描述。
    const rawTargetAiModel = aiOptions.model || (aiOptions.mode === 'nano-banana-pro' || aiOptions.mode === 'nano-banana-3' || aiOptions.mode === 'nano-banana-2.1' ? aiOptions.mode : aiOptions.workflow === 'ai-image' ? 'gpt-image-2.6' : '');
    const targetAiModel = rawTargetAiModel ? normalizeAiImageModel(rawTargetAiModel) || rawTargetAiModel : '';
    const isAiImageMode = Boolean(targetAiModel) || aiOptions.workflow === 'ai-image';

    // 继承上一张图修改、沿用需求重新生成还是全新需求，由后端 VLM 判断。
    if (isAiImageMode) {
      const plainText = text.trim();
      if (!plainText) {
        setMessages(msgs => [...msgs, {
          who: 'user',
          text,
          refPreviews: userRefPreviews,
          refMeta: userRefMeta
        }, {
          who: 'ai',
          text: '请输入图片描述'
        }]);
        return;
      }
      setMessages(msgs => [...msgs, {
        who: 'user',
        text: plainText,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta,
        characters: aiOptions.characters
      }]);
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
        provider: aiOptions.provider
      };
      setMessages(msgs => [...msgs, {
        who: 'user',
        text,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta,
        characters: aiOptions.characters
      }]);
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
          const detectResp = await fetch(`${window.API_BASE || window.location.origin}/special-compose/detect?sku=${encodeURIComponent(detectSku)}`, {
            credentials: 'include'
          });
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
              specialRouteLogs.push(found.length > 0 ? `素材检测完成：发现 ${found.join('、')}，选择特殊品（完整）流程` : '素材检测完成：未发现 Banner / Poster / Poster1，选择普通特殊品流程');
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
      const _cmdLabel = isFull ? '特殊品（完整）' : '特殊品';
      const _endpoint = isFull ? '/special-compose-full' : '/special-compose';
      const _pollBase = isFull ? '/special-compose-full' : '/special-compose';
      const _errHint = '请提供 SKU，格式：SKU，文案，时间文案';
      const _tplHint = '未找到对应的特殊品模板，请联系管理员检查 Penpot 模板配置，无需手动选择模板。';
      const displayText = text.trim();
      if (missingMaterialError) {
        setMessages(msgs => [...msgs, {
          who: 'user',
          text: displayText,
          refPreviews: userRefPreviews,
          refMeta: userRefMeta
        }, {
          who: 'ai',
          type: 'generating',
          status: 'failed',
          meta: _cmdLabel,
          error: missingMaterialError
        }]);
        return;
      }
      let templates = Array.isArray(window.TEMPLATES) ? window.TEMPLATES : [];
      let effectiveTemplate = templates.find(function (t) {
        return isFull ? t.is_special_full : t.is_special && !t.is_special_full;
      });
      setMessages(msgs => [...msgs, {
        who: 'user',
        text: displayText,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta
      }]);
      setIsLoading(true);
      // 先插入 generating 消息占位
      let specialMsgIdx = null;
      setMessages(msgs => {
        specialMsgIdx = msgs.length;
        return [...msgs, {
          who: 'ai',
          type: 'generating',
          logs: specialRouteLogs.concat([`已选择${_cmdLabel}流程，正在启动合成…`]),
          status: 'running',
          meta: _cmdLabel,
          startedAt: Date.now()
        }];
      });
      try {
        const args = displayText;
        const parts = args.split('，').map(s => s.trim());
        const sku = parts[0] || '';
        const fields = {
          name: parts[1] || '',
          time: parts[2] || ''
        };
        if (!sku) throw new Error(_errHint);
        if (!effectiveTemplate) {
          try {
            const data = await window.API.fetchTemplates();
            templates = window.aggregateTemplates(data);
            window.TEMPLATES = templates;
            effectiveTemplate = templates.find(t => isFull ? t.is_special_full : t.is_special && !t.is_special_full);
          } catch (err) {
            throw new Error('Penpot 模板服务暂时不可用，请稍后重试；无需手动选择模板。' + (err.message || ''));
          }
        }
        if (!effectiveTemplate) throw new Error(_tplHint);
        const frameIds = effectiveTemplate.frames ? effectiveTemplate.frames.map(f => f.id) : [effectiveTemplate.id];
        const fileId = effectiveTemplate.file_id || effectiveTemplate.frames && effectiveTemplate.frames[0]?.file_id;
        const pageId = effectiveTemplate.page_id || effectiveTemplate.frames && effectiveTemplate.frames[0]?.page_id;
        const resp = await fetch(_endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            file_id: fileId,
            page_id: pageId,
            frame_ids: frameIds,
            sku,
            fields,
            export_scale: 2.0
          })
        });
        if (!resp.ok) {
          const e = await resp.json().catch(() => ({}));
          throw new Error(e.detail || resp.status);
        }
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
            return {
              ...m,
              logs: specialRouteLogs.concat(s.progress || []),
              status: s.status,
              ...(finishing && m.startedAt ? {
                finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000)
              } : {})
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
            const frameNames = s.result_frame_names && s.result_frame_names.length > 0 ? s.result_frame_names : (effectiveTemplate.frames && effectiveTemplate.frames.length > 0 ? effectiveTemplate.frames : [effectiveTemplate]).map(f => f.name || f.variant || '画板');
            const resultImages = Array.isArray(s.result_images) && s.result_images.length > 0 ? s.result_images.map(function (image) {
              return {
                url: image.url,
                name: image.name,
                meta: {
                  specialComposeSourceUrl: image.url,
                  specialComposeDownloadUrl: image.download_url
                },
                frameIndex: image.frame_index
              };
            }) : buildUrls().map(function (url) {
              return {
                url
              };
            });
            const urls = resultImages.map(function (image) {
              return image.url;
            });
            const zipUrl = `${_pollBase}/${job['id']}/download-zip?names=${encodeURIComponent(frameNames.join(','))}`;
            setMessages(msgs => msgs.map((m, idx) => {
              if (idx !== specialMsgIdx) return m;
              return {
                ...m,
                status: 'done',
                specialUrls: urls,
                penpotUrl: s.penpot_edit_url,
                zipUrl
              };
            }));
            // 构建 resultTpl 供画布预览
            if (onComposeComplete && urls.length > 0 && effectiveTemplate) {
              const base = structuredClone(effectiveTemplate);
              const baseFrames = base.frames && base.frames.length > 0 ? base.frames : [base];
              base.frames = resultImages.map((image, i) => ({
                ...(baseFrames[image.frameIndex != null ? image.frameIndex : i] || baseFrames[0]),
                name: image.name || frameNames[image.frameIndex != null ? image.frameIndex : i] || '画板',
                resultUrl: image.url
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
            ...(m.startedAt ? {
              finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000)
            } : {})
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
      return [...msgs, {
        who: 'user',
        text,
        refPreviews: userRefPreviews,
        refMeta: userRefMeta,
        activeSkill: activeSkill
      }, {
        who: 'ai',
        type: 'thinking',
        text: '...'
      }];
    });
    try {
      const reply = await window.API.chatWithAI([{
        role: 'user',
        content: executionText
      }], {
        skill: activeSkill
      });
      setMessages(msgs => msgs.map((m, i) => i === thinkingIdx ? {
        who: 'ai',
        text: reply || '...',
        meta: 'AI'
      } : m));
    } catch (e) {
      setMessages(msgs => msgs.map((m, i) => i === thinkingIdx ? {
        who: 'ai',
        feedbackAt: Date.now(),
        feedbackError: e.message,
        text: formatAiImageError(e.message),
        meta: '错误'
      } : m));
    }
    setIsLoading(false);
  }, [agentEnabled, agentV3Active, agentSessionId, applyAgentEvent, followAgentTurn, resetAgentCursor, currentAiChatId, ensureAgentSession, pushAgentImagesToCanvas, getLastAiImageOptions, hasDoneAiImageInCurrentThread, isLikelyAiImageFollowup, isLoading, loadAiChatHistory, materializeReferenceImages, normalizeAiImageModel, onComposeComplete, runAiImageGeneration, template]);

  // ── 快捷回复：点击选项按钮触发 ──────────────────────────────────────────────
  const handleQuickReply = React.useCallback(function (value, choicePayload) {
    handleSend(value, [], choicePayload ? {
      choicePayload: choicePayload
    } : {});
  }, [handleSend]);

  // ── 生图失败：重试 / 编辑后重发 ──────────────────────────────────────────
  const handleRetryAiImage = React.useCallback(function (msg) {
    if (!msg || !msg.retryArgs || isLoading) return;
    const args = msg.retryArgs.slice();
    const isBatch = Array.isArray(msg.images) && msg.images.length > 0;
    if (msg.jobId && !isBatch) {
      args[4] = Object.assign({}, args[4], {
        retryFromJobId: msg.jobId,
        batchCount: 1
      });
    }
    runAiImageGeneration.apply(null, args);
  }, [isLoading, runAiImageGeneration]);
  const handleEditResend = React.useCallback(function (msg) {
    const args = msg && msg.retryArgs;
    const text = args && (args[2] || args[1]) || msg && msg.prompt || '';
    const model = args && args[0] || msg && msg.model || '';
    if (text) setLocalSeed({
      text: String(text),
      mode: normalizeAiImageModel(model) || 'gpt-image-2.6',
      characterIds: args && args[4] && args[4].characterIds || []
    });
  }, [normalizeAiImageModel]);
  const handlePickSkill = React.useCallback(function (skill) {
    if (!skill || !skill.name) return;
    setLocalSeed({
      text: '',
      skill: skill.name
    });
  }, []);
  const [skillUploading, setSkillUploading] = React.useState(false);
  const refreshAgentSkills = React.useCallback(function () {
    return window.API.listAgentSkills().then(function (skills) {
      setAgentSkills(Array.isArray(skills) ? skills : []);
    });
  }, []);
  const handleUploadSkill = React.useCallback(async function (file) {
    setSkillUploading(true);
    try {
      let result;
      try {
        result = await window.API.uploadAgentSkill(file, false);
      } catch (err) {
        if (err.status !== 409) throw err;
        const ok = await window.dfConfirm({
          title: '覆盖同名技能？',
          message: err.message + '，上传后会覆盖原来的内容。',
          confirmText: '覆盖'
        });
        if (!ok) return;
        result = await window.API.uploadAgentSkill(file, true);
      }
      await refreshAgentSkills();
      const skill = result.skill || {};
      const warnings = Array.isArray(result.warnings) ? result.warnings : [];
      handlePickSkill(skill);
      window.dfToast('已添加技能「' + (skill.title || skill.name) + '」' + (warnings.length ? '。' + warnings.join('；') : ''), {
        tone: warnings.length ? 'warn' : 'ok',
        duration: warnings.length ? 6000 : 3200
      });
    } catch (err) {
      window.dfToast('添加技能失败：' + (err && err.message || err), {
        tone: 'danger'
      });
    } finally {
      setSkillUploading(false);
    }
  }, [handlePickSkill, refreshAgentSkills]);
  const handleDeleteSkill = React.useCallback(async function (skill) {
    if (!skill || !skill.name) return;
    const ok = await window.dfConfirm({
      title: '删除技能「' + (skill.title || skill.name) + '」？',
      message: '删除后无法恢复。',
      confirmText: '删除',
      danger: true
    });
    if (!ok) return;
    try {
      await window.API.deleteAgentSkill(skill.name);
      await refreshAgentSkills();
      window.dfToast('已删除技能「' + (skill.title || skill.name) + '」', {
        tone: 'ok'
      });
    } catch (err) {
      window.dfToast('删除技能失败：' + (err && err.message || err), {
        tone: 'danger'
      });
    }
  }, [refreshAgentSkills]);

  // 技能列表同时供欢迎页和输入框使用
  React.useEffect(() => {
    let alive = true;
    if (!window.API || !window.API.listAgentSkills) return function () {
      alive = false;
    };
    window.API.listAgentSkills().then(function (skills) {
      if (!alive) return;
      setAgentSkills(Array.isArray(skills) ? skills : []);
    }).catch(function (err) {
      console.warn('Load agent skills failed:', err);
    });
    return function () {
      alive = false;
    };
  }, []);
  const handleComposerSeedConsumed = React.useCallback(function () {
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
      name: rawImg && rawImg.name || 'reference.png'
    }] : [];
    handleSend(displayText, refs, {
      workflow: 'ai-image',
      // 带坐标标记的完整提示词只用于生图，不显示在聊天框
      quickEditPrompt: promptText,
      model: 'gpt-image-2.6',
      provider: 'auto',
      quality: 'auto',
      size: 'auto',
      resolution: '1K'
    });
  }, [quickEditRequest, handleSend]);
  const handleParseTable = React.useCallback(async (file, filename, imageType) => {
    // Add user message showing file was uploaded
    setMessages(msgs => [...msgs, {
      who: 'user',
      text: '已上传 ' + filename,
      file: filename,
      imageType: imageType
    }]);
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
      setMessages(msgs => [...msgs, {
        who: 'ai',
        feedbackAt: Date.now(),
        feedbackError: e.message,
        text: formatAiImageError(e.message),
        meta: '错误'
      }]);
    }
    setIsLoading(false);
  }, [isLoading, templateFields]);
  const handleSmartDistribute = React.useCallback(async (file, filename, mode) => {
    const distributeMode = mode === 'patch' ? 'patch' : 'full';
    const modeLabel = distributeMode === 'patch' ? '增量铺货' : '全量铺货';
    const pendingId = 'smart-distribute-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    setMessages(msgs => [...msgs, {
      who: 'user',
      type: 'file-attach',
      text: filename,
      file: filename
    }, {
      who: 'ai',
      type: 'smart-distribute-loading',
      id: pendingId,
      fileName: filename,
      meta: modeLabel,
      modeLabel: modeLabel,
      startedAt: Date.now()
    }]);
    setIsLoading(true);
    try {
      const result = await window.API.smartDistribute(file, {
        mode: distributeMode
      });
      // 每个 job 组装独立 JSON（只包该 job），自动复制第一个
      var jobJsons = (result.jobs || []).map(function (job) {
        var source = Object.assign({}, result.source || {});
        if (job.batchType) source.batchType = job.batchType;
        if (job.batchLabel) source.batchLabel = job.batchLabel;
        var single = {
          schemaVersion: result.schemaVersion,
          mode: result.mode,
          source: source,
          defaults: result.defaults,
          summary: job.summary || {},
          jobs: [job]
        };
        var str = '';
        try {
          str = JSON.stringify(single, null, 2);
        } catch (e) {
          str = '';
        }
        return str;
      });
      var autoCopied = false;
      if (jobJsons.length > 0 && jobJsons[0]) {
        try {
          autoCopied = await copyTextToClipboard(jobJsons[0]);
        } catch (e) {
          autoCopied = false;
        }
      }
      setMessages(msgs => msgs.map(function (m) {
        return m.id === pendingId ? {
          who: 'ai',
          type: 'smart-distribute',
          data: result,
          jobJsons: jobJsons,
          meta: '智能铺货',
          copied: autoCopied
        } : m;
      }));
    } catch (e) {
      setMessages(msgs => msgs.map(function (m) {
        return m.id === pendingId ? {
          who: 'ai',
          feedbackAt: Date.now(),
          feedbackError: e.message,
          text: formatAiImageError(e.message),
          meta: '错误'
        } : m;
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
          spec: p.spec || null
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
        startedAt: Date.now()
      }];
    });
    try {
      const job = await window.API.createCompose({
        file_id: template.file_id,
        template_frame_id: template.id,
        page_id: template.page_id,
        slots: slots,
        export_scale: 2.0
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
              ...(finishing && m.startedAt ? {
                finalElapsed: Math.floor((Date.now() - m.startedAt) / 1000)
              } : {})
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
            return {
              ...m,
              status: 'failed',
              error: e.message
            };
          }));
        }
      }, 1000);
    } catch (e) {
      setMessages(msgs => msgs.map((m, i) => {
        if (i !== msgId) return m;
        return {
          ...m,
          status: 'failed',
          error: e.message
        };
      }));
      setIsLoading(false);
    }
  }, [templateFields]);
  const toggleAgentMode = React.useCallback(function () {
    if (isLoading) return;
    setHistoryOpen(false);
    setAgentEnabled(function (prev) {
      if (prev) {
        setMessages(defaultMessages);
      }
      return !prev;
    });
  }, [defaultMessages, isLoading]);
  const historyControl = /*#__PURE__*/React.createElement("div", {
    ref: historyWrapRef,
    style: {
      position: 'relative',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: openHistory,
    title: agentEnabled ? 'Agent 历史对话' : '历史对话',
    "aria-label": "\u5386\u53F2\u5BF9\u8BDD",
    style: {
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
      fontSize: 11
    },
    onMouseEnter: e => {
      if (!historyOpen) {
        e.currentTarget.style.background = 'var(--panel-2)';
        e.currentTarget.style.color = 'var(--ink)';
      }
    },
    onMouseLeave: e => {
      if (!historyOpen) {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = 'var(--ink-3)';
      }
    }
  }, /*#__PURE__*/React.createElement(I.file, {
    size: 14
  })), historyOpen && /*#__PURE__*/React.createElement("div", {
    style: {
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
      padding: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      padding: '6px 8px 7px',
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, agentEnabled ? 'Agent chats' : 'AI chats'), historyLoading && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px',
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u52A0\u8F7D\u4E2D..."), !historyLoading && historySessions.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px',
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u6682\u65E0\u5386\u53F2\u5BF9\u8BDD"), !historyLoading && historySessions.map(function (session) {
    var activeId = agentEnabled ? agentSessionId : currentAiChatId;
    var title = session.title || '未命名对话';
    var metaLine = agentEnabled && session.updated_at ? new Date(session.updated_at * 1000).toLocaleString('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : '';
    return /*#__PURE__*/React.createElement("div", {
      key: session.id,
      onMouseEnter: () => setHoveredHistoryId(session.id),
      onMouseLeave: () => {
        setHoveredHistoryId(function (prev) {
          return prev === session.id ? '' : prev;
        });
        setConfirmDeleteId(function (prev) {
          return prev === session.id ? '' : prev;
        });
      },
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 0'
      }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        if (agentEnabled) restoreAgentSession(session.id, !!session.legacy);else restoreAiChatSession(session.id);
      },
      style: {
        flex: 1,
        minWidth: 0,
        textAlign: 'left',
        padding: '8px 9px',
        borderRadius: 8,
        background: activeId === session.id ? 'var(--panel-2)' : 'transparent',
        border: '1px solid ' + (activeId === session.id ? 'var(--line-2)' : 'transparent'),
        color: activeId === session.id ? 'var(--ink)' : 'var(--ink-2)',
        fontSize: 12,
        cursor: 'pointer'
      },
      title: title
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        flex: 1,
        minWidth: 0
      }
    }, title), session.legacy && /*#__PURE__*/React.createElement("span", {
      style: {
        flexShrink: 0,
        fontSize: 10,
        lineHeight: '16px',
        padding: '0 5px',
        borderRadius: 999,
        border: '1px solid var(--line-2)',
        color: 'var(--ink-3)',
        background: 'var(--panel-2)'
      }
    }, "\u65E7\u7248")), metaLine && /*#__PURE__*/React.createElement("div", {
      className: "mono",
      style: {
        fontSize: 11,
        color: 'var(--ink-3)',
        marginTop: 3
      }
    }, metaLine)), (hoveredHistoryId === session.id || confirmDeleteId === session.id) && /*#__PURE__*/React.createElement("button", {
      onClick: e => {
        e.preventDefault();
        e.stopPropagation();
        if (confirmDeleteId !== session.id) {
          setConfirmDeleteId(session.id);
          return;
        }
        setConfirmDeleteId('');
        if (agentEnabled) deleteAgentSession(session.id, !!session.legacy);else deleteAiChatHistory(session.id);
      },
      title: confirmDeleteId === session.id ? '再点一次删除' : '删除',
      "aria-label": confirmDeleteId === session.id ? '确认删除' : '删除',
      style: {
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
        cursor: 'pointer'
      }
    }, confirmDeleteId === session.id ? '删除' : /*#__PURE__*/React.createElement(I.trash, {
      size: 11
    })));
  })));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'var(--panel)',
      borderLeft: '1px solid var(--line)',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      padding: '0 10px 0 12px',
      gap: 2,
      borderBottom: '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: modeMenuRef,
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setModeMenuOpen(v => !v),
    "aria-haspopup": "menu",
    "aria-expanded": modeMenuOpen,
    title: "\u5207\u6362\u6A21\u5F0F",
    style: {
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
      cursor: 'pointer'
    },
    onMouseEnter: e => {
      if (!modeMenuOpen) e.currentTarget.style.background = 'var(--panel-2)';
    },
    onMouseLeave: e => {
      if (!modeMenuOpen) e.currentTarget.style.background = 'transparent';
    }
  }, agentEnabled ? /*#__PURE__*/React.createElement(I.route, {
    size: 14,
    style: {
      color: 'var(--ink-2)',
      marginRight: 2
    }
  }) : /*#__PURE__*/React.createElement(I.sparkles, {
    size: 14,
    style: {
      color: 'var(--ink-2)',
      marginRight: 2
    }
  }), agentEnabled ? 'Agent' : 'AI助手', /*#__PURE__*/React.createElement(I.chevronDown, {
    size: 12,
    style: {
      color: 'var(--ink-3)',
      transform: modeMenuOpen ? 'rotate(180deg)' : 'none'
    }
  })), modeMenuOpen && /*#__PURE__*/React.createElement("div", {
    role: "menu",
    className: "df-pop-in",
    style: {
      position: 'absolute',
      top: 34,
      left: -6,
      width: 168,
      borderRadius: 11,
      background: 'var(--panel)',
      border: '1px solid var(--line)',
      boxShadow: 'var(--shadow-pop)',
      zIndex: 30,
      padding: 4
    }
  }, [{
    key: 'chat',
    label: 'AI助手',
    icon: I.sparkles,
    on: !agentEnabled
  }, {
    key: 'agent',
    label: 'Agent',
    icon: I.route,
    on: agentEnabled
  }].map(function (opt) {
    const OptIcon = opt.icon;
    return /*#__PURE__*/React.createElement("button", {
      key: opt.key,
      type: "button",
      role: "menuitemradio",
      "aria-checked": opt.on,
      onClick: () => {
        setModeMenuOpen(false);
        if (!opt.on) toggleAgentMode();
      },
      style: {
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
        textAlign: 'left'
      },
      onMouseEnter: e => {
        if (!opt.on) e.currentTarget.style.background = 'var(--panel-2)';
      },
      onMouseLeave: e => {
        if (!opt.on) e.currentTarget.style.background = 'transparent';
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement(OptIcon, {
      size: 14,
      style: {
        color: 'var(--ink-2)'
      }
    }), opt.label), opt.on && /*#__PURE__*/React.createElement(I.check, {
      size: 12
    }));
  }))), agentEnabled && agentV3Active && !agentLegacyReadonly && agentV3IsAdmin && agentSessionId && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: openAgent3Traces,
    title: "\u67E5\u770B\u672C\u4F1A\u8BDD Agent \u6267\u884C\u8F68\u8FF9\u4E0E\u53C2\u8003\u56FE\u7F16\u8BD1\u8BE6\u60C5",
    style: {
      height: 20,
      padding: '0 6px',
      marginLeft: 4,
      borderRadius: 6,
      border: '1px solid var(--line-2)',
      background: 'transparent',
      color: 'var(--ink-3)',
      fontSize: 10,
      cursor: 'pointer'
    }
  }, "\u8F68\u8FF9"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), historyControl, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: startNewAiChat,
    disabled: isLoading,
    title: isLoading ? '生成中暂不可新建对话' : agentEnabled ? '新建 Agent 对话' : '新对话',
    "aria-label": "\u65B0\u5BF9\u8BDD",
    style: {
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
      flexShrink: 0
    },
    onMouseEnter: e => {
      if (!isLoading) {
        e.currentTarget.style.background = 'var(--panel-2)';
        e.currentTarget.style.color = 'var(--ink)';
      }
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = 'transparent';
      e.currentTarget.style.color = 'var(--ink-3)';
    }
  }, /*#__PURE__*/React.createElement(I.plus, {
    size: 18,
    stroke: 1.2
  }))), publishDialog && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 90,
      background: 'rgba(15,23,42,0.24)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 360,
      maxWidth: 'calc(100vw - 32px)',
      borderRadius: 14,
      background: 'var(--panel)',
      border: '1px solid var(--line-2)',
      boxShadow: '0 18px 50px rgba(15,23,42,0.18)',
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      background: 'var(--accent-soft)',
      color: 'var(--accent-ink)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 14
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--ink)'
    }
  }, "\u53D1\u5E03\u5230\u7075\u611F"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      marginTop: 2
    }
  }, "\u9009\u62E9\u5206\u7C7B\uFF0C\u6807\u7B7E\u53EF\u9009\uFF0C\u65B9\u4FBF\u540E\u7EED\u68C0\u7D22\u3002"))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      marginBottom: 7
    }
  }, "\u5206\u7C7B"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, CHAT_INSPIRATION_CATEGORIES.map(function (cat) {
    const active = publishDialog.category === cat.id;
    return /*#__PURE__*/React.createElement("button", {
      key: cat.id,
      type: "button",
      disabled: publishDialog.submitting,
      onClick: function () {
        setPublishDialog(function (prev) {
          return prev ? Object.assign({}, prev, {
            category: cat.id
          }) : prev;
        });
      },
      style: {
        height: 28,
        padding: '0 10px',
        borderRadius: 999,
        border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line-2)'),
        background: active ? 'var(--ink)' : 'var(--panel-2)',
        color: active ? 'white' : 'var(--ink-2)',
        fontSize: 11,
        cursor: publishDialog.submitting ? 'default' : 'pointer'
      }
    }, cat.label);
  }))), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 7
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)'
    }
  }, "\u6807\u7B7E\uFF08\u53EF\u9009\uFF09"), /*#__PURE__*/React.createElement("input", {
    value: publishDialog.tags,
    disabled: publishDialog.submitting,
    placeholder: "\u4F8B\u5982\uFF1A\u978B\u7C7B, \u5C0F\u7EA2\u4E66, \u590F\u5B63\u6D3B\u52A8",
    onChange: function (e) {
      setPublishDialog(function (prev) {
        return prev ? Object.assign({}, prev, {
          tags: e.target.value
        }) : prev;
      });
    },
    style: {
      height: 34,
      borderRadius: 9,
      border: '1px solid var(--line-2)',
      background: 'var(--panel-2)',
      color: 'var(--ink)',
      outline: 'none',
      padding: '0 10px',
      fontSize: 12
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 8,
      marginTop: 2
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: publishDialog.submitting,
    onClick: function () {
      setPublishDialog(null);
    },
    style: {
      height: 32,
      padding: '0 13px',
      borderRadius: 8,
      border: '1px solid var(--line-2)',
      background: 'var(--panel)',
      color: 'var(--ink-2)',
      fontSize: 12,
      cursor: publishDialog.submitting ? 'default' : 'pointer'
    }
  }, "\u53D6\u6D88"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: publishDialog.submitting,
    onClick: confirmPublishInspiration,
    style: {
      height: 32,
      padding: '0 15px',
      borderRadius: 8,
      border: '1px solid var(--ink)',
      background: 'var(--ink)',
      color: 'white',
      fontSize: 12,
      fontWeight: 600,
      cursor: publishDialog.submitting ? 'default' : 'pointer',
      opacity: publishDialog.submitting ? 0.7 : 1
    }
  }, publishDialog.submitting ? '发布中…' : '确认发布')))), traceModal && /*#__PURE__*/React.createElement("div", {
    onClick: () => setTraceModal(null),
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 1200,
      background: 'rgba(15, 23, 42, 0.45)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      width: 'min(820px, 92vw)',
      maxHeight: '82vh',
      background: 'var(--panel)',
      border: '1px solid var(--line)',
      borderRadius: 14,
      boxShadow: 'var(--shadow-pop)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 16px',
      borderBottom: '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--ink)'
    }
  }, "Agent v3 \u6267\u884C\u8F68\u8FF9\uFF08\u7BA1\u7406\u5458\u89C6\u56FE\uFF09"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setTraceModal(null),
    style: {
      border: 'none',
      background: 'transparent',
      color: 'var(--ink-3)',
      cursor: 'pointer',
      fontSize: 12
    }
  }, "\u5173\u95ED")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14,
      overflow: 'auto',
      fontSize: 11,
      fontFamily: 'monospace',
      whiteSpace: 'pre-wrap',
      color: 'var(--ink-2)'
    }
  }, traceModal.loading ? '正在加载轨迹…' : traceModal.error ? traceModal.error : JSON.stringify(traceModal.data, null, 2)))), /*#__PURE__*/React.createElement(ChatReturned, {
    messages: messages,
    template: template,
    onCompose: handleCompose,
    isGenerating: isLoading,
    user: user,
    greetingKey: greetingResetKey,
    onQuickReply: handleQuickReply,
    agentEnabled: agentEnabled,
    onPublishInspiration: handlePublishInspiration,
    onUnpublishInspiration: handleUnpublishInspiration,
    onRetry: handleRetryAiImage,
    onEditResend: handleEditResend,
    agentSkills: agentSkills,
    onPickSkill: handlePickSkill,
    onUploadSkill: handleUploadSkill,
    onDeleteSkill: handleDeleteSkill,
    skillUploading: skillUploading
  }), agentEnabled && agentLegacyReadonly && /*#__PURE__*/React.createElement("div", {
    style: {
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
      color: 'var(--ink-3)'
    }
  }, /*#__PURE__*/React.createElement("span", null, "\u5386\u53F2\u65E7\u7248\u5BF9\u8BDD\uFF08\u53EA\u8BFB\uFF09\uFF0C\u76F4\u63A5\u53D1\u6D88\u606F\u5C06\u81EA\u52A8\u5F00\u542F\u65B0\u5BF9\u8BDD"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: startNewAiChat,
    style: {
      flexShrink: 0,
      height: 22,
      padding: '0 8px',
      borderRadius: 6,
      border: '1px solid var(--line-2)',
      background: 'var(--panel)',
      color: 'var(--ink-2)',
      fontSize: 11,
      cursor: 'pointer'
    }
  }, "\u5F00\u542F\u65B0\u5BF9\u8BDD")), /*#__PURE__*/React.createElement(Composer, {
    onSend: handleSend,
    onStop: agentEnabled ? stopAgentTurn : undefined,
    onParseTable: handleParseTable,
    onSmartDistribute: handleSmartDistribute,
    isLoading: isLoading,
    template: template,
    lastSubmittedMessage: lastSubmittedMessage,
    agentEnabled: agentEnabled,
    onToggleAgent: toggleAgentMode,
    resetKey: composerResetKey,
    onRequestSpecialTemplate: onRequestSpecialTemplate,
    seedPrompt: localSeed || seedPrompt,
    onSeedConsumed: handleComposerSeedConsumed,
    canvasReferenceSelection: canvasReferenceSelection,
    agentSkills: agentSkills,
    preferences: user && user.preferences
  }));
};
window.Chat = Chat;

// src/AdminPage.jsx
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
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
  skill_delete: ['删除技能', '#d64545']
};

// Agent 模式：使用层（会话、轮次）+ 产出层（它发起的生图、特殊品任务，已计入任务总量）
function AdminAgentUsage({
  usage
}) {
  if (!usage) return null;
  var items = [['使用人数', usage.users], ['会话', usage.sessions], ['对话轮次', usage.turns], ['失败 / 停止轮次', (usage.failed_turns || 0) + ' / ' + (usage.cancelled_turns || 0)], ['生图任务', usage.images], ['出图成功', usage.images_done], ['特殊品任务', usage.special], ['每轮平均出图', usage.images_per_turn == null ? '-' : usage.images_per_turn]];
  return /*#__PURE__*/React.createElement("section", {
    className: "df-admin-card df-admin-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-cardhead"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardtitle"
  }, "Agent \u6A21\u5F0F"), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardmeta"
  }, "\u7528\u6237\u6BCF\u53D1\u4E00\u6761\u9700\u6C42\u7B97\u4E00\u8F6E\uFF1B\u751F\u56FE\u3001\u7279\u6B8A\u54C1\u4EFB\u52A1\u5DF2\u8BA1\u5165\u4E0A\u65B9\u4EFB\u52A1\u603B\u91CF")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-agentstats"
  }, items.map(function (item) {
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-detailcard",
      key: item[0]
    }, /*#__PURE__*/React.createElement("span", null, item[0]), /*#__PURE__*/React.createElement("strong", null, item[1] == null ? 0 : item[1]));
  })));
}
const ADMIN_TASK_TYPES = {
  ai_image: 'AI 生图',
  agent_image: '旧版 Agent 生图',
  compose: '模板合成',
  special: '特殊品',
  ps_expand: 'Loom AI 扩图'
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
  ps_expand: 'Photoshop 原生扩图'
};
const ADMIN_STATUS = {
  pending: ['等待中', 'neutral'],
  queued: ['排队中', 'neutral'],
  processing: ['处理中', 'active'],
  running: ['运行中', 'active'],
  done: ['已完成', 'success'],
  failed: ['失败', 'danger'],
  cancelled: ['已取消', 'neutral'],
  active: ['进行中', 'active']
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
  var pad = function (n) {
    return n < 10 ? '0' + n : '' + n;
  };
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
  try {
    return JSON.stringify(value, null, 2);
  } catch (e) {
    return String(value);
  }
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
function AdminStatusBadge({
  status
}) {
  var meta = ADMIN_STATUS[status] || [status || '未知', 'neutral'];
  return /*#__PURE__*/React.createElement("span", {
    className: 'df-admin-status is-' + meta[1]
  }, meta[0]);
}
function adminStatusText(status) {
  return (ADMIN_STATUS[status] || [status || '未知'])[0];
}
function AdminMetric({
  label,
  value,
  foot,
  color
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-metric",
    style: {
      '--metric-color': color || '#92978e'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-metrichead"
  }, /*#__PURE__*/React.createElement("span", null, label), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-metricdot"
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-metricvalue"
  }, value), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-metricfoot"
  }, foot));
}
function AdminEmpty({
  text
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-empty"
  }, text || '暂无数据');
}
function AdminTrendChart({
  series,
  hours
}) {
  var list = series || [];
  var max = Math.max.apply(null, [1].concat(list.map(function (item) {
    return item.total || 0;
  })));
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-chart"
  }, list.map(function (item, index) {
    var imageHeight = Math.max(item.ai_image ? 3 : 0, Math.round((item.ai_image || 0) * 142 / max));
    var agentHeight = Math.max(item.agent_image ? 3 : 0, Math.round((item.agent_image || 0) * 142 / max));
    var composeHeight = Math.max(item.compose ? 3 : 0, Math.round((item.compose || 0) * 142 / max));
    var specialHeight = Math.max(item.special ? 3 : 0, Math.round((item.special || 0) * 142 / max));
    var expandHeight = Math.max(item.ps_expand ? 3 : 0, Math.round((item.ps_expand || 0) * 142 / max));
    var d = new Date(item.timestamp * 1000);
    var label = hours !== 0 && hours <= 48 ? String(d.getHours()).padStart(2, '0') + ':00' : d.getMonth() + 1 + '/' + d.getDate();
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-baritem",
      key: index,
      title: '共 ' + item.total + ' · AI 生图 ' + item.ai_image + ' · 旧版 Agent ' + item.agent_image + ' · 模板合成 ' + item.compose + ' · 特殊品 ' + item.special + ' · Loom AI 扩图 ' + (item.ps_expand || 0)
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-bartrack"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-bar is-expand",
      style: {
        height: expandHeight
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-bar is-special",
      style: {
        height: specialHeight
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-bar is-compose",
      style: {
        height: composeHeight
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-bar is-agent",
      style: {
        height: agentHeight
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-bar is-ai",
      style: {
        height: imageHeight
      }
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-barlabel"
    }, label));
  }));
}
function AdminHealthTimeline({
  timeline,
  summary,
  breakdown,
  hours
}) {
  var list = timeline || [];
  var rate = summary && summary.success_rate;
  var activeTypes = (breakdown || []).filter(function (item) {
    return item.total > 0;
  }).length;
  var overallState = 'unknown';
  if (summary && summary.total) {
    if (summary.failed > 0 && Number(rate || 0) < 90) overallState = 'degraded';else if (summary.failed > 0 || summary.active > 0) overallState = 'warning';else overallState = 'healthy';
  }
  var allTime = Number(hours) === 0;
  var start = list.length ? new Date(Number(list[0].timestamp) * 1000) : new Date(Date.now() - Number(hours || 24) * 3600 * 1000);
  var end = new Date();
  var dateLabel = (allTime ? '全部历史 · ' : '') + (start.getMonth() + 1) + '月' + start.getDate() + '日 - ' + (end.getMonth() + 1) + '月' + end.getDate() + '日';
  return /*#__PURE__*/React.createElement("section", {
    className: "df-admin-health"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-healthtop"
  }, /*#__PURE__*/React.createElement("span", {
    className: 'df-admin-healthmark is-' + overallState,
    "aria-label": '健康状态：' + overallState
  }), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-healthname"
  }, "\u4EFB\u52A1\u5065\u5EB7\u8F68\u8FF9"), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-healthmeta"
  }, activeTypes, " \u7C7B\u4E1A\u52A1 \xB7 ", dateLabel), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-healthrate"
  }, rate == null ? '暂无已结束任务' : rate + '% 健康率')), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-healthrail"
  }, list.map(function (item, index) {
    var d = new Date(item.timestamp * 1000);
    var title = d.getMonth() + 1 + '-' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' · 共 ' + item.total + ' · 成功 ' + item.done + ' · 失败 ' + item.failed + ' · 处理中 ' + item.active;
    return /*#__PURE__*/React.createElement("span", {
      className: 'df-admin-healthbar is-' + item.state,
      key: index,
      title: title
    });
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-healthfoot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "is-healthy"
  }, /*#__PURE__*/React.createElement("i", null), "\u6B63\u5E38"), /*#__PURE__*/React.createElement("span", {
    className: "is-warning"
  }, /*#__PURE__*/React.createElement("i", null), "\u6CE2\u52A8"), /*#__PURE__*/React.createElement("span", {
    className: "is-degraded"
  }, /*#__PURE__*/React.createElement("i", null), "\u5F02\u5E38"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", null), "\u65E0\u4EFB\u52A1"), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto'
    }
  }, "\u57FA\u4E8E\u6301\u4E45\u5316\u4EFB\u52A1\u7ED3\u679C\uFF0C\u4E0D\u4EE3\u8868\u670D\u52A1\u5546 SLA")));
}
function AdminUserRanking({
  items,
  hours
}) {
  var ranking = items || [];
  return /*#__PURE__*/React.createElement("section", {
    className: "df-admin-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-cardhead"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardtitle"
  }, "\u7528\u6237\u751F\u56FE\u6392\u884C"), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardmeta"
  }, adminRangeLabel(hours), ranking.length ? ' · 共 ' + ranking.length + ' 人' : '')), ranking.length ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-ranking df-admin-scroll-y"
  }, ranking.map(function (item, index) {
    var imgCount = Number(item.image_count || 0);
    var expandCount = Number(item.ps_expand_count || 0);
    var showExpandPrimary = imgCount === 0 && expandCount > 0;
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-rankrow",
      key: item.user_id
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-rankno"
    }, String(index + 1).padStart(2, '0')), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-rankname"
    }, adminUserLabel(item)), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-rankmeta"
    }, item.username || item.user_id, " \xB7 \u5408\u6210 ", item.compose_count || 0, " \xB7 \u6269\u56FE ", expandCount)), /*#__PURE__*/React.createElement("strong", {
      className: "df-admin-rankvalue"
    }, showExpandPrimary ? expandCount : imgCount, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-rankunit"
    }, showExpandPrimary ? '扩图' : '次')));
  })) : /*#__PURE__*/React.createElement(AdminEmpty, {
    text: "\u5F53\u524D\u5468\u671F\u6682\u65E0\u751F\u56FE\u4EFB\u52A1"
  }));
}
function AdminServiceCard({
  name,
  desc,
  connected,
  configured,
  probing,
  throttled,
  detail,
  icon
}) {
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
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-service"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-servicetop"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-serviceicon"
  }, icon || /*#__PURE__*/React.createElement(I.settings, {
    size: 15
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-servicename"
  }, name), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-servicedesc"
  }, desc)), /*#__PURE__*/React.createElement("span", {
    className: 'df-admin-servicestate ' + stateClass
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-servicebody"
  }, stateText, detail ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("br", null), detail) : null));
}
function AdminQuotaModal({
  item,
  busy,
  serverError,
  onClose,
  onSave
}) {
  var initialVal = item && item.daily_cost_limit_cny != null ? String(item.daily_cost_limit_cny) : '';
  var [raw, setRaw] = React.useState(initialVal);
  var [localErr, setLocalErr] = React.useState('');
  React.useEffect(function () {
    var onKey = function (e) {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [busy, onClose]);
  if (!item) return null;
  var presets = [{
    label: '不限制',
    value: ''
  }, {
    label: '¥0 暂停付费',
    value: '0'
  }, {
    label: '¥5',
    value: '5'
  }, {
    label: '¥10',
    value: '10'
  }, {
    label: '¥20',
    value: '20'
  }, {
    label: '¥50',
    value: '50'
  }, {
    label: '¥100',
    value: '100'
  }];
  var hasCurrentLimit = item.daily_cost_limit_cny !== null && item.daily_cost_limit_cny !== undefined;
  var todayCost = Number(item.today_cost_cny || 0);
  var pct = hasCurrentLimit ? Math.min(100, Number(item.today_usage_pct || 0)) : 0;
  var barColor = item.today_quota_exceeded ? '#dc2626' : pct >= 80 ? '#d97706' : '#0f766e';
  var submit = function (e) {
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
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalmask",
    onMouseDown: function (e) {
      if (e.target === e.currentTarget && !busy) onClose();
    }
  }, /*#__PURE__*/React.createElement("form", {
    className: "df-admin-modal",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u8BBE\u7F6E\u6BCF\u65E5\u4ED8\u8D39\u989D\u5EA6",
    noValidate: true,
    onSubmit: submit
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalhead"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-modaltitle"
  }, "\u8BBE\u7F6E\u6BCF\u65E5\u4ED8\u8D39\u989D\u5EA6"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-admin-modalclose",
    disabled: busy,
    onClick: onClose,
    "aria-label": "\u5173\u95ED"
  }, "\xD7")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalbody"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotauser"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--admin-ink)'
    }
  }, adminUserLabel(item)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)',
      marginTop: 2
    }
  }, item.username, " \xB7 ", item.role === 'admin' ? '管理员' : '普通用户')), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)'
    }
  }, "\u4ECA\u65E5\u5DF2\u7528 / \u5F53\u524D\u4E0A\u9650"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      marginTop: 2,
      color: item.today_quota_exceeded ? '#dc2626' : 'var(--admin-ink)'
    }
  }, "\xA5", todayCost.toFixed(2), " / ", hasCurrentLimit ? '¥' + Number(item.daily_cost_limit_cny).toFixed(2) : '不限'))), hasCurrentLimit ? /*#__PURE__*/React.createElement("div", {
    style: {
      height: 5,
      borderRadius: 99,
      background: 'rgba(15,23,42,0.08)',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: pct + '%',
      height: '100%',
      background: barColor,
      borderRadius: 99
    }
  })) : null), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'block',
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--admin-ink)',
      marginBottom: 6
    }
  }, "\u6BCF\u65E5\u4ED8\u8D39\u4E0A\u9650\uFF08\u4EBA\u6C11\u5E01\uFF09"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotainputwrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-quotaprefix"
  }, "\xA5"), /*#__PURE__*/React.createElement("input", {
    className: "df-admin-quotainput",
    type: "number",
    min: "0",
    step: "0.01",
    autoFocus: true,
    disabled: busy,
    value: raw,
    placeholder: "\u7559\u7A7A\u8868\u793A\u4E0D\u9650\u5236",
    onChange: function (e) {
      setRaw(e.target.value);
      setLocalErr('');
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-quotasuffix"
  }, "\u5143 / \u5929"))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)',
      marginBottom: 6
    }
  }, "\u5FEB\u6377\u9009\u62E9"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotachips"
  }, presets.map(function (p) {
    var active = String(raw).trim() === p.value || p.value !== '' && String(raw).trim() !== '' && Number(raw) === Number(p.value);
    return /*#__PURE__*/React.createElement("button", {
      key: p.label,
      type: "button",
      disabled: busy,
      className: 'df-admin-quotachip' + (active ? ' is-active' : ''),
      onClick: function () {
        setRaw(p.value);
        setLocalErr('');
      }
    }, p.label);
  }))), localErr || serverError ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error",
    style: {
      margin: 0
    }
  }, localErr || serverError) : null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotahint"
  }, "\u2022 \u8FBE\u5230\u4E0A\u9650\u540E\u5C06\u62E6\u622A\u4ED8\u8D39\u751F\u56FE\u3001\u9AD8\u5206\u8FA8\u7387\u3001\u6269\u56FE\u3001\u5206\u5C42\u7B49\u6309\u91CF\u8BA1\u8D39\u8BF7\u6C42\u3002", /*#__PURE__*/React.createElement("br", null), "\u2022 \u514D\u8D39\u8BA2\u9605\u7EBF\u8DEF\u4E0E\u672C\u5730\u64CD\u4F5C\uFF08\u62A0\u56FE / \u653E\u5927 / \u77E2\u91CF\u5316\uFF09\u4E0D\u8BA1\u5165\u9650\u989D\uFF0C\u8D85\u989D\u540E\u4ECD\u53EF\u7EE7\u7EED\u4F7F\u7528\u3002", /*#__PURE__*/React.createElement("br", null), "\u2022 \u8BBE\u4E3A 0 \u8868\u793A\u6682\u505C\u4ED8\u8D39\u8BF7\u6C42\uFF0C\u7559\u7A7A\u8868\u793A\u4E0D\u9650\u5236\uFF1B\u6BCF\u65E5 00:00 \u81EA\u52A8\u91CD\u7F6E\u3002")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalfoot"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-admin-control",
    disabled: busy,
    onClick: onClose
  }, "\u53D6\u6D88"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "df-admin-control df-admin-primary",
    disabled: busy
  }, busy ? '保存中…' : '保存限额'))));
}
function parsePsClientIdsText(text) {
  var parts = String(text || '').replace(/\r\n/g, '\n').replace(/[，、；;]/g, ',').split(/[\n,]+/);
  var result = [];
  var seen = {};
  parts.forEach(function (p) {
    var clean = String(p || '').trim().slice(0, 128);
    if (!clean) return;
    var key = clean.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    result.push(clean);
  });
  return result;
}
function AdminPsClientsModal({
  item,
  knownClients,
  busy,
  serverError,
  onClose,
  onSave
}) {
  var initialList = Array.isArray(item && item.ps_client_ids) ? item.ps_client_ids : [];
  var [raw, setRaw] = React.useState(initialList.join('\n'));
  var [localErr, setLocalErr] = React.useState('');
  React.useEffect(function () {
    var onKey = function (e) {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [busy, onClose]);
  if (!item) return null;
  var selectedList = parsePsClientIdsText(raw);
  var selectedSet = {};
  selectedList.forEach(function (cid) {
    selectedSet[cid.toLowerCase()] = true;
  });
  var toggleClient = function (clientId) {
    if (busy) return;
    var key = String(clientId || '').trim().toLowerCase();
    if (!key) return;
    var next;
    if (selectedSet[key]) {
      next = selectedList.filter(function (c) {
        return c.toLowerCase() !== key;
      });
    } else {
      next = selectedList.concat([clientId]);
    }
    setRaw(next.join('\n'));
    setLocalErr('');
  };
  var submit = function (e) {
    if (e) e.preventDefault();
    if (busy) return;
    setLocalErr('');
    onSave(item, parsePsClientIdsText(raw));
  };
  var candidates = Array.isArray(knownClients) ? knownClients : [];
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalmask",
    onMouseDown: function (e) {
      if (e.target === e.currentTarget && !busy) onClose();
    }
  }, /*#__PURE__*/React.createElement("form", {
    className: "df-admin-modal",
    style: {
      width: 490
    },
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "\u7ED1\u5B9A Photoshop \u6269\u56FE\u8BBE\u5907",
    noValidate: true,
    onSubmit: submit
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalhead"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-modaltitle"
  }, "\u7ED1\u5B9A Photoshop \u6269\u56FE\u8BBE\u5907"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-admin-modalclose",
    disabled: busy,
    onClick: onClose,
    "aria-label": "\u5173\u95ED"
  }, "\xD7")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalbody"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotauser"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--admin-ink)'
    }
  }, adminUserLabel(item)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)',
      marginTop: 2
    }
  }, item.username, " \xB7 ", item.id)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)'
    }
  }, "\u5DF2\u7ED1\u5B9A\u8BBE\u5907 / \u7D2F\u8BA1\u6269\u56FE"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      marginTop: 2,
      color: 'var(--admin-ink)'
    }
  }, selectedList.length, " \u53F0 \xB7 ", item.total_ps_expand || 0, " \u6B21")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'block',
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--admin-ink)',
      marginBottom: 6
    }
  }, "\u8BBE\u5907\u6807\u8BC6\u5217\u8868\uFF08\u6BCF\u884C\u4E00\u4E2A\u6216\u7528\u9017\u53F7\u5206\u9694\uFF09"), /*#__PURE__*/React.createElement("textarea", {
    className: "df-admin-control",
    rows: 3,
    disabled: busy,
    value: raw,
    placeholder: "\u4F8B\u5982\uFF1Axljsh-05-010010:yc",
    onChange: function (e) {
      setRaw(e.target.value);
      setLocalErr('');
    },
    style: {
      width: '100%',
      height: 'auto',
      padding: '8px 10px',
      lineHeight: 1.55,
      resize: 'vertical',
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: 11
    }
  })), candidates.length ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--admin-muted)',
      marginBottom: 6
    }
  }, "\u8FD1\u671F\u51FA\u73B0\u8FC7\u7684 PS \u6269\u56FE\u8BBE\u5907\uFF08\u70B9\u51FB\u5FEB\u901F\u52A0\u5165 / \u79FB\u9664\uFF09"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotachips",
    style: {
      maxHeight: 150,
      overflowY: 'auto'
    }
  }, candidates.map(function (c) {
    var cid = c.client_id;
    var active = !!selectedSet[cid.toLowerCase()];
    var boundOther = c.match_source === 'explicit' && c.user_id && c.user_id !== item.id;
    var tag = '';
    if (boundOther) {
      tag = ' · 已绑:' + (c.display_name || c.username || c.user_id);
    } else if (c.match_source === 'auto' && c.user_id) {
      tag = c.user_id === item.id ? ' · 自动匹配' : ' · 自动:' + (c.display_name || c.username || c.user_id);
    }
    return /*#__PURE__*/React.createElement("button", {
      key: cid,
      type: "button",
      disabled: busy || boundOther,
      title: cid + '（共 ' + (c.count || 0) + ' 次）' + tag,
      className: 'df-admin-quotachip' + (active ? ' is-active' : ''),
      style: boundOther ? {
        opacity: 0.45,
        cursor: 'not-allowed',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: 10.5
      } : {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: 10.5
      },
      onClick: function () {
        toggleClient(cid);
      }
    }, cid, " (", c.count || 0, ")", tag);
  }))) : null, localErr || serverError ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error",
    style: {
      margin: 0
    }
  }, localErr || serverError) : null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-quotahint"
  }, "\u2022 \u652F\u6301\u5B8C\u6574\u8BBE\u5907\u6807\u8BC6\uFF08\u5982 ", /*#__PURE__*/React.createElement("span", {
    className: "df-admin-mono"
  }, "xljsh-05-010010:yc"), "\uFF09\u6216\u7CFB\u7EDF\u7528\u6237\u540D/\u4E3B\u673A\u540D\uFF0C\u5FFD\u7565\u5927\u5C0F\u5199\u3002", /*#__PURE__*/React.createElement("br", null), "\u2022 \u4FDD\u5B58\u540E\u7ACB\u5373\u751F\u6548\uFF0C\u5386\u53F2\u4E0E\u65B0\u589E PS \u6269\u56FE\u7EDF\u8BA1\uFF08\u4EFB\u52A1\u4E2D\u5FC3\u3001\u64CD\u4F5C\u65E5\u5FD7\u3001\u8FD0\u8425\u6982\u89C8\uFF09\u4F1A\u81EA\u52A8\u5F52\u5E76\u5230\u6B64\u8D26\u53F7\u3002", /*#__PURE__*/React.createElement("br", null), "\u2022 \u672A\u663E\u5F0F\u7ED1\u5B9A\u7684\u8BBE\u5907\u4F1A\u9ED8\u8BA4\u6309\u5192\u53F7\u540E\u7684\u7CFB\u7EDF\u7528\u6237\u540D\u81EA\u52A8\u5339\u914D\u767B\u5F55\u7528\u6237\u540D\u3002")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-modalfoot"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "df-admin-control",
    disabled: busy,
    onClick: onClose
  }, "\u53D6\u6D88"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "df-admin-control df-admin-primary",
    disabled: busy
  }, busy ? '保存中…' : '保存绑定'))));
}
function AdminUserManagement({
  currentUser,
  users,
  psExpandClients,
  onReload,
  showTestUsers,
  onToggleShowTest
}) {
  var [form, setForm] = React.useState({
    username: '',
    displayName: '',
    role: 'user',
    password: '',
    isTest: false,
    dailyLimit: ''
  });
  var [busy, setBusy] = React.useState(false);
  var [error, setError] = React.useState('');
  var [quotaModalUser, setQuotaModalUser] = React.useState(null);
  var [quotaModalError, setQuotaModalError] = React.useState('');
  var [psClientModalUser, setPsClientModalUser] = React.useState(null);
  var [psClientModalError, setPsClientModalError] = React.useState('');
  var createUser = function () {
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
    setBusy(true);
    setError('');
    window.API.createAdminUser(form.username.trim(), form.role, form.password.trim(), form.displayName.trim(), form.isTest, limitVal).then(function () {
      setForm({
        username: '',
        displayName: '',
        role: 'user',
        password: '',
        isTest: false,
        dailyLimit: ''
      });
      return onReload();
    }).catch(function (err) {
      setError(err.message || '创建失败');
    }).finally(function () {
      setBusy(false);
    });
  };
  var updateRole = function (item) {
    if (busy || item.id === currentUser.id) return;
    var role = item.role === 'admin' ? 'user' : 'admin';
    window.dfConfirm({
      title: '调整账号角色',
      message: '将「' + adminUserLabel(item) + '」调整为' + (role === 'admin' ? '管理员' : '普通用户') + '？'
    }).then(function (ok) {
      if (!ok) return;
      setBusy(true);
      setError('');
      window.API.updateAdminUser(item.id, {
        role: role
      }).then(onReload).catch(function (err) {
        setError(err.message || '更新失败');
      }).finally(function () {
        setBusy(false);
      });
    });
  };
  var toggleTestStatus = function (item) {
    if (busy) return;
    var nextState = !item.is_test;
    window.dfConfirm({
      title: nextState ? '标记为测试账号' : '恢复为正常账号',
      message: '将「' + adminUserLabel(item) + '」' + (nextState ? '标记为测试账号（将不计入后台统计与任务列表）' : '恢复为正常账号（将计入后台统计与任务列表）') + '？'
    }).then(function (ok) {
      if (!ok) return;
      setBusy(true);
      setError('');
      window.API.updateAdminUser(item.id, {
        is_test: nextState
      }).then(onReload).catch(function (err) {
        setError(err.message || '测试标记更新失败');
      }).finally(function () {
        setBusy(false);
      });
    });
  };
  var resetPassword = function (item) {
    if (busy) return;
    window.dfConfirm({
      title: '重置密码',
      message: '重置「' + adminUserLabel(item) + '」的密码？该用户下次登录时需要设置新密码。',
      confirmText: '重置',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      setBusy(true);
      setError('');
      window.API.resetAdminUserPassword(item.id).then(function () {
        window.dfToast('密码已重置。该用户下次登录时会设置新密码。', {
          tone: 'ok'
        });
      }).catch(function (err) {
        setError(err.message || '重置失败');
      }).finally(function () {
        setBusy(false);
      });
    });
  };
  var updateDisplayName = function (item) {
    if (busy) return;
    var nextName = window.prompt('设置后台展示的真实姓名或昵称。留空则恢复显示登录用户名。', item.display_name || '');
    if (nextName == null) return;
    setBusy(true);
    setError('');
    window.API.updateAdminUser(item.id, {
      display_name: nextName.trim()
    }).then(onReload).catch(function (err) {
      setError(err.message || '展示名称更新失败');
    }).finally(function () {
      setBusy(false);
    });
  };
  var openDailyLimitModal = function (item) {
    if (busy) return;
    setError('');
    setQuotaModalError('');
    setQuotaModalUser(item);
  };
  var saveDailyLimit = function (item, limitVal) {
    if (busy) return;
    setBusy(true);
    setError('');
    setQuotaModalError('');
    window.API.updateAdminUser(item.id, {
      daily_cost_limit_cny: limitVal
    }).then(function () {
      setQuotaModalUser(null);
      setQuotaModalError('');
      window.dfToast(limitVal == null ? '已取消「' + adminUserLabel(item) + '」的每日费用上限' : '已将「' + adminUserLabel(item) + '」的每日上限设为 ¥' + limitVal.toFixed(2), {
        tone: 'ok'
      });
      return onReload();
    }).catch(function (err) {
      var msg = err && err.message || '每日限额更新失败';
      setQuotaModalError(msg);
      setError(msg);
    }).finally(function () {
      setBusy(false);
    });
  };
  var openPsClientsModal = function (item) {
    if (busy) return;
    setError('');
    setPsClientModalError('');
    setPsClientModalUser(item);
  };
  var savePsClients = function (item, clientIds) {
    if (busy) return;
    setBusy(true);
    setError('');
    setPsClientModalError('');
    window.API.updateAdminUser(item.id, {
      ps_client_ids: clientIds
    }).then(function () {
      setPsClientModalUser(null);
      setPsClientModalError('');
      window.dfToast(clientIds.length ? '已为「' + adminUserLabel(item) + '」绑定 ' + clientIds.length + ' 台 PS 扩图设备' : '已清空「' + adminUserLabel(item) + '」的 PS 设备绑定', {
        tone: 'ok'
      });
      return onReload();
    }).catch(function (err) {
      var msg = err && err.message || 'PS 设备绑定更新失败';
      setPsClientModalError(msg);
      setError(msg);
    }).finally(function () {
      setBusy(false);
    });
  };
  var deleteUser = function (item) {
    if (busy || item.id === currentUser.id) return;
    window.dfConfirm({
      title: '删除用户',
      message: '删除用户「' + adminUserLabel(item) + '」？该操作不会删除其历史任务。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      setBusy(true);
      setError('');
      window.API.deleteAdminUser(item.id).then(onReload).catch(function (err) {
        setError(err.message || '删除失败');
      }).finally(function () {
        setBusy(false);
      });
    });
  };
  var unmappedPsClients = (psExpandClients || []).filter(function (c) {
    return !c.mapped;
  });
  return /*#__PURE__*/React.createElement("div", null, error ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error"
  }, error) : null, unmappedPsClients.length ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-alert",
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-alertdot"
  }), /*#__PURE__*/React.createElement("span", null, "\u53D1\u73B0 ", unmappedPsClients.length, " \u53F0\u672A\u5339\u914D\u9879\u76EE\u8D26\u53F7\u7684 PS \u6269\u56FE\u8BBE\u5907\uFF1A", /*#__PURE__*/React.createElement("strong", {
    className: "df-admin-mono",
    style: {
      marginLeft: 4
    }
  }, unmappedPsClients.map(function (c) {
    return c.client_id + ' (' + c.count + '次)';
  }).join('、')), "\uFF0C\u53EF\u5728\u4E0B\u65B9\u5BF9\u5E94\u6210\u5458\u884C\u70B9\u51FB\u300CPS \u8BBE\u5907\u300D\u5B8C\u6210\u7ED1\u5B9A\u3002")) : null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-cardhead"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardtitle"
  }, "\u8D26\u53F7\u4E0E\u6743\u9650"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '14px'
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '5px',
      fontSize: 11,
      color: 'var(--admin-muted)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!showTestUsers,
    onChange: function (e) {
      if (onToggleShowTest) onToggleShowTest(e.target.checked);
    }
  }), "\u663E\u793A\u6D4B\u8BD5\u8D26\u53F7"), /*#__PURE__*/React.createElement("span", {
    className: "df-admin-cardmeta"
  }, users.length, " \u4E2A\u8D26\u53F7"))), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-form"
  }, /*#__PURE__*/React.createElement("input", {
    className: "df-admin-control",
    value: form.username,
    placeholder: "\u767B\u5F55\u7528\u6237\u540D",
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        username: e.target.value
      }));
    }
  }), /*#__PURE__*/React.createElement("input", {
    className: "df-admin-control",
    value: form.displayName,
    placeholder: "\u771F\u5B9E\u59D3\u540D / \u6635\u79F0\uFF08\u53EF\u9009\uFF09",
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        displayName: e.target.value
      }));
    }
  }), /*#__PURE__*/React.createElement("input", {
    className: "df-admin-control",
    type: "password",
    value: form.password,
    placeholder: "\u521D\u59CB\u5BC6\u7801",
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        password: e.target.value
      }));
    }
  }), /*#__PURE__*/React.createElement("select", {
    className: "df-admin-control",
    value: form.role,
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        role: e.target.value
      }));
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: "user"
  }, "\u666E\u901A\u7528\u6237"), /*#__PURE__*/React.createElement("option", {
    value: "admin"
  }, "\u7BA1\u7406\u5458")), /*#__PURE__*/React.createElement("input", {
    className: "df-admin-control",
    type: "number",
    min: "0",
    step: "0.01",
    value: form.dailyLimit,
    placeholder: "\u6BCF\u65E5\u9650\u989D(\u5143\uFF0C\u7A7A=\u4E0D\u9650)",
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        dailyLimit: e.target.value
      }));
    }
  }), /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '5px',
      fontSize: 11,
      color: 'var(--admin-muted)',
      cursor: 'pointer',
      whiteSpace: 'nowrap'
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: form.isTest,
    onChange: function (e) {
      setForm(Object.assign({}, form, {
        isTest: e.target.checked
      }));
    }
  }), "\u6D4B\u8BD5\u8D26\u53F7\uFF08\u4E0D\u5165\u7EDF\u8BA1\uFF09"), /*#__PURE__*/React.createElement("button", {
    className: "df-admin-control df-admin-primary",
    disabled: busy,
    onClick: createUser
  }, "\u65B0\u589E\u8D26\u53F7")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-tablewrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "df-admin-table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u5C55\u793A\u540D\u79F0"), /*#__PURE__*/React.createElement("th", null, "\u89D2\u8272 / \u6807\u8BB0"), /*#__PURE__*/React.createElement("th", null, "\u4ECA\u65E5\u7528\u91CF / \u6BCF\u65E5\u9650\u989D"), /*#__PURE__*/React.createElement("th", null, "\u4EFB\u52A1"), /*#__PURE__*/React.createElement("th", null, "AI \u751F\u56FE"), /*#__PURE__*/React.createElement("th", null, "PS \u6269\u56FE"), /*#__PURE__*/React.createElement("th", null, "\u6700\u8FD1\u6D3B\u52A8"), /*#__PURE__*/React.createElement("th", null, "\u52A0\u5165\u65F6\u95F4"), /*#__PURE__*/React.createElement("th", null, "\u64CD\u4F5C"))), /*#__PURE__*/React.createElement("tbody", null, users.map(function (item) {
    var isSelf = item.id === currentUser.id;
    var hasLimit = item.daily_cost_limit_cny !== null && item.daily_cost_limit_cny !== undefined;
    var todayCost = Number(item.today_cost_cny || 0);
    var limitVal = hasLimit ? Number(item.daily_cost_limit_cny) : null;
    var exceeded = !!item.today_quota_exceeded;
    var pct = hasLimit ? Math.min(100, Number(item.today_usage_pct || 0)) : 0;
    var barColor = exceeded ? '#dc2626' : pct >= 80 ? '#d97706' : '#0f766e';
    var boundClients = Array.isArray(item.ps_client_ids) ? item.ps_client_ids : [];
    return /*#__PURE__*/React.createElement("tr", {
      key: item.id
    }, /*#__PURE__*/React.createElement("td", {
      className: "df-admin-useridentity"
    }, /*#__PURE__*/React.createElement("strong", null, adminUserLabel(item), isSelf ? ' · 当前' : ''), /*#__PURE__*/React.createElement("span", null, item.username, " \xB7 ", item.id), boundClients.length ? /*#__PURE__*/React.createElement("span", {
      style: {
        color: '#0f766e'
      },
      title: '已绑定 PS 设备：' + boundClients.join(', ')
    }, "PS: ", boundClients.join(', ')) : null), /*#__PURE__*/React.createElement("td", null, item.role === 'admin' ? '管理员' : '普通用户', item.is_test ? /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: '6px',
        color: '#d97706',
        background: '#fef3c7',
        padding: '1px 5px',
        borderRadius: '3px',
        fontSize: 11,
        fontWeight: 600
      }
    }, "\u6D4B\u8BD5") : null), /*#__PURE__*/React.createElement("td", {
      className: "df-admin-nowrap"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: 12
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 600,
        color: exceeded ? '#dc2626' : 'var(--admin-ink)'
      }
    }, "\xA5", todayCost.toFixed(2)), /*#__PURE__*/React.createElement("span", {
      style: {
        color: 'var(--admin-muted)'
      }
    }, "/ ", hasLimit ? '¥' + limitVal.toFixed(2) : '不限'), exceeded ? /*#__PURE__*/React.createElement("span", {
      style: {
        color: '#dc2626',
        background: '#fee2e2',
        padding: '1px 5px',
        borderRadius: '3px',
        fontSize: 10,
        fontWeight: 600
      }
    }, "\u5DF2\u8D85\u9650") : null), hasLimit ? /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 4,
        width: 108,
        height: 4,
        borderRadius: 99,
        background: 'rgba(15,23,42,0.08)',
        overflow: 'hidden'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: pct + '%',
        height: '100%',
        background: barColor,
        borderRadius: 99
      }
    })) : null), /*#__PURE__*/React.createElement("td", null, item.total_jobs || 0), /*#__PURE__*/React.createElement("td", null, item.total_ai_images || 0), /*#__PURE__*/React.createElement("td", null, item.total_ps_expand || 0), /*#__PURE__*/React.createElement("td", {
      className: "df-admin-muted df-admin-nowrap"
    }, item.last_action ? adminActionMeta(item.last_action.action)[0] + ' · ' + adminFormatTime(item.last_action.created_at) : '-'), /*#__PURE__*/React.createElement("td", {
      className: "df-admin-muted df-admin-nowrap"
    }, adminFormatTime(item.created_at)), /*#__PURE__*/React.createElement("td", {
      className: "df-admin-actions"
    }, /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: busy,
      onClick: function () {
        openPsClientsModal(item);
      }
    }, "PS \u8BBE\u5907"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: busy,
      onClick: function () {
        openDailyLimitModal(item);
      }
    }, "\u8BBE\u9650\u989D"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: busy,
      onClick: function () {
        updateDisplayName(item);
      }
    }, "\u7F16\u8F91\u540D\u79F0"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: isSelf || busy,
      onClick: function () {
        toggleTestStatus(item);
      }
    }, item.is_test ? '设为正常' : '设为测试'), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: isSelf || busy,
      onClick: function () {
        updateRole(item);
      }
    }, "\u5207\u89D2\u8272"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton",
      disabled: busy,
      onClick: function () {
        resetPassword(item);
      }
    }, "\u91CD\u7F6E\u5BC6\u7801"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-linkbutton df-admin-dangerbutton",
      disabled: isSelf || busy,
      onClick: function () {
        deleteUser(item);
      }
    }, "\u5220\u9664")));
  }))))), quotaModalUser ? /*#__PURE__*/React.createElement(AdminQuotaModal, {
    item: quotaModalUser,
    busy: busy,
    serverError: quotaModalError,
    onClose: function () {
      setQuotaModalUser(null);
      setQuotaModalError('');
    },
    onSave: saveDailyLimit
  }) : null, psClientModalUser ? /*#__PURE__*/React.createElement(AdminPsClientsModal, {
    item: psClientModalUser,
    knownClients: psExpandClients,
    busy: busy,
    serverError: psClientModalError,
    onClose: function () {
      setPsClientModalUser(null);
      setPsClientModalError('');
    },
    onSave: savePsClients
  }) : null);
}
function AdminReferenceImage({
  image,
  index
}) {
  var [failed, setFailed] = React.useState(false);
  var label = image.label || '参考图 ' + (index + 1);
  return /*#__PURE__*/React.createElement("a", {
    className: "df-admin-reference",
    href: image.url,
    target: "_blank",
    rel: "noreferrer",
    title: label + (image.name ? ' · ' + image.name : '') + '（查看原图）'
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-referencepreview"
  }, failed ? /*#__PURE__*/React.createElement("span", null, "\u56FE\u7247\u6682\u4E0D\u53EF\u7528") : /*#__PURE__*/React.createElement("img", {
    src: image.url,
    alt: label,
    loading: "lazy",
    onError: function () {
      setFailed(true);
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-referencename"
  }, label), image.name ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-referencename df-admin-faint"
  }, image.name) : null);
}
function AdminTaskDrawer({
  task,
  detail,
  loading,
  error,
  onClose
}) {
  if (!task) return null;
  var data = detail || task;
  var request = data.request || {};
  var prompts = data.prompts || {};
  var result = data.result || {};
  var referenceCount = data.reference_count;
  if (referenceCount == null && data.has_reference) referenceCount = '已使用，历史数量未记录';
  if (referenceCount == null) referenceCount = 0;
  var duration = Number(data.updated_at || data.created_at || 0) - Number(data.created_at || 0);
  var promptEntries = [['用户原始 Prompt', prompts.original], ['模型最终 Prompt', prompts.resolved], ['实际提交 Prompt', prompts.submitted]].filter(function (entry) {
    return adminHasContent(entry[1]);
  });
  var referenceNames = Array.isArray(request.reference_names) ? request.reference_names : [];
  var referenceImages = Array.isArray(request.reference_images) ? request.reference_images : [];
  var resultUrl = result.image_url || data.image_url || '';
  var canPreviewResult = adminCanPreviewImage(resultUrl);
  var penpotUrl = data.penpot_edit_url || result.penpot_edit_url || '';
  var hasResultActions = !!resultUrl && !canPreviewResult || !!penpotUrl;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawerbackdrop",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("aside", {
    className: "df-admin-drawer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawerhead"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawertitle"
  }, "\u4EFB\u52A1\u8BE6\u60C5"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-cardmeta"
  }, ADMIN_TASK_TYPES[task.task_type] || task.task_type)), /*#__PURE__*/React.createElement("button", {
    className: "df-admin-control df-admin-drawerclose",
    "aria-label": "\u5173\u95ED\u4EFB\u52A1\u8BE6\u60C5",
    title: "\u5173\u95ED",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 14
  }))), /*#__PURE__*/React.createElement("dl", {
    className: "df-admin-detailgrid"
  }, /*#__PURE__*/React.createElement("dt", null, "\u4EFB\u52A1 ID"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, data.id), /*#__PURE__*/React.createElement("dt", null, "\u72B6\u6001"), /*#__PURE__*/React.createElement("dd", null, /*#__PURE__*/React.createElement(AdminStatusBadge, {
    status: data.status
  })), /*#__PURE__*/React.createElement("dt", null, "\u7528\u6237"), /*#__PURE__*/React.createElement("dd", null, adminUserLabel(data), " ", /*#__PURE__*/React.createElement("span", {
    className: "df-admin-faint"
  }, "\xB7 ", data.user_id || '-')), /*#__PURE__*/React.createElement("dt", null, "\u521B\u5EFA\u65F6\u95F4"), /*#__PURE__*/React.createElement("dd", null, adminFormatTime(data.created_at, true)), /*#__PURE__*/React.createElement("dt", null, "\u6700\u540E\u66F4\u65B0"), /*#__PURE__*/React.createElement("dd", null, adminFormatTime(data.updated_at || data.created_at, true)), /*#__PURE__*/React.createElement("dt", null, "\u8FD0\u884C\u8017\u65F6"), /*#__PURE__*/React.createElement("dd", null, Number(data.duration_ms || 0) > 0 ? (Number(data.duration_ms) / 1000).toFixed(1) + ' 秒' : duration > 0 ? adminFormatAge(duration) : '-')), loading ? /*#__PURE__*/React.createElement(AdminEmpty, {
    text: "\u6B63\u5728\u8BFB\u53D6\u5B8C\u6574\u4EFB\u52A1\u5FEB\u7167\u2026"
  }) : null, error ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error"
  }, error) : null, !loading && !error ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u6267\u884C\u914D\u7F6E"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcards"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "\u6E20\u9053"), /*#__PURE__*/React.createElement("strong", null, adminProviderLabel(data.provider || request.provider))), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "\u6A21\u578B"), /*#__PURE__*/React.createElement("strong", null, data.model || request.model || '-')), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "\u5C3A\u5BF8 / \u6E05\u6670\u5EA6"), /*#__PURE__*/React.createElement("strong", null, [data.size || request.size, data.resolution || request.resolution].filter(Boolean).join(' · ') || '-')), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "\u53C2\u8003\u56FE"), /*#__PURE__*/React.createElement("strong", null, referenceCount ? referenceCount + (typeof referenceCount === 'number' ? ' 张' : '') : '未使用')), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "\u6279\u6B21"), /*#__PURE__*/React.createElement("strong", null, request.batch_count ? Number(request.batch_index || 0) + 1 + ' / ' + request.batch_count : '-')), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailcard"
  }, /*#__PURE__*/React.createElement("span", null, "Skill"), /*#__PURE__*/React.createElement("strong", null, request.skill || '-')))), promptEntries.length ? /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "Prompt \u94FE\u8DEF"), promptEntries.map(function (entry) {
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-prompt",
      key: entry[0]
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-promptlabel"
    }, entry[0]), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-prompttext"
    }, adminPromptText(entry[1])));
  }), adminHasContent(prompts.trace) ? /*#__PURE__*/React.createElement("details", {
    className: "df-admin-raw"
  }, /*#__PURE__*/React.createElement("summary", null, "\u67E5\u770B Prompt \u89C4\u5212\u8FC7\u7A0B"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-code"
  }, adminJsonText(prompts.trace))) : null) : null, data.has_reference || referenceNames.length || referenceImages.length ? /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u53C2\u8003\u56FE\u4FE1\u606F"), /*#__PURE__*/React.createElement("dl", {
    className: "df-admin-detailgrid",
    style: {
      paddingTop: 0
    }
  }, /*#__PURE__*/React.createElement("dt", null, "\u624B\u52A8\u9644\u52A0"), /*#__PURE__*/React.createElement("dd", null, request.manual_reference_count == null ? '历史数据未记录' : request.manual_reference_count + ' 张'), /*#__PURE__*/React.createElement("dt", null, "\u4E0A\u4E0B\u6587\u7EE7\u627F"), /*#__PURE__*/React.createElement("dd", null, request.context_reference_count == null ? '历史数据未记录' : request.context_reference_count + ' 张'), /*#__PURE__*/React.createElement("dt", null, "\u6587\u4EF6"), /*#__PURE__*/React.createElement("dd", null, referenceNames.length ? referenceNames.join('、') : '历史数据未记录')), referenceImages.length ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-references"
  }, referenceImages.map(function (image, index) {
    return /*#__PURE__*/React.createElement(AdminReferenceImage, {
      image: image,
      index: index,
      key: data.id + image.url
    });
  })) : /*#__PURE__*/React.createElement("div", {
    className: "df-admin-faint"
  }, "\u6B64\u5386\u53F2\u4EFB\u52A1\u672A\u4FDD\u7559\u53EF\u67E5\u770B\u7684\u53C2\u8003\u56FE")) : null, data.task_type === 'ps_expand' ? /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u6269\u56FE\u6267\u884C\u8BE6\u60C5"), /*#__PURE__*/React.createElement("dl", {
    className: "df-admin-detailgrid",
    style: {
      paddingTop: 0
    }
  }, request.client_id ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("dt", null, "\u6765\u6E90\u8BBE\u5907"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, request.client_id)) : null, /*#__PURE__*/React.createElement("dt", null, "\u539F\u59CB\u72B6\u6001"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, data.raw_status || result.raw_status || data.status || '-'), /*#__PURE__*/React.createElement("dt", null, "\u6267\u884C\u8282\u70B9"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, request.worker_id || result.worker_id || '-'), /*#__PURE__*/React.createElement("dt", null, "\u53D8\u4F53\u4EA7\u51FA"), /*#__PURE__*/React.createElement("dd", null, (result.outputs_count != null ? result.outputs_count : '-') + ' / ' + (result.requested_variants != null ? result.requested_variants : '-') + ' 张' + (result.variants_complete === false ? '（不完整）' : '')), request.client_request_id ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("dt", null, "\u8BF7\u6C42 ID"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, request.client_request_id)) : null, result.variant_warning ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("dt", null, "\u53D8\u4F53\u63D0\u793A"), /*#__PURE__*/React.createElement("dd", null, result.variant_warning)) : null)) : null, /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u7ED3\u679C\u4E0E\u8BCA\u65AD"), canPreviewResult ? /*#__PURE__*/React.createElement("img", {
    className: "df-admin-resultimage",
    src: resultUrl,
    alt: "\u4EFB\u52A1\u7ED3\u679C"
  }) : null, hasResultActions ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailactions"
  }, resultUrl && !canPreviewResult ? /*#__PURE__*/React.createElement("a", {
    className: "df-admin-control",
    href: resultUrl,
    target: "_blank",
    rel: "noreferrer"
  }, "\u6253\u5F00\u7ED3\u679C") : null, penpotUrl ? /*#__PURE__*/React.createElement("a", {
    className: "df-admin-control",
    href: penpotUrl,
    target: "_blank",
    rel: "noreferrer"
  }, "\u6253\u5F00 Penpot") : null) : null, data.error ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-code"
  }, data.error) : null, data.progress_log && data.progress_log.length ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-code"
  }, adminJsonText(data.progress_log)) : null, /*#__PURE__*/React.createElement("details", {
    className: "df-admin-raw"
  }, /*#__PURE__*/React.createElement("summary", null, "\u67E5\u770B\u5B8C\u6574\u8BF7\u6C42\u4E0E\u843D\u5E93\u5FEB\u7167"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-code"
  }, adminJsonText(data))))) : null));
}
function adminFormatBytes(value) {
  var bytes = Number(value || 0);
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}
function AdminSkillDrawer({
  skill,
  detail,
  loading,
  error,
  onClose,
  onShowTasks
}) {
  if (!skill) return null;
  var usage = skill.usage || {};
  var manifest = detail && detail.manifest || {};
  var warnings = manifest.warnings || skill.warnings || [];
  var skipped = manifest.skipped_files || skill.skipped_files || [];
  var files = detail && detail.files || [];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawerbackdrop",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("aside", {
    className: "df-admin-drawer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawerhead"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-drawertitle"
  }, skill.title || skill.name), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-cardmeta"
  }, "\u7528\u6237\u6280\u80FD")), /*#__PURE__*/React.createElement("button", {
    className: "df-admin-control df-admin-drawerclose",
    "aria-label": "\u5173\u95ED\u6280\u80FD\u8BE6\u60C5",
    title: "\u5173\u95ED",
    onClick: onClose
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 14
  }))), /*#__PURE__*/React.createElement("dl", {
    className: "df-admin-detailgrid"
  }, /*#__PURE__*/React.createElement("dt", null, "\u4E0A\u4F20\u7528\u6237"), /*#__PURE__*/React.createElement("dd", null, adminUserLabel(skill), " ", /*#__PURE__*/React.createElement("span", {
    className: "df-admin-faint"
  }, "\xB7 ", skill.user_id)), /*#__PURE__*/React.createElement("dt", null, "\u6280\u80FD\u6807\u8BC6"), /*#__PURE__*/React.createElement("dd", {
    className: "df-admin-mono"
  }, skill.name), /*#__PURE__*/React.createElement("dt", null, "\u63CF\u8FF0"), /*#__PURE__*/React.createElement("dd", null, skill.description || '-'), /*#__PURE__*/React.createElement("dt", null, "\u539F\u59CB\u6587\u4EF6"), /*#__PURE__*/React.createElement("dd", null, skill.original_filename || '-'), /*#__PURE__*/React.createElement("dt", null, "\u4E0A\u4F20\u65F6\u95F4"), /*#__PURE__*/React.createElement("dd", null, adminFormatTime(skill.uploaded_at, true)), /*#__PURE__*/React.createElement("dt", null, "\u4F7F\u7528\u60C5\u51B5"), /*#__PURE__*/React.createElement("dd", null, "\u5171 ", usage.total || 0, " \u6B21 \xB7 \u5931\u8D25 ", usage.failed || 0, " \u6B21", usage.last_used_at ? ' · 最近 ' + adminFormatTime(usage.last_used_at, true) : '', usage.total ? /*#__PURE__*/React.createElement("button", {
    className: "df-admin-linkbutton",
    style: {
      marginLeft: 8
    },
    onClick: function () {
      onShowTasks(skill);
    }
  }, "\u67E5\u770B\u76F8\u5173\u4EFB\u52A1 \u2192") : null)), warnings.length || skipped.length ? /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u4E0A\u4F20\u65F6\u7684\u63D0\u793A"), warnings.map(function (text, index) {
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-faint",
      key: index,
      style: {
        lineHeight: 1.8
      }
    }, "\xB7 ", text);
  }), skipped.length ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-code"
  }, '已跳过的文件：\n' + skipped.join('\n')) : null) : null, /*#__PURE__*/React.createElement("section", {
    className: "df-admin-detailsection"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-detailtitle"
  }, "\u6587\u4EF6\u5185\u5BB9\uFF08", skill.file_count, " \u4E2A \xB7 ", adminFormatBytes(skill.total_bytes), "\uFF09"), loading ? /*#__PURE__*/React.createElement(AdminEmpty, {
    text: "\u6B63\u5728\u8BFB\u53D6\u6280\u80FD\u6587\u4EF6\u2026"
  }) : null, error ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error"
  }, error) : null, files.map(function (file) {
    return /*#__PURE__*/React.createElement("details", {
      className: "df-admin-raw",
      key: file.path,
      open: file.path === 'SKILL.md'
    }, /*#__PURE__*/React.createElement("summary", null, file.path, " ", /*#__PURE__*/React.createElement("span", {
      className: "df-admin-faint"
    }, "\xB7 ", adminFormatBytes(file.size))), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-code"
    }, file.content));
  }))));
}
function AdminPage({
  user,
  onBack
}) {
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
  var [taskFilters, setTaskFilters] = React.useState({
    search: '',
    taskType: '',
    status: '',
    userId: '',
    provider: '',
    reference: '',
    skill: '',
    source: ''
  });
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
  var [operationFilters, setOperationFilters] = React.useState({
    action: '',
    userId: ''
  });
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
    includeTest: false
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
    note: ''
  });
  var loadUsers = React.useCallback(function (includeTest) {
    var queryInclude = includeTest !== undefined ? includeTest : showTestUsers;
    return window.API.getAdminUsers(queryInclude).then(function (data) {
      setUsers(data.users || []);
      setPsExpandClients(data.ps_expand_clients || []);
      return data.users || [];
    });
  }, [showTestUsers]);
  var handleToggleShowTestUsers = function (nextVal) {
    setShowTestUsers(nextVal);
    loadUsers(nextVal);
  };
  var loadOverview = React.useCallback(function (silent) {
    if (!silent) setLoading(true);
    setError('');
    return Promise.all([window.API.getAdminOverview(rangeHours), silent ? Promise.resolve(null) : window.API.fetchDeepHealth().catch(function () {
      return null;
    })]).then(function (result) {
      setOverview(result[0]);
      if (result[1]) setHealth(result[1]);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '运营数据加载失败');
    }).finally(function () {
      if (!silent) setLoading(false);
    });
  }, [rangeHours]);
  var loadServiceProbes = React.useCallback(function () {
    return window.API.getAdminServiceProbes('sub2api', 48).then(function (data) {
      setServiceProbes(data.probes || []);
    }).catch(function (err) {
      setError(err.message || '服务探测记录加载失败');
    });
  }, []);
  var loadTasks = React.useCallback(function () {
    setLoading(true);
    setError('');
    return window.API.getAdminTasks({
      limit: 50,
      offset: taskOffset,
      search: taskFilters.search,
      taskType: taskFilters.taskType,
      status: taskFilters.status,
      userId: taskFilters.userId,
      provider: taskFilters.provider,
      reference: taskFilters.reference,
      skill: taskFilters.skill,
      source: taskFilters.source
    }).then(function (data) {
      setTasks(data.tasks || []);
      setTaskTotal(data.total || 0);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '任务加载失败');
    }).finally(function () {
      setLoading(false);
    });
  }, [taskOffset, taskFilters]);
  var loadOperations = React.useCallback(function () {
    setLoading(true);
    setError('');
    return window.API.getAdminOperations(100, operationOffset, operationFilters.action, operationFilters.userId).then(function (data) {
      setOperations(data.operations || []);
      setOperationTotal(data.total || 0);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '审计日志加载失败');
    }).finally(function () {
      setLoading(false);
    });
  }, [operationOffset, operationFilters]);
  React.useEffect(function () {
    loadUsers().catch(function () {});
  }, [loadUsers]);
  React.useEffect(function () {
    if (view === 'overview' || view === 'services') loadOverview(false);
  }, [view, loadOverview]);
  React.useEffect(function () {
    if (view === 'services') loadServiceProbes();
  }, [view, loadServiceProbes]);
  React.useEffect(function () {
    if (view !== 'tasks') return;
    setLoading(true); // 防抖等待期间也显示加载中，不先闪出“没有匹配的任务”
    var timer = window.setTimeout(loadTasks, 220);
    return function () {
      window.clearTimeout(timer);
    };
  }, [view, loadTasks]);
  React.useEffect(function () {
    if (view === 'audit') loadOperations();
  }, [view, loadOperations]);
  var loadSkills = React.useCallback(function () {
    setLoading(true);
    setError('');
    return window.API.getAdminSkills().then(function (data) {
      setSkills(data.skills || []);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '用户技能加载失败');
    }).finally(function () {
      setLoading(false);
    });
  }, []);
  React.useEffect(function () {
    if (view === 'skills') loadSkills();
  }, [view, loadSkills]);
  var loadMemories = React.useCallback(function () {
    setLoading(true);
    setError('');
    return window.API.getAdminMemories().then(function (data) {
      var rows = [];
      (data.users || []).forEach(function (group) {
        (group.memories || []).forEach(function (m) {
          rows.push(Object.assign({
            user_id: group.user_id,
            username: group.username
          }, m));
        });
      });
      rows.sort(function (a, b) {
        return (b.updated_at || 0) - (a.updated_at || 0);
      });
      setMemories(rows);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '用户记忆加载失败');
    }).finally(function () {
      setLoading(false);
    });
  }, []);
  React.useEffect(function () {
    if (view === 'memories') loadMemories();
  }, [view, loadMemories]);
  var loadCostCenter = React.useCallback(function () {
    setLoading(true);
    setError('');
    return window.API.getAdminCostCenter({
      hours: costFilters.hours,
      granularity: costFilters.granularity,
      userId: costFilters.userId,
      model: costFilters.model,
      category: costFilters.category,
      includeTest: costFilters.includeTest,
      costMode: costFilters.costMode
    }).then(function (data) {
      setCostCenter(data);
      setUpdatedAt(Date.now());
    }).catch(function (err) {
      setError(err.message || '成本中心数据加载失败');
    }).finally(function () {
      setLoading(false);
    });
  }, [costFilters.hours, costFilters.granularity, costFilters.userId, costFilters.model, costFilters.category, costFilters.includeTest, costFilters.costMode]);
  React.useEffect(function () {
    if (view === 'cost') loadCostCenter();
  }, [view, loadCostCenter]);
  var loadCostPricing = React.useCallback(function () {
    return window.API.getAdminCostPricing().then(function (data) {
      var list = data.items || [];
      setPricingItems(list);
      var edits = {};
      list.forEach(function (it) {
        var k = it.category + ':' + it.model_key;
        var p1 = it.price_1k != null ? it.price_1k : it.unit_price != null ? it.unit_price : 0.04;
        edits[k] = {
          price_1k: String(p1),
          price_1_5k: String(it.price_1_5k != null ? it.price_1_5k : Number((p1 * 1.25).toFixed(4))),
          price_2k: String(it.price_2k != null ? it.price_2k : Number((p1 * 1.5).toFixed(4))),
          price_4k: String(it.price_4k != null ? it.price_4k : Number((p1 * 2.0).toFixed(4))),
          price_8k: it.price_8k != null ? String(it.price_8k) : '',
          input_per_1m: it.input_per_1m != null ? String(it.input_per_1m) : '1.0',
          output_per_1m: it.output_per_1m != null ? String(it.output_per_1m) : '4.0',
          note: it.note || ''
        };
      });
      setPricingEdits(edits);
    }).catch(function (err) {
      setError(err.message || '模型价格列表加载失败');
    });
  }, []);
  React.useEffect(function () {
    if (view === 'cost' && pricingOpen) loadCostPricing();
  }, [view, pricingOpen, loadCostPricing]);
  var handleSavePricing = function (item) {
    var k = item.category + ':' + item.model_key;
    var draft = pricingEdits[k] || {};
    setPricingSavingKey(k);
    setPricingNotice('');
    setError('');
    var payload = {
      category: item.category,
      model_key: item.model_key,
      note: draft.note || '',
      sync_history: true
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
    return window.API.saveAdminCostPricing(payload).then(function (res) {
      setPricingNotice('已保存「' + item.model_key + '」单价，并同步重算 ' + (res.synced_count || 0) + ' 条非上游直出历史记录');
      return Promise.all([loadCostPricing(), loadCostCenter()]);
    }).catch(function (err) {
      setError(err.message || '保存模型价格失败');
    }).finally(function () {
      setPricingSavingKey('');
    });
  };
  var handleAddNewPricing = function (e) {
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
      sync_history: true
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
    return window.API.saveAdminCostPricing(payload).then(function (res) {
      setPricingNotice('已新增并保存「' + payload.model_key + '」单价，同步更新 ' + (res.synced_count || 0) + ' 条历史记录');
      setNewPricing(Object.assign({}, newPricing, {
        model_key: '',
        note: ''
      }));
      return Promise.all([loadCostPricing(), loadCostCenter()]);
    }).catch(function (err) {
      setError(err.message || '新增模型价格失败');
    }).finally(function () {
      setPricingSavingKey('');
    });
  };
  React.useEffect(function () {
    if (!selectedSkill) {
      setSkillDetail(null);
      setSkillDetailError('');
      return;
    }
    var cancelled = false;
    setSkillDetail(null);
    setSkillDetailError('');
    setSkillDetailLoading(true);
    window.API.getAdminSkillDetail(selectedSkill.user_id, selectedSkill.name).then(function (data) {
      if (!cancelled) setSkillDetail(data.skill || null);
    }).catch(function (err) {
      if (!cancelled) setSkillDetailError(err.message || '技能详情加载失败');
    }).finally(function () {
      if (!cancelled) setSkillDetailLoading(false);
    });
    return function () {
      cancelled = true;
    };
  }, [selectedSkill]);

  // 详情抽屉支持 Esc 关闭
  React.useEffect(function () {
    if (!selectedTask && !selectedSkill) return;
    var onKey = function (e) {
      if (e.key !== 'Escape') return;
      setSelectedTask(null);
      setSelectedSkill(null);
    };
    window.addEventListener('keydown', onKey);
    return function () {
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedTask, selectedSkill]);
  React.useEffect(function () {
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
    window.API.getAdminTaskDetail(selectedTask.task_type, selectedTask.id).then(function (data) {
      if (!cancelled) setTaskDetail(data.task || null);
    }).catch(function (err) {
      if (!cancelled) setTaskDetailError(err.message || '任务详情加载失败');
    }).finally(function () {
      if (!cancelled) setTaskDetailLoading(false);
    });
    return function () {
      cancelled = true;
    };
  }, [selectedTask]);
  React.useEffect(function () {
    if (view !== 'overview') return;
    var timer = window.setInterval(function () {
      loadOverview(true);
    }, 30000);
    return function () {
      window.clearInterval(timer);
    };
  }, [view, loadOverview]);
  var setTaskFilter = function (key, value) {
    setTaskOffset(0);
    setTaskFilters(function (prev) {
      return Object.assign({}, prev, {
        [key]: value
      });
    });
  };
  var navItems = [['overview', '运营总览', I.grid], ['cost', '成本中心', I.zap], ['tasks', '任务中心', I.layers], ['services', '服务状态', I.zap], ['users', '用户权限', I.user], ['skills', '用户技能', I.wand], ['memories', '用户记忆', I.bookmark], ['audit', '审计日志', I.file]];
  var viewTitles = {
    overview: ['运营总览', '任务健康、异常和使用趋势'],
    cost: ['成本中心', '按成员、时间与模型维度统计调用与费用'],
    tasks: ['任务中心', '跨业务查询所有持久化任务'],
    services: ['服务状态', '本机资源与外部依赖连通性'],
    users: ['用户权限', '账号、角色和使用情况'],
    skills: ['用户技能', '用户上传的技能、使用情况和原始内容'],
    memories: ['用户记忆', 'Agent 为每个用户记下的长期偏好和信息'],
    audit: ['审计日志', '关键操作与请求上下文']
  };
  var doRefresh = function () {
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
  var currentAdminUser = users.find(function (item) {
    return item.id === (user && user.id);
  }) || user || {};
  var successRate = summary.success_rate == null ? '-' : summary.success_rate + '%';
  var volumeFoot = summary.volume_change == null ? '上一周期暂无可比数据' : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("strong", null, summary.volume_change >= 0 ? '+' : '', summary.volume_change, "%"), " \u8F83\u4E0A\u4E00\u5468\u671F\u540C\u65F6\u6BB5");
  var successFoot = summary.success_rate_change == null ? '仅统计已结束任务' : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("strong", null, summary.success_rate_change >= 0 ? '+' : '', summary.success_rate_change, "pp"), " \u8F83\u4E0A\u4E00\u5468\u671F\u540C\u65F6\u6BB5");
  var aiProvider = health && health.ai_provider || {};
  var apimartProvider = aiProvider.apimart || aiProvider;
  var services = [{
    name: 'XLJ Studio 后端',
    desc: 'FastAPI 应用',
    connected: !!(health && health.status === 'ok'),
    detail: health && health.version,
    icon: /*#__PURE__*/React.createElement(I.logo, {
      size: 13,
      style: {
        width: 20,
        height: 20
      }
    })
  }, {
    name: 'Penpot',
    desc: '模板与合成引擎',
    connected: !!(health && health.penpot && health.penpot.connected),
    detail: health && health.penpot && health.penpot.url,
    icon: /*#__PURE__*/React.createElement(I.layers, {
      size: 15
    })
  }, {
    name: '产品素材库',
    desc: '本地产品图资源',
    connected: !!(health && health.library && health.library.connected),
    detail: health && health.library && (health.library.folders || []).length + ' 个目录 · ' + health.library.path,
    icon: /*#__PURE__*/React.createElement(I.folder, {
      size: 15
    })
  }, {
    name: '默认生图线路',
    desc: 'APIMart',
    connected: !!apimartProvider.connected,
    configured: !!apimartProvider.configured,
    detail: apimartProvider.message || apimartProvider.url,
    icon: /*#__PURE__*/React.createElement(I.image, {
      size: 15
    })
  }, {
    name: '订阅生图线路',
    desc: 'CLIProxyAPI · 每小时生图探测',
    connected: !!(aiProvider.sub2api && aiProvider.sub2api.connected),
    configured: !!(aiProvider.sub2api && aiProvider.sub2api.configured),
    probing: !!(aiProvider.sub2api && aiProvider.sub2api.last_probe && aiProvider.sub2api.last_probe.status === 'running'),
    detail: aiProvider.sub2api && (aiProvider.sub2api.message || aiProvider.sub2api.url),
    icon: /*#__PURE__*/React.createElement(I.zap, {
      size: 15
    })
  }, {
    name: 'Adobe 生图线路',
    desc: 'adobe2api · Firefly',
    connected: !!(aiProvider.adobe2api && aiProvider.adobe2api.connected),
    configured: !!(aiProvider.adobe2api && aiProvider.adobe2api.configured),
    throttled: !!(aiProvider.adobe2api && aiProvider.adobe2api.throttled),
    detail: aiProvider.adobe2api && (aiProvider.adobe2api.message || aiProvider.adobe2api.url),
    icon: /*#__PURE__*/React.createElement(I.image, {
      size: 15
    })
  }];
  var renderOverview = function () {
    if (!overview) return /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载运营数据…' : '运营数据暂不可用'
    });
    var stale = overview && overview.stale_tasks || [];
    var staleAlertKey = overview && overview.stale_alert_key || '';
    var showStaleAlert = stale.length > 0 && !overview.stale_alert_acknowledged;
    var maxBreakdown = Math.max.apply(null, [1].concat((overview && overview.breakdown || []).map(function (item) {
      return item.total || 0;
    })));
    return /*#__PURE__*/React.createElement(React.Fragment, null, showStaleAlert ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-alert"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-alertdot"
    }), "\u68C0\u6D4B\u5230 ", stale.length, " \u4E2A\u4EFB\u52A1\u8D85\u8FC7 10 \u5206\u949F\u4ECD\u672A\u7ED3\u675F\uFF0C\u5EFA\u8BAE\u5148\u8FDB\u5165\u4EFB\u52A1\u4E2D\u5FC3\u6838\u5BF9\u3002", /*#__PURE__*/React.createElement("button", {
      className: "df-admin-cardaction",
      onClick: function () {
        setTaskFilter('status', 'active');
        setView('tasks');
      }
    }, "\u67E5\u770B\u4EFB\u52A1 \u2192"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-alertclose",
      "aria-label": "\u5173\u95ED\u5F02\u5E38\u63D0\u793A",
      title: "\u5173\u95ED",
      onClick: function () {
        window.API.acknowledgeAdminStaleAlert(staleAlertKey).then(function () {
          setOverview(function (prev) {
            return Object.assign({}, prev, {
              stale_alert_acknowledged: true
            });
          });
        }).catch(function (err) {
          setError(err.message || '异常确认失败');
        });
      }
    }, /*#__PURE__*/React.createElement(I.close, {
      size: 13
    }))) : null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metrics"
    }, /*#__PURE__*/React.createElement(AdminMetric, {
      label: "\u4EFB\u52A1\u6210\u529F\u7387",
      value: successRate,
      foot: successFoot,
      color: "#1ca66a"
    }), /*#__PURE__*/React.createElement(AdminMetric, {
      label: "\u4EFB\u52A1\u603B\u91CF",
      value: summary.total || 0,
      foot: volumeFoot,
      color: "#20231f"
    }), /*#__PURE__*/React.createElement(AdminMetric, {
      label: "\u6B63\u5728\u5904\u7406",
      value: summary.active || 0,
      foot: '上一周期 ' + (previous.active || 0),
      color: "#bd741d"
    }), /*#__PURE__*/React.createElement(AdminMetric, {
      label: "\u5931\u8D25\u4EFB\u52A1",
      value: summary.failed || 0,
      foot: '上一周期 ' + (previous.failed || 0),
      color: "#d44747"
    })), /*#__PURE__*/React.createElement(AdminHealthTimeline, {
      timeline: overview.health_timeline,
      summary: summary,
      breakdown: overview.breakdown,
      hours: overview.range_hours
    }), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-grid"
    }, /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u4F7F\u7528\u8D8B\u52BF"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardmeta df-admin-legend"
    }, /*#__PURE__*/React.createElement("span", {
      className: "is-ai"
    }, /*#__PURE__*/React.createElement("i", null), "AI \u751F\u56FE"), /*#__PURE__*/React.createElement("span", {
      className: "is-agent"
    }, /*#__PURE__*/React.createElement("i", null), "\u65E7\u7248 Agent"), /*#__PURE__*/React.createElement("span", {
      className: "is-compose"
    }, /*#__PURE__*/React.createElement("i", null), "\u6A21\u677F\u5408\u6210"), /*#__PURE__*/React.createElement("span", {
      className: "is-special"
    }, /*#__PURE__*/React.createElement("i", null), "\u7279\u6B8A\u54C1"), /*#__PURE__*/React.createElement("span", {
      className: "is-expand"
    }, /*#__PURE__*/React.createElement("i", null), "Loom AI \u6269\u56FE"))), /*#__PURE__*/React.createElement(AdminTrendChart, {
      series: overview.series,
      hours: overview.range_hours
    })), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u4E1A\u52A1\u6784\u6210"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardmeta"
    }, overview.active_users || 0, " \u4F4D\u6D3B\u8DC3\u7528\u6237")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-breakdown"
    }, (overview.breakdown || []).map(function (item) {
      var barColor = item.type === 'ps_expand' ? '#0d9488' : item.type === 'agent_image' ? '#5f6fe8' : item.type === 'compose' ? '#55bc91' : item.type === 'special' ? '#e7ad42' : '#2563eb';
      return /*#__PURE__*/React.createElement("div", {
        className: "df-admin-breakrow",
        key: item.type
      }, /*#__PURE__*/React.createElement("div", {
        className: "df-admin-breaktop"
      }, /*#__PURE__*/React.createElement("span", null, ADMIN_TASK_TYPES[item.type] || item.type, item.agent ? /*#__PURE__*/React.createElement("span", {
        className: "df-admin-faint"
      }, "\uFF08\u5176\u4E2D Agent ", item.agent, "\uFF09") : null), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-breakvalue"
      }, item.total)), /*#__PURE__*/React.createElement("div", {
        className: "df-admin-progress"
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          width: Math.round(item.total * 100 / maxBreakdown) + '%',
          background: barColor
        }
      })));
    })))), /*#__PURE__*/React.createElement(AdminAgentUsage, {
      usage: overview.agent
    }), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-overviewtriple"
    }, /*#__PURE__*/React.createElement(AdminUserRanking, {
      items: overview.user_ranking,
      hours: overview.range_hours
    }), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u6700\u8FD1\u5931\u8D25"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-cardaction",
      onClick: function () {
        setTaskFilter('status', 'failed');
        setView('tasks');
      }
    }, "\u5168\u90E8\u5931\u8D25 \u2192")), (overview.recent_failures || []).length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("tbody", null, overview.recent_failures.slice(0, 5).map(function (item) {
      return /*#__PURE__*/React.createElement("tr", {
        key: item.id
      }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(AdminStatusBadge, {
        status: "failed"
      })), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-mono"
      }, String(item.id).slice(0, 8)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-ellipsis df-admin-muted"
      }, item.error), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-faint"
      }, adminFormatTime(item.created_at)));
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: "\u5F53\u524D\u5468\u671F\u6CA1\u6709\u5931\u8D25\u4EFB\u52A1"
    })), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u670D\u52A1\u6982\u51B5"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-cardaction",
      onClick: function () {
        setView('services');
      }
    }, "\u67E5\u770B\u8BE6\u60C5 \u2192")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-breakdown"
    }, services.slice(0, 5).map(function (item) {
      return /*#__PURE__*/React.createElement("div", {
        className: "df-admin-breakrow",
        key: item.name
      }, /*#__PURE__*/React.createElement("div", {
        className: "df-admin-breaktop"
      }, /*#__PURE__*/React.createElement("span", null, item.name), /*#__PURE__*/React.createElement(AdminStatusBadge, {
        status: item.probing ? 'active' : item.connected ? 'done' : 'failed'
      })));
    })))));
  };
  var renderTasks = function () {
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-toolbar"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-search"
    }, /*#__PURE__*/React.createElement(I.search, {
      size: 13
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      value: taskFilters.search,
      placeholder: "\u641C\u7D22\u4EFB\u52A1 ID\u3001\u7528\u6237\u3001\u6A21\u578B\u6216\u5185\u5BB9",
      onChange: function (e) {
        setTaskFilter('search', e.target.value);
      }
    })), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.taskType,
      onChange: function (e) {
        setTaskFilter('taskType', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u4E1A\u52A1"), /*#__PURE__*/React.createElement("option", {
      value: "ai_image"
    }, "AI \u751F\u56FE"), /*#__PURE__*/React.createElement("option", {
      value: "agent_image"
    }, "\u65E7\u7248 Agent \u751F\u56FE"), /*#__PURE__*/React.createElement("option", {
      value: "compose"
    }, "\u6A21\u677F\u5408\u6210"), /*#__PURE__*/React.createElement("option", {
      value: "special"
    }, "\u7279\u6B8A\u54C1"), /*#__PURE__*/React.createElement("option", {
      value: "ps_expand"
    }, "Loom AI \u6269\u56FE")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.status,
      onChange: function (e) {
        setTaskFilter('status', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u72B6\u6001"), /*#__PURE__*/React.createElement("option", {
      value: "active"
    }, "\u8FDB\u884C\u4E2D"), /*#__PURE__*/React.createElement("option", {
      value: "done"
    }, "\u5DF2\u5B8C\u6210"), /*#__PURE__*/React.createElement("option", {
      value: "failed"
    }, "\u5931\u8D25"), /*#__PURE__*/React.createElement("option", {
      value: "cancelled"
    }, "\u5DF2\u53D6\u6D88")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.userId,
      onChange: function (e) {
        setTaskFilter('userId', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u7528\u6237"), users.map(function (item) {
      return /*#__PURE__*/React.createElement("option", {
        value: item.id,
        key: item.id
      }, adminUserLabel(item));
    })), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.provider,
      onChange: function (e) {
        setTaskFilter('provider', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u6E20\u9053"), /*#__PURE__*/React.createElement("option", {
      value: "apimart"
    }, "\u9ED8\u8BA4\u7EBF\u8DEF"), /*#__PURE__*/React.createElement("option", {
      value: "sub2api"
    }, "\u8BA2\u9605\u7EBF\u8DEF"), /*#__PURE__*/React.createElement("option", {
      value: "wokey"
    }, "Wokey \u7EBF\u8DEF"), /*#__PURE__*/React.createElement("option", {
      value: "adobe2api"
    }, "Adobe \u7EBF\u8DEF"), /*#__PURE__*/React.createElement("option", {
      value: "bfl"
    }, "BFL \u7EBF\u8DEF"), /*#__PURE__*/React.createElement("option", {
      value: "penpot"
    }, "Penpot"), /*#__PURE__*/React.createElement("option", {
      value: "local"
    }, "\u672C\u5730\u5904\u7406"), /*#__PURE__*/React.createElement("option", {
      value: "ps_expand"
    }, "Photoshop \u539F\u751F\u6269\u56FE")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.reference,
      onChange: function (e) {
        setTaskFilter('reference', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u53C2\u8003\u56FE\u4E0D\u9650"), /*#__PURE__*/React.createElement("option", {
      value: "yes"
    }, "\u4F7F\u7528\u53C2\u8003\u56FE"), /*#__PURE__*/React.createElement("option", {
      value: "no"
    }, "\u672A\u7528\u53C2\u8003\u56FE")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: taskFilters.source,
      onChange: function (e) {
        setTaskFilter('source', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u6765\u6E90"), /*#__PURE__*/React.createElement("option", {
      value: "agent"
    }, "Agent \u6A21\u5F0F"), /*#__PURE__*/React.createElement("option", {
      value: "normal"
    }, "\u666E\u901A\u5165\u53E3")), taskFilters.skill ? /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control",
      title: "\u6E05\u9664\u6280\u80FD\u7B5B\u9009",
      onClick: function () {
        setTaskFilter('skill', '');
      }
    }, "\u6280\u80FD\uFF1A", taskFilters.skill, " ", /*#__PURE__*/React.createElement(I.close, {
      size: 11
    })) : null, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-pageinfo"
    }, loading && !tasks.length ? '加载中…' : '共 ' + taskTotal + ' 条'), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control df-admin-pagebutton",
      disabled: !taskOffset,
      onClick: function () {
        setTaskOffset(Math.max(0, taskOffset - 50));
      }
    }, "\u2039"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control df-admin-pagebutton",
      disabled: taskOffset + 50 >= taskTotal,
      onClick: function () {
        setTaskOffset(taskOffset + 50);
      }
    }, "\u203A")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-card"
    }, tasks.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u72B6\u6001"), /*#__PURE__*/React.createElement("th", null, "\u4E1A\u52A1"), /*#__PURE__*/React.createElement("th", null, "\u4EFB\u52A1 ID"), /*#__PURE__*/React.createElement("th", null, "\u7528\u6237"), /*#__PURE__*/React.createElement("th", null, "\u6A21\u578B / \u5185\u5BB9"), /*#__PURE__*/React.createElement("th", null, "\u6E20\u9053"), /*#__PURE__*/React.createElement("th", null, "\u53C2\u8003\u56FE"), /*#__PURE__*/React.createElement("th", null, "\u8FDB\u5EA6"), /*#__PURE__*/React.createElement("th", null, "\u521B\u5EFA\u65F6\u95F4"))), /*#__PURE__*/React.createElement("tbody", null, tasks.map(function (item) {
      return /*#__PURE__*/React.createElement("tr", {
        className: "is-clickable",
        key: item.task_type + ':' + item.id,
        onClick: function () {
          setSelectedTask(item);
        }
      }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(AdminStatusBadge, {
        status: item.status
      })), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, ADMIN_TASK_TYPES[item.task_type] || item.task_type, item.source === 'agent' ? /*#__PURE__*/React.createElement("span", {
        className: "df-admin-sourcetag"
      }, "Agent") : null), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-mono"
      }, String(item.id).slice(0, 12)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, adminUserLabel(item)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("div", null, item.model || '-'), /*#__PURE__*/React.createElement("div", {
        className: "df-admin-ellipsis df-admin-faint"
      }, item.summary || item.error || '-')), /*#__PURE__*/React.createElement("td", null, adminProviderLabel(item.provider)), /*#__PURE__*/React.createElement("td", null, item.has_reference ? item.reference_count == null ? '有' : item.reference_count + ' 张' : '无'), /*#__PURE__*/React.createElement("td", null, Number(item.progress || 0), "%"), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, adminFormatTime(item.created_at, true)));
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载任务…' : '没有匹配的任务'
    })));
  };
  var renderServices = function () {
    if (!health) return /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在探测服务状态…' : '服务状态暂不可用'
    });
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-servicegrid"
    }, services.map(function (item) {
      return /*#__PURE__*/React.createElement(AdminServiceCard, _extends({
        key: item.name
      }, item));
    })), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card df-admin-section"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u8BA2\u9605\u7EBF\u8DEF\u63A2\u6D4B\u8BB0\u5F55"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardmeta"
    }, "\u6700\u8FD1 48 \u6B21 \xB7 \u6BCF\u5C0F\u65F6\u771F\u5B9E\u751F\u56FE")), serviceProbes.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-probelist"
    }, serviceProbes.map(function (item) {
      var result = item.result || {};
      var imageUrl = result.image_url || '';
      var scheduledLabel = String(item.scheduled_slot || '').slice(5, 16).replace('T', ' ');
      return /*#__PURE__*/React.createElement("article", {
        className: "df-admin-probe",
        key: item.id || item.scheduled_slot
      }, /*#__PURE__*/React.createElement("span", {
        className: 'df-admin-probedot is-' + item.status,
        title: adminStatusText(item.status)
      }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
        className: "df-admin-probetime"
      }, adminFormatTime(item.created_at, true), " \xB7 ", adminStatusText(item.status)), item.error ? /*#__PURE__*/React.createElement("div", {
        className: "df-admin-probeerror",
        title: item.error
      }, item.error) : null), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-probemeta df-admin-probecompleted"
      }, item.completed_at ? adminFormatTime(item.completed_at, true) : '等待完成'), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-probemeta"
      }, item.latency_ms != null ? (Number(item.latency_ms) / 1000).toFixed(1) + ' 秒' : '—'), imageUrl ? /*#__PURE__*/React.createElement("a", {
        className: "df-admin-probethumb",
        href: imageUrl,
        target: "_blank",
        rel: "noreferrer",
        title: "\u67E5\u770B\u6D4B\u8BD5\u7ED3\u679C"
      }, /*#__PURE__*/React.createElement("img", {
        src: imageUrl,
        alt: '订阅线路探测 ' + scheduledLabel,
        loading: "lazy"
      })) : /*#__PURE__*/React.createElement("span", {
        className: "df-admin-probenoimage",
        title: item.status === 'running' ? '正在生成测试图' : '没有返回图片'
      }));
    })) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: "\u6682\u65E0\u8BA2\u9605\u7EBF\u8DEF\u63A2\u6D4B\u8BB0\u5F55"
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-card df-admin-section"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("span", {
      className: "df-admin-cardtitle"
    }, "\u8FD0\u884C\u8BF4\u660E")), /*#__PURE__*/React.createElement("div", {
      style: {
        padding: 16,
        color: 'var(--admin-muted)',
        fontSize: 11,
        lineHeight: 1.8
      }
    }, "\u57FA\u7840\u670D\u52A1\u4F1A\u5728\u5237\u65B0\u65F6\u6267\u884C\u5B9E\u65F6\u63A2\u6D4B\u3002\u8BA2\u9605\u751F\u56FE\u7EBF\u8DEF\u5728\u6BCF\u65E5 09:00 \u81F3 21:00 \u6BCF\u5C0F\u65F6\u63D0\u4EA4\u4E00\u6B21\u771F\u5B9E\u751F\u56FE\u4EFB\u52A1\uFF0C \u53EA\u6709\u6210\u529F\u751F\u6210\u5E76\u53D6\u56DE\u56FE\u7247\u624D\u4F1A\u6807\u8BB0\u4E3A\u53EF\u7528\uFF1B\u63A2\u6D4B\u7ED3\u679C\u4E0D\u4F1A\u8BA1\u5165\u7528\u6237\u4EFB\u52A1\u4E0E\u4E1A\u52A1\u7EDF\u8BA1\u3002")));
  };
  var renderSkills = function () {
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-card"
    }, skills.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u7528\u6237"), /*#__PURE__*/React.createElement("th", null, "\u6280\u80FD"), /*#__PURE__*/React.createElement("th", null, "\u6587\u4EF6"), /*#__PURE__*/React.createElement("th", null, "\u4E0A\u4F20\u63D0\u793A"), /*#__PURE__*/React.createElement("th", null, "\u4F7F\u7528"), /*#__PURE__*/React.createElement("th", null, "\u6700\u8FD1\u4F7F\u7528"), /*#__PURE__*/React.createElement("th", null, "\u4E0A\u4F20\u65F6\u95F4"))), /*#__PURE__*/React.createElement("tbody", null, skills.map(function (item) {
      var usage = item.usage || {};
      var account = users.find(function (u) {
        return u.id === item.user_id;
      });
      var hints = (item.warnings || []).length;
      return /*#__PURE__*/React.createElement("tr", {
        className: "is-clickable",
        key: item.user_id + ':' + item.name,
        onClick: function () {
          setSelectedSkill(Object.assign({}, item, account ? {
            display_name: account.display_name,
            username: account.username
          } : {}));
        }
      }, /*#__PURE__*/React.createElement("td", null, adminUserLabel(account || item)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("div", null, item.title || item.name), /*#__PURE__*/React.createElement("div", {
        className: "df-admin-ellipsis df-admin-faint"
      }, item.description || item.name)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, item.file_count, " \u4E2A \xB7 ", adminFormatBytes(item.total_bytes)), /*#__PURE__*/React.createElement("td", null, hints ? /*#__PURE__*/React.createElement("span", {
        style: {
          color: '#bd741d'
        }
      }, hints, " \u6761") : /*#__PURE__*/React.createElement("span", {
        className: "df-admin-faint"
      }, "\u65E0")), /*#__PURE__*/React.createElement("td", null, usage.total || 0, " \u6B21", usage.failed ? /*#__PURE__*/React.createElement("span", {
        style: {
          color: '#d64545'
        }
      }, " \xB7 \u5931\u8D25 ", usage.failed) : null), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, usage.last_used_at ? adminFormatTime(usage.last_used_at, true) : '未使用'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, adminFormatTime(item.uploaded_at, true)));
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载用户技能…' : '还没有用户上传技能'
    }));
  };
  var renderMemories = function () {
    return /*#__PURE__*/React.createElement("div", {
      className: "df-admin-card"
    }, memories.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u7528\u6237"), /*#__PURE__*/React.createElement("th", null, "\u7C7B\u578B"), /*#__PURE__*/React.createElement("th", null, "\u5185\u5BB9"), /*#__PURE__*/React.createElement("th", null, "\u6765\u6E90\u4F1A\u8BDD"), /*#__PURE__*/React.createElement("th", null, "\u66F4\u65B0\u65F6\u95F4"))), /*#__PURE__*/React.createElement("tbody", null, memories.map(function (item) {
      var account = users.find(function (u) {
        return u.id === item.user_id;
      });
      return /*#__PURE__*/React.createElement("tr", {
        key: item.user_id + ':' + item.id
      }, /*#__PURE__*/React.createElement("td", null, adminUserLabel(account || item)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, item.kind === 'fact' ? '信息' : '偏好'), /*#__PURE__*/React.createElement("td", {
        style: {
          whiteSpace: 'normal',
          wordBreak: 'break-word'
        }
      }, item.content), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-faint mono"
      }, item.source_session ? item.source_session.slice(0, 8) : '手动'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, adminFormatTime(item.updated_at, true)));
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载用户记忆…' : '还没有用户记忆'
    }));
  };
  var renderAudit = function () {
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-toolbar"
    }, /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: operationFilters.userId,
      onChange: function (e) {
        setOperationOffset(0);
        setOperationFilters(Object.assign({}, operationFilters, {
          userId: e.target.value
        }));
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u7528\u6237"), users.map(function (item) {
      return /*#__PURE__*/React.createElement("option", {
        value: item.id,
        key: item.id
      }, adminUserLabel(item));
    })), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: operationFilters.action,
      onChange: function (e) {
        setOperationOffset(0);
        setOperationFilters(Object.assign({}, operationFilters, {
          action: e.target.value
        }));
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u64CD\u4F5C"), Object.keys(ADMIN_ACTIONS).map(function (key) {
      return /*#__PURE__*/React.createElement("option", {
        value: key,
        key: key
      }, ADMIN_ACTIONS[key][0]);
    })), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-pageinfo"
    }, loading && !operations.length ? '加载中…' : '共 ' + operationTotal + ' 条'), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control df-admin-pagebutton",
      disabled: !operationOffset,
      onClick: function () {
        setOperationOffset(Math.max(0, operationOffset - 100));
      }
    }, "\u2039"), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control df-admin-pagebutton",
      disabled: operationOffset + 100 >= operationTotal,
      onClick: function () {
        setOperationOffset(operationOffset + 100);
      }
    }, "\u203A")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-card"
    }, operations.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u65F6\u95F4"), /*#__PURE__*/React.createElement("th", null, "\u7528\u6237"), /*#__PURE__*/React.createElement("th", null, "\u64CD\u4F5C"), /*#__PURE__*/React.createElement("th", null, "\u8BE6\u60C5"), /*#__PURE__*/React.createElement("th", null, "\u4E0A\u4E0B\u6587"))), /*#__PURE__*/React.createElement("tbody", null, operations.map(function (item) {
      var meta = adminActionMeta(item.action);
      var expanded = !!expandedOperations[item.id];
      return /*#__PURE__*/React.createElement(React.Fragment, {
        key: item.id
      }, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, adminFormatTime(item.created_at, true)), /*#__PURE__*/React.createElement("td", null, adminUserLabel(item)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
        style: {
          color: meta[1]
        }
      }, meta[0])), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-ellipsis df-admin-muted"
      }, item.detail || '-'), /*#__PURE__*/React.createElement("td", null, item.payload ? /*#__PURE__*/React.createElement("button", {
        className: "df-admin-linkbutton",
        onClick: function () {
          setExpandedOperations(function (prev) {
            var next = Object.assign({}, prev);
            next[item.id] = !next[item.id];
            return next;
          });
        }
      }, expanded ? '收起' : '查看 JSON') : '-')), expanded ? /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
        colSpan: "5"
      }, /*#__PURE__*/React.createElement("div", {
        className: "df-admin-code"
      }, function () {
        try {
          return JSON.stringify(JSON.parse(item.payload), null, 2);
        } catch (e) {
          return item.payload;
        }
      }()))) : null);
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载日志…' : '暂无操作记录'
    })));
  };
  var formatCostAmount = function (usdVal) {
    var val = Number(usdVal || 0);
    var rate = costCenter && costCenter.usd_to_cny || 7.2;
    if (costFilters.currency === 'CNY') {
      var cny = val * rate;
      if (cny > 0 && cny < 0.05) {
        return '¥' + cny.toFixed(3);
      }
      return '¥' + cny.toFixed(2);
    }
    return '$' + val.toFixed(4).replace(/0+$/, '').replace(/\.$/, '.00');
  };
  var formatCompactTokens = function (n) {
    var num = Number(n || 0);
    if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return String(num);
  };
  var renderCostCenter = function () {
    if (!costCenter) return /*#__PURE__*/React.createElement(AdminEmpty, {
      text: loading ? '正在加载成本中心数据…' : '成本中心数据暂不可用'
    });
    var cs = costCenter.summary || {};
    var timeline = costCenter.timeline || [];
    var byMember = costCenter.by_member || [];
    var byModel = costCenter.by_model || [];
    var opts = costCenter.filter_options || {};
    var maxBucketCost = timeline.reduce(function (acc, item) {
      return Math.max(acc, Number(item.total_cost || 0));
    }, 0) || 1;
    var setCostFilter = function (key, value) {
      setCostFilters(function (prev) {
        return Object.assign({}, prev, {
          [key]: value
        });
      });
    };
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-toolbar"
    }, /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.hours,
      onChange: function (e) {
        setCostFilter('hours', Number(e.target.value));
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "24"
    }, "\u4ECA\u5929"), /*#__PURE__*/React.createElement("option", {
      value: "168"
    }, "\u6700\u8FD1 7 \u5929"), /*#__PURE__*/React.createElement("option", {
      value: "720"
    }, "\u6700\u8FD1 30 \u5929"), /*#__PURE__*/React.createElement("option", {
      value: "0"
    }, "\u6240\u6709\u65F6\u95F4")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.granularity,
      onChange: function (e) {
        setCostFilter('granularity', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "day"
    }, "\u6309\u5929\u7EDF\u8BA1"), /*#__PURE__*/React.createElement("option", {
      value: "week"
    }, "\u6309\u5468\u7EDF\u8BA1"), /*#__PURE__*/React.createElement("option", {
      value: "month"
    }, "\u6309\u6708\u7EDF\u8BA1")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.category,
      onChange: function (e) {
        setCostFilter('category', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "all"
    }, "\u5168\u90E8\u7C7B\u578B"), /*#__PURE__*/React.createElement("option", {
      value: "image"
    }, "\u4EC5 AI \u751F\u56FE"), /*#__PURE__*/React.createElement("option", {
      value: "llm"
    }, "\u4EC5 Agent \u5BF9\u8BDD")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.userId,
      onChange: function (e) {
        setCostFilter('userId', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u6210\u5458"), (opts.members || []).map(function (m) {
      return /*#__PURE__*/React.createElement("option", {
        key: m.user_id,
        value: m.user_id
      }, m.display_name || m.username || m.user_id);
    })), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.model,
      onChange: function (e) {
        setCostFilter('model', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "\u5168\u90E8\u6A21\u578B"), (opts.models || []).map(function (m) {
      return /*#__PURE__*/React.createElement("option", {
        key: m,
        value: m
      }, m);
    })), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.costMode,
      onChange: function (e) {
        setCostFilter('costMode', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "estimated"
    }, "\u9884\u4F30\u8D39\u7528"), /*#__PURE__*/React.createElement("option", {
      value: "actual"
    }, "\u5B9E\u9645\u8D39\u7528")), /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      value: costFilters.currency,
      onChange: function (e) {
        setCostFilter('currency', e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "CNY"
    }, "\u4EBA\u6C11\u5E01 (CNY \xB7 1:", costCenter.usd_to_cny || 7.2, " \u6298\u7B97)"), /*#__PURE__*/React.createElement("option", {
      value: "USD"
    }, "\u7F8E\u5143 (USD)")), /*#__PURE__*/React.createElement("label", {
      className: "df-admin-control",
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        boxSizing: 'border-box'
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      checked: !!costFilters.includeTest,
      onChange: function (e) {
        setCostFilter('includeTest', e.target.checked);
      }
    }), /*#__PURE__*/React.createElement("span", null, "\u542B\u6D4B\u8BD5\u8D26\u53F7")), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control",
      style: pricingOpen ? {
        marginLeft: 'auto',
        background: '#262925',
        color: '#fff',
        borderColor: '#262925'
      } : {
        marginLeft: 'auto'
      },
      onClick: function () {
        setPricingOpen(function (v) {
          return !v;
        });
      }
    }, pricingOpen ? '收起模型价格配置' : '模型价格登记与同步')), pricingOpen ? /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card",
      style: {
        marginBottom: 10
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardtitle"
    }, "\u6A21\u578B\u4EF7\u683C\u767B\u8BB0\u4E0E\u6570\u636E\u5E93\u540C\u6B65"), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardmeta"
    }, "\u4E0A\u6E38\u672A\u8FD4\u56DE\u771F\u5B9E\u8D26\u5355\u65F6\u6309\u6B64\u5904\u5355\u4EF7\u8BA1\u7B97\uFF1B\u4FDD\u5B58\u540E\u540C\u6B65\u91CD\u7B97\u975E\u4E0A\u6E38\u76F4\u51FA\u5386\u53F2\u8BB0\u5F55\uFF08USD\uFF09"), pricingNotice ? /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 'auto',
        fontSize: 11,
        color: '#157a4e',
        fontWeight: 600
      }
    }, pricingNotice) : null), /*#__PURE__*/React.createElement("form", {
      onSubmit: handleAddNewPricing,
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
        padding: '12px 16px',
        background: '#fafaf8',
        borderBottom: '1px solid var(--admin-line)'
      }
    }, /*#__PURE__*/React.createElement("select", {
      className: "df-admin-control",
      style: {
        boxSizing: 'border-box'
      },
      value: newPricing.category,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          category: e.target.value
        }));
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: "image"
    }, "AI \u751F\u56FE\uFF08\u6309\u6B21\uFF09"), /*#__PURE__*/React.createElement("option", {
      value: "llm"
    }, "Agent \u5BF9\u8BDD\uFF08\u6309 1M Token\uFF09")), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      style: {
        width: 190,
        boxSizing: 'border-box'
      },
      placeholder: "\u6A21\u578B\u540D\u79F0\uFF0C\u5982 gpt-image-2.6",
      value: newPricing.model_key,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          model_key: e.target.value
        }));
      }
    }), newPricing.category === 'image' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.0001",
      min: "0",
      style: {
        width: 82,
        boxSizing: 'border-box'
      },
      placeholder: "1K ($)",
      title: "1K \u5355\u4EF7 ($)",
      value: newPricing.price_1k,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          price_1k: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.0001",
      min: "0",
      style: {
        width: 82,
        boxSizing: 'border-box'
      },
      placeholder: "1.5K ($)",
      title: "1.5K \u5355\u4EF7 ($)",
      value: newPricing.price_1_5k,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          price_1_5k: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.0001",
      min: "0",
      style: {
        width: 82,
        boxSizing: 'border-box'
      },
      placeholder: "2K ($)",
      title: "2K \u5355\u4EF7 ($)",
      value: newPricing.price_2k,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          price_2k: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.0001",
      min: "0",
      style: {
        width: 82,
        boxSizing: 'border-box'
      },
      placeholder: "4K ($)",
      title: "4K \u5355\u4EF7 ($)",
      value: newPricing.price_4k,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          price_4k: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.0001",
      min: "0",
      style: {
        width: 82,
        boxSizing: 'border-box'
      },
      placeholder: "8K ($)",
      title: "8K \u5355\u4EF7 ($)\uFF08\u53EF\u9009\uFF09",
      value: newPricing.price_8k,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          price_8k: e.target.value
        }));
      }
    })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.01",
      min: "0",
      style: {
        width: 110,
        boxSizing: 'border-box'
      },
      placeholder: "\u8F93\u5165 $/1M",
      value: newPricing.input_per_1m,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          input_per_1m: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      type: "number",
      step: "0.01",
      min: "0",
      style: {
        width: 110,
        boxSizing: 'border-box'
      },
      placeholder: "\u8F93\u51FA $/1M",
      value: newPricing.output_per_1m,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          output_per_1m: e.target.value
        }));
      }
    })), /*#__PURE__*/React.createElement("input", {
      className: "df-admin-control",
      style: {
        minWidth: 140,
        flex: 1,
        boxSizing: 'border-box'
      },
      placeholder: "\u5907\u6CE8\uFF08\u53EF\u9009\uFF09",
      value: newPricing.note,
      onChange: function (e) {
        setNewPricing(Object.assign({}, newPricing, {
          note: e.target.value
        }));
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "df-admin-control",
      type: "submit",
      disabled: pricingSavingKey === '__new__' || !String(newPricing.model_key || '').trim(),
      style: {
        background: '#262925',
        color: '#fff',
        borderColor: '#262925',
        boxSizing: 'border-box'
      }
    }, pricingSavingKey === '__new__' ? '保存中…' : '登记并同步')), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u6A21\u578B"), /*#__PURE__*/React.createElement("th", null, "\u7C7B\u578B"), /*#__PURE__*/React.createElement("th", null, "\u72B6\u6001"), /*#__PURE__*/React.createElement("th", null, "\u5355\u4EF7\u8BBE\u7F6E (USD \xB7 1K / 1.5K / 2K / 4K / 8K \u6216 Token)"), /*#__PURE__*/React.createElement("th", null, "\u5907\u6CE8"), /*#__PURE__*/React.createElement("th", null, "\u6700\u8FD1\u66F4\u65B0"), /*#__PURE__*/React.createElement("th", null, "\u64CD\u4F5C"))), /*#__PURE__*/React.createElement("tbody", null, pricingItems.map(function (it) {
      var k = it.category + ':' + it.model_key;
      var draft = pricingEdits[k] || {};
      var setDraft = function (field, val) {
        setPricingEdits(function (prev) {
          var next = Object.assign({}, prev);
          next[k] = Object.assign({}, next[k] || {}, {
            [field]: val
          });
          return next;
        });
      };
      return /*#__PURE__*/React.createElement("tr", {
        key: k
      }, /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontWeight: 600
        }
      }, it.model_key), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, it.category === 'llm' ? 'Agent 对话' : 'AI 生图'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, it.registered ? /*#__PURE__*/React.createElement("span", {
        className: "df-admin-status is-success"
      }, "\u5DF2\u767B\u8BB0") : /*#__PURE__*/React.createElement("span", {
        className: "df-admin-status is-active"
      }, "\u672A\u767B\u8BB0")), /*#__PURE__*/React.createElement("td", null, it.category === 'llm' ? /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'inline-flex',
          gap: 6,
          alignItems: 'center',
          verticalAlign: 'middle'
        }
      }, /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted"
      }, "\u5165"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.01",
        min: "0",
        style: {
          width: 76,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.input_per_1m || '',
        onChange: function (e) {
          setDraft('input_per_1m', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted"
      }, "\u51FA"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.01",
        min: "0",
        style: {
          width: 76,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.output_per_1m || '',
        onChange: function (e) {
          setDraft('output_per_1m', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10,
          whiteSpace: 'nowrap'
        }
      }, "$/1M")) : /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'inline-flex',
          gap: 6,
          alignItems: 'center',
          verticalAlign: 'middle',
          flexWrap: 'wrap'
        }
      }, /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10
        }
      }, "1K"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.0001",
        min: "0",
        style: {
          width: 68,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.price_1k || '',
        onChange: function (e) {
          setDraft('price_1k', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10
        }
      }, "1.5K"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.0001",
        min: "0",
        style: {
          width: 68,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.price_1_5k || '',
        onChange: function (e) {
          setDraft('price_1_5k', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10
        }
      }, "2K"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.0001",
        min: "0",
        style: {
          width: 68,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.price_2k || '',
        onChange: function (e) {
          setDraft('price_2k', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10
        }
      }, "4K"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.0001",
        min: "0",
        style: {
          width: 68,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.price_4k || '',
        onChange: function (e) {
          setDraft('price_4k', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10
        }
      }, "8K"), /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        type: "number",
        step: "0.0001",
        min: "0",
        placeholder: "-",
        style: {
          width: 68,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.price_8k || '',
        onChange: function (e) {
          setDraft('price_8k', e.target.value);
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 10,
          whiteSpace: 'nowrap'
        }
      }, "$/\u6B21"))), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("input", {
        className: "df-admin-control",
        style: {
          width: 160,
          height: 28,
          boxSizing: 'border-box'
        },
        value: draft.note || '',
        onChange: function (e) {
          setDraft('note', e.target.value);
        }
      })), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap",
        style: {
          fontSize: 11
        }
      }, it.updated_at ? (it.updated_by || '-') + ' · ' + adminFormatTime(it.updated_at, false) : '-'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, /*#__PURE__*/React.createElement("button", {
        className: "df-admin-linkbutton",
        disabled: pricingSavingKey === k,
        onClick: function () {
          handleSavePricing(it);
        }
      }, pricingSavingKey === k ? '同步中…' : '保存并同步')));
    }))))) : null, /*#__PURE__*/React.createElement("section", {
      className: "df-admin-metrics"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metric",
      style: {
        '--metric-color': '#2563eb'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metrichead"
    }, /*#__PURE__*/React.createElement("span", null, "\u603B\u8D39\u7528 (", costFilters.currency === 'CNY' ? 'CNY · 1:' + (costCenter.usd_to_cny || 7.2) + ' 折算' : 'USD', ")"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-metricdot"
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricvalue"
    }, formatCostAmount(cs.total_cost)), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricfoot"
    }, "\u771F\u5B9E\u8D26\u5355 ", /*#__PURE__*/React.createElement("strong", null, cs.upstream_cost_count || 0), " \u7B14 \xB7 \u4F30\u7B97 ", /*#__PURE__*/React.createElement("strong", null, cs.estimated_cost_count || 0), " \u7B14")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metric",
      style: {
        '--metric-color': '#188656'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metrichead"
    }, /*#__PURE__*/React.createElement("span", null, "\u603B\u8C03\u7528\u6B21\u6570"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-metricdot"
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricvalue"
    }, cs.total_calls || 0), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricfoot"
    }, "\u751F\u56FE ", /*#__PURE__*/React.createElement("strong", null, cs.image_calls || 0), " (", formatCostAmount(cs.image_cost), ") \xB7 \u5BF9\u8BDD ", /*#__PURE__*/React.createElement("strong", null, cs.llm_calls || 0), " (", formatCostAmount(cs.llm_cost), ")")), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metric",
      style: {
        '--metric-color': '#5f6fe8'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metrichead"
    }, /*#__PURE__*/React.createElement("span", null, "Token \u603B\u6D88\u8017"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-metricdot"
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricvalue"
    }, formatCompactTokens(cs.total_tokens || 0)), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricfoot"
    }, "\u8F93\u5165 ", /*#__PURE__*/React.createElement("strong", null, formatCompactTokens(cs.input_tokens || 0)), " \xB7 \u8F93\u51FA ", /*#__PURE__*/React.createElement("strong", null, formatCompactTokens(cs.output_tokens || 0)))), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metric",
      style: {
        '--metric-color': '#bd741d'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metrichead"
    }, /*#__PURE__*/React.createElement("span", null, "\u6D3B\u8DC3\u6210\u5458 / \u6A21\u578B"), /*#__PURE__*/React.createElement("span", {
      className: "df-admin-metricdot"
    })), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricvalue"
    }, cs.active_members || 0, " / ", cs.active_models || 0), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-metricfoot"
    }, "\u5355\u6B21\u5747\u4EF7 ", /*#__PURE__*/React.createElement("strong", null, cs.avg_cost_per_call != null ? formatCostAmount(cs.avg_cost_per_call) : '-')))), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card df-admin-section"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardtitle"
    }, "\u65F6\u95F4\u7EF4\u5EA6\u8D39\u7528\u8D8B\u52BF"), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardmeta"
    }, "\u6309", costFilters.granularity === 'month' ? '月' : costFilters.granularity === 'week' ? '周' : '天', "\u805A\u5408 \xB7 \u5171 ", timeline.length, " \u4E2A\u5468\u671F"), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-legend",
      style: {
        marginLeft: 'auto',
        fontSize: 11,
        color: 'var(--admin-muted)'
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "is-ai"
    }, /*#__PURE__*/React.createElement("i", null), "AI \u751F\u56FE"), /*#__PURE__*/React.createElement("span", {
      className: "is-agent"
    }, /*#__PURE__*/React.createElement("i", null), "Agent \u5BF9\u8BDD"))), timeline.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-chart",
      style: {
        overflowX: 'auto'
      }
    }, timeline.map(function (item) {
      var totalPct = Number(item.total_cost || 0) > 0 ? Math.max(4, Math.round(Number(item.total_cost || 0) / maxBucketCost * 100)) : 0;
      var imgPct = item.total_cost > 0 ? Math.round(Number(item.image_cost || 0) / item.total_cost * totalPct) : 0;
      var llmPct = Math.max(0, totalPct - imgPct);
      var tip = item.bucket + ' · 总计 ' + formatCostAmount(item.total_cost) + '（生图 ' + item.image_calls + ' 次 / 对话 ' + item.llm_calls + ' 次）';
      return /*#__PURE__*/React.createElement("div", {
        className: "df-admin-baritem",
        key: item.bucket,
        title: tip,
        style: {
          minWidth: 34
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "df-admin-barlabel",
        style: {
          fontSize: 10,
          color: 'var(--admin-muted)',
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCostAmount(item.total_cost)), /*#__PURE__*/React.createElement("div", {
        className: "df-admin-bartrack"
      }, llmPct > 0 ? /*#__PURE__*/React.createElement("div", {
        className: "df-admin-bar is-agent",
        style: {
          height: llmPct + '%'
        }
      }) : null, imgPct > 0 ? /*#__PURE__*/React.createElement("div", {
        className: "df-admin-bar is-ai",
        style: {
          height: imgPct + '%'
        }
      }) : null), /*#__PURE__*/React.createElement("div", {
        className: "df-admin-barlabel"
      }, item.label));
    })) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: "\u5F53\u524D\u65F6\u95F4\u8303\u56F4\u5185\u6682\u65E0\u8C03\u7528\u8BB0\u5F55"
    })), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card df-admin-section"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardtitle"
    }, "\u6A21\u578B\u7EF4\u5EA6\u660E\u7EC6"), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardmeta"
    }, "\u5171 ", byModel.length, " \u4E2A\u6A21\u578B")), byModel.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u6A21\u578B"), /*#__PURE__*/React.createElement("th", null, "\u7C7B\u578B"), /*#__PURE__*/React.createElement("th", null, "\u7EBF\u8DEF / Provider"), /*#__PURE__*/React.createElement("th", null, "\u8C03\u7528\u6B21\u6570"), /*#__PURE__*/React.createElement("th", null, "Token \u6D88\u8017"), /*#__PURE__*/React.createElement("th", null, "\u5355\u6B21\u5747\u4EF7"), /*#__PURE__*/React.createElement("th", null, "\u603B\u8D39\u7528"), /*#__PURE__*/React.createElement("th", null, "\u8D39\u7528\u5360\u6BD4"))), /*#__PURE__*/React.createElement("tbody", null, byModel.map(function (m) {
      return /*#__PURE__*/React.createElement("tr", {
        key: m.category + ':' + m.model
      }, /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontWeight: 600
        }
      }, m.model), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, m.category === 'image' ? 'AI 生图' : 'Agent 对话'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted"
      }, m.provider || '-'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, m.calls), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCompactTokens(m.total_tokens)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCostAmount(m.avg_cost)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontWeight: 650,
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCostAmount(m.total_cost)), /*#__PURE__*/React.createElement("td", {
        style: {
          minWidth: 120
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          flex: 1,
          height: 5,
          borderRadius: 99,
          background: '#eeefeb',
          overflow: 'hidden'
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          width: Math.min(100, m.share_pct || 0) + '%',
          height: '100%',
          background: '#262925'
        }
      })), /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted",
        style: {
          fontSize: 11,
          width: 40,
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums'
        }
      }, m.share_pct, "%"))));
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: "\u6682\u65E0\u6A21\u578B\u6D88\u8D39\u8BB0\u5F55"
    })), /*#__PURE__*/React.createElement("section", {
      className: "df-admin-card df-admin-section"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardhead"
    }, /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardtitle"
    }, "\u6210\u5458\u7EF4\u5EA6\u7EDF\u8BA1"), /*#__PURE__*/React.createElement("div", {
      className: "df-admin-cardmeta"
    }, "\u5171 ", byMember.length, " \u4F4D\u6210\u5458")), byMember.length ? /*#__PURE__*/React.createElement("div", {
      className: "df-admin-tablewrap"
    }, /*#__PURE__*/React.createElement("table", {
      className: "df-admin-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "\u6210\u5458"), /*#__PURE__*/React.createElement("th", null, "\u603B\u8C03\u7528 (\u751F\u56FE / \u5BF9\u8BDD)"), /*#__PURE__*/React.createElement("th", null, "Token \u6D88\u8017"), /*#__PURE__*/React.createElement("th", null, "\u4E3B\u529B\u6A21\u578B"), /*#__PURE__*/React.createElement("th", null, "\u603B\u8D39\u7528"), /*#__PURE__*/React.createElement("th", null, "\u5360\u6BD4"), /*#__PURE__*/React.createElement("th", null, "\u6A21\u578B\u62C6\u5206"))), /*#__PURE__*/React.createElement("tbody", null, byMember.map(function (u) {
      var expanded = !!expandedMemberCost[u.user_id];
      return /*#__PURE__*/React.createElement(React.Fragment, {
        key: u.user_id
      }, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontWeight: 600
        }
      }, u.display_name || u.username || u.user_id), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, u.total_calls, " ", /*#__PURE__*/React.createElement("span", {
        className: "df-admin-muted"
      }, "(", u.image_calls, " / ", u.llm_calls, ")")), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCompactTokens(u.total_tokens)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap"
      }, u.top_model || '-'), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap",
        style: {
          fontWeight: 650,
          fontVariantNumeric: 'tabular-nums'
        }
      }, formatCostAmount(u.total_cost)), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-muted df-admin-nowrap",
        style: {
          fontVariantNumeric: 'tabular-nums'
        }
      }, u.share_pct, "%"), /*#__PURE__*/React.createElement("td", {
        className: "df-admin-nowrap"
      }, /*#__PURE__*/React.createElement("button", {
        className: "df-admin-linkbutton",
        onClick: function () {
          setExpandedMemberCost(function (prev) {
            var next = Object.assign({}, prev);
            next[u.user_id] = !next[u.user_id];
            return next;
          });
        }
      }, expanded ? '收起' : '查看明细 (' + (u.models || []).length + ')'))), expanded ? /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
        colSpan: "7",
        style: {
          background: '#fafaf8',
          padding: '10px 16px'
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8
        }
      }, (u.models || []).map(function (mm) {
        return /*#__PURE__*/React.createElement("span", {
          key: mm.category + ':' + mm.model,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid var(--admin-line)',
            background: '#fff',
            fontSize: 11
          }
        }, /*#__PURE__*/React.createElement("strong", null, mm.model), /*#__PURE__*/React.createElement("span", {
          className: "df-admin-muted"
        }, "\xB7 ", mm.category === 'image' ? '生图' : '对话', " ", mm.calls, " \u6B21 \xB7 ", formatCompactTokens(mm.total_tokens), " tok \xB7"), /*#__PURE__*/React.createElement("strong", null, formatCostAmount(mm.cost)));
      })))) : null);
    })))) : /*#__PURE__*/React.createElement(AdminEmpty, {
      text: "\u6682\u65E0\u6210\u5458\u6D88\u8D39\u8BB0\u5F55"
    })));
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "df-admin"
  }, /*#__PURE__*/React.createElement("style", null, ADMIN_CSS), /*#__PURE__*/React.createElement("aside", {
    className: "df-admin-sidebar"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-brand"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-brandmark"
  }, /*#__PURE__*/React.createElement(I.logo, {
    size: 15,
    style: {
      width: 30,
      height: 30,
      borderRadius: 8
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-brandname"
  }, "XLJ Studio"), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-brandmeta"
  }, "Operations")), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-navlabel"
  }, "Workspace"), /*#__PURE__*/React.createElement("nav", {
    className: "df-admin-nav"
  }, navItems.map(function (item) {
    var NavIcon = item[2];
    return /*#__PURE__*/React.createElement("button", {
      key: item[0],
      className: 'df-admin-navbutton ' + (view === item[0] ? 'is-active' : ''),
      onClick: function () {
        setView(item[0]);
      }
    }, /*#__PURE__*/React.createElement(NavIcon, {
      size: 14
    }), /*#__PURE__*/React.createElement("span", null, item[1]));
  })), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-sidebarfoot"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-userline"
  }, /*#__PURE__*/React.createElement("span", {
    className: "df-admin-avatar"
  }, String(adminUserLabel(currentAdminUser)).slice(0, 1).toUpperCase()), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-username"
  }, adminUserLabel(currentAdminUser)), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-role"
  }, "Administrator"))), /*#__PURE__*/React.createElement("button", {
    className: "df-admin-back",
    onClick: onBack,
    title: "\u8FD4\u56DE\u5DE5\u4F5C\u53F0"
  }, /*#__PURE__*/React.createElement(I.arrowRight, {
    size: 12,
    style: {
      transform: 'rotate(180deg)'
    }
  }), /*#__PURE__*/React.createElement("span", null, "\u8FD4\u56DE\u5DE5\u4F5C\u53F0")))), /*#__PURE__*/React.createElement("main", {
    className: "df-admin-main"
  }, /*#__PURE__*/React.createElement("header", {
    className: "df-admin-header"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-title"
  }, viewTitles[view][0]), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-subtitle"
  }, viewTitles[view][1])), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-headtools"
  }, view === 'overview' ? /*#__PURE__*/React.createElement("select", {
    className: "df-admin-control",
    value: rangeHours,
    onChange: function (e) {
      setRangeHours(Number(e.target.value));
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: "24"
  }, "\u4ECA\u5929"), /*#__PURE__*/React.createElement("option", {
    value: "168"
  }, "\u6700\u8FD1 7 \u5929"), /*#__PURE__*/React.createElement("option", {
    value: "720"
  }, "\u6700\u8FD1 30 \u5929"), /*#__PURE__*/React.createElement("option", {
    value: "0"
  }, "\u6240\u6709\u65F6\u95F4")) : null, updatedAt ? /*#__PURE__*/React.createElement("span", {
    className: "df-admin-updated"
  }, "\u66F4\u65B0\u4E8E ", new Date(updatedAt).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })) : null, /*#__PURE__*/React.createElement("button", {
    className: "df-admin-control",
    onClick: doRefresh,
    disabled: loading
  }, /*#__PURE__*/React.createElement(I.refresh, {
    size: 12
  }), "\u5237\u65B0"))), /*#__PURE__*/React.createElement("div", {
    className: "df-admin-scroll"
  }, /*#__PURE__*/React.createElement("div", {
    className: "df-admin-content"
  }, error ? /*#__PURE__*/React.createElement("div", {
    className: "df-admin-error"
  }, error) : null, view === 'overview' ? renderOverview() : null, view === 'cost' ? renderCostCenter() : null, view === 'tasks' ? renderTasks() : null, view === 'services' ? renderServices() : null, view === 'users' ? /*#__PURE__*/React.createElement(AdminUserManagement, {
    currentUser: user,
    users: users,
    psExpandClients: psExpandClients,
    onReload: function () {
      return loadUsers(showTestUsers);
    },
    showTestUsers: showTestUsers,
    onToggleShowTest: handleToggleShowTestUsers
  }) : null, view === 'skills' ? renderSkills() : null, view === 'memories' ? renderMemories() : null, view === 'audit' ? renderAudit() : null))), /*#__PURE__*/React.createElement(AdminSkillDrawer, {
    skill: selectedSkill,
    detail: skillDetail,
    loading: skillDetailLoading,
    error: skillDetailError,
    onClose: function () {
      setSelectedSkill(null);
    },
    onShowTasks: function (item) {
      setSelectedSkill(null);
      setTaskOffset(0);
      setTaskFilters(Object.assign({}, taskFilters, {
        userId: item.user_id,
        skill: item.name
      }));
      setView('tasks');
    }
  }), /*#__PURE__*/React.createElement(AdminTaskDrawer, {
    task: selectedTask,
    detail: taskDetail,
    loading: taskDetailLoading,
    error: taskDetailError,
    onClose: function () {
      setSelectedTask(null);
    }
  }));
}
window.AdminPage = AdminPage;

// src/InspirationPanel.jsx
// 灵感面板：覆盖在画布区域的浮层
// 布局：顶部栏（tab + 搜索 + 关闭） + 主体瀑布流（4 列） + 详情抽屉（点击图片展开）

const COLUMN_COUNT_DESKTOP = 4;
const COLUMN_GAP = 12;
const COLUMN_MIN_WIDTH = 200;
const PANEL_INSPIRATION_CATEGORIES = [{
  id: 'share_card',
  label: '分享卡片'
}, {
  id: 'moments',
  label: '朋友圈'
}, {
  id: 'poster',
  label: '海报'
}, {
  id: 'long_image',
  label: '长图文'
}, {
  id: 'detail_page',
  label: '详情页'
}, {
  id: 'main_image',
  label: '主图'
}, {
  id: 'scene_compose',
  label: '场景合成'
}, {
  id: 'ai_model',
  label: 'AI模特'
}, {
  id: 'ai_tryon',
  label: 'AI换装'
}, {
  id: 'ai_wearable',
  label: 'AI穿戴'
}, {
  id: 'ai_pose',
  label: 'AI裂变姿势'
}];
const PANEL_INSPIRATION_TABS = [{
  id: 'all',
  label: '全部'
}, {
  id: 'mine',
  label: '我发布的'
}, {
  id: 'favorite',
  label: '我收藏的'
}].concat(PANEL_INSPIRATION_CATEGORIES);
const InspirationPanel = ({
  open = true,
  onClose,
  onUsePrompt
}) => {
  const [tab, setTab] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [posts, setPosts] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [detailPost, setDetailPost] = React.useState(null);
  const [ratios, setRatios] = React.useState({}); // postId -> width/height
  const containerRef = React.useRef(null);
  const [containerWidth, setContainerWidth] = React.useState(0);
  const loadIdRef = React.useRef(0);
  const openRef = React.useRef(open);
  openRef.current = open;

  // ESC 快捷键关闭
  React.useEffect(function () {
    if (!open) return;
    const onKeyDown = function (e) {
      if (e.key === 'Escape') {
        if (detailPost) {
          setDetailPost(null);
        } else if (onClose) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return function () {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, detailPost, onClose]);

  // 跟踪主区域宽度
  React.useEffect(function () {
    if (!containerRef.current) return;
    const el = containerRef.current;
    const ro = new ResizeObserver(function (entries) {
      for (const e of entries) setContainerWidth(e.contentRect.width);
    });
    ro.observe(el);
    setContainerWidth(el.clientWidth);
    return function () {
      ro.disconnect();
    };
  }, []);

  // 加载列表
  const loadPosts = React.useCallback(function () {
    const myLoadId = ++loadIdRef.current;
    setLoading(true);
    setError(null);
    var options = {
      mine: tab === 'mine',
      favorite: tab === 'favorite',
      category: PANEL_INSPIRATION_CATEGORIES.some(function (c) {
        return c.id === tab;
      }) ? tab : '',
      search: search.trim()
    };
    window.API.listInspiration(80, 0, options).then(function (rows) {
      if (myLoadId !== loadIdRef.current) return;
      setPosts(rows || []);
    }).catch(function (e) {
      if (myLoadId !== loadIdRef.current) return;
      setError(true);
      if (openRef.current) window.dfError(e, '灵感列表暂时无法加载，请稍后再试。');
      setPosts([]);
    }).finally(function () {
      if (myLoadId === loadIdRef.current) setLoading(false);
    });
  }, [tab, search]);
  React.useEffect(function () {
    if (open) loadPosts();
  }, [loadPosts, open]);

  // 搜索过滤
  const setRatio = React.useCallback(function (postId, ratio) {
    setRatios(function (prev) {
      if (prev[postId] === ratio) return prev;
      return Object.assign({}, prev, {
        [postId]: ratio
      });
    });
  }, []);
  const filtered = React.useMemo(function () {
    if (!search.trim()) return posts;
    const q = search.trim().toLowerCase();
    return posts.filter(function (p) {
      return (p.prompt || '').toLowerCase().includes(q) || (p.vlm_prompt || '').toLowerCase().includes(q) || (p.vlm_description || '').toLowerCase().includes(q) || Array.isArray(p.tags) && p.tags.join(' ').toLowerCase().includes(q);
    });
  }, [posts, search]);

  // 瀑布流分列（按图片宽高比，优先后端返回的尺寸）
  const waterFallCols = React.useMemo(function () {
    const colCount = containerWidth ? Math.max(1, Math.min(COLUMN_COUNT_DESKTOP, Math.floor((containerWidth + COLUMN_GAP) / (COLUMN_MIN_WIDTH + COLUMN_GAP)))) : COLUMN_COUNT_DESKTOP;
    const colWidth = containerWidth ? Math.floor((containerWidth - COLUMN_GAP * (colCount - 1)) / colCount) : 0;
    const cols = Array.from({
      length: colCount
    }, function () {
      return {
        items: [],
        height: 0
      };
    });
    filtered.forEach(function (post) {
      const ratio = post.width && post.height ? post.width / post.height : ratios[post.id] || 1;
      const itemHeight = colWidth > 0 ? colWidth / ratio : colWidth;
      let minIdx = 0;
      for (let i = 1; i < colCount; i++) {
        if (cols[i].height < cols[minIdx].height) minIdx = i;
      }
      cols[minIdx].items.push({
        post: post,
        height: itemHeight
      });
      cols[minIdx].height += itemHeight + COLUMN_GAP;
    });
    return {
      colCount: colCount,
      cols: cols
    };
  }, [filtered, containerWidth, ratios]);

  // 关闭详情
  const closeDetail = React.useCallback(function () {
    setDetailPost(null);
  }, []);

  // 下架自己的
  const handleUnpublish = React.useCallback(async function (post) {
    if (!(await window.dfConfirm({
      title: '下架这条灵感？',
      message: '下架后其他人将看不到这张图。',
      confirmText: '下架',
      danger: true
    }))) return;
    window.API.unpublishInspiration(post.id).then(function () {
      setPosts(function (prev) {
        return prev.filter(function (p) {
          return p.id !== post.id;
        });
      });
      if (detailPost && detailPost.id === post.id) closeDetail();
    }).catch(function (e) {
      window.dfToast('下架失败：' + (e.message || '未知错误'), {
        tone: 'danger'
      });
    });
  }, [detailPost, closeDetail]);
  const toggleFavorite = React.useCallback(function (post) {
    if (!post || !post.id) return;
    const next = !post.favorited;
    const apiCall = next ? window.API.favoriteInspiration : window.API.unfavoriteInspiration;
    setPosts(function (prev) {
      if (!next && tab === 'favorite') {
        return prev.filter(function (p) {
          return p.id !== post.id;
        });
      }
      return prev.map(function (p) {
        return p.id === post.id ? Object.assign({}, p, {
          favorited: next
        }) : p;
      });
    });
    if (detailPost && detailPost.id === post.id) {
      setDetailPost(Object.assign({}, detailPost, {
        favorited: next
      }));
    }
    apiCall(post.id).catch(function (e) {
      setPosts(function (prev) {
        if (!next && tab === 'favorite') {
          return [Object.assign({}, post, {
            favorited: !next
          })].concat(prev);
        }
        return prev.map(function (p) {
          return p.id === post.id ? Object.assign({}, p, {
            favorited: !next
          }) : p;
        });
      });
      if (detailPost && detailPost.id === post.id) {
        setDetailPost(Object.assign({}, detailPost, {
          favorited: !next
        }));
      }
      window.dfToast((next ? '收藏' : '取消收藏') + '失败：' + (e.message || '未知错误'), {
        tone: 'danger'
      });
    });
  }, [detailPost, tab]);

  // 点击图片 → 加载完整详情
  const openDetail = React.useCallback(function (post) {
    window.API.getInspiration(post.id).then(function (full) {
      setDetailPost(full || post);
    }).catch(function () {
      setDetailPost(post);
    });
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: 'var(--panel-2)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '0 16px',
      background: 'var(--panel)',
      borderBottom: '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 15,
      overflowX: 'auto',
      flex: '1 1 auto',
      minWidth: 0,
      alignSelf: 'stretch',
      alignItems: 'center'
    },
    className: "inspiration-tab-scroll"
  }, PANEL_INSPIRATION_TABS.map(function (t) {
    const active = tab === t.id;
    return React.createElement('button', {
      key: t.id,
      onClick: function () {
        setTab(t.id);
      },
      style: {
        height: '100%',
        padding: '0 1px',
        borderRadius: 0,
        border: 'none',
        borderBottom: '2px solid ' + (active ? 'var(--ink)' : 'transparent'),
        background: 'transparent',
        color: active ? 'var(--ink)' : 'var(--ink-2)',
        fontSize: 12,
        fontWeight: active ? 600 : 400,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transform: 'translateY(1px)'
      }
    }, t.label);
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '5px 10px',
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      width: 170,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(I.search, {
    size: 12,
    style: {
      color: 'var(--ink-3)'
    }
  }), /*#__PURE__*/React.createElement("input", {
    value: search,
    placeholder: "\u641C\u7D22 prompt / \u6807\u7B7E\u2026",
    style: {
      flex: 1,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      fontSize: 12,
      color: 'var(--ink)'
    },
    onChange: function (e) {
      setSearch(e.target.value);
    }
  })), /*#__PURE__*/React.createElement("button", {
    onClick: function () {
      loadPosts();
    },
    title: "\u5237\u65B0",
    style: {
      width: 28,
      height: 28,
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.refresh, {
    size: 12
  })), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    title: "\u5173\u95ED\u7075\u611F",
    style: {
      width: 28,
      height: 28,
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 12
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minHeight: 0,
      overflowY: 'auto',
      padding: 16
    }
  }, error && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: loadPosts,
    style: {
      padding: 12,
      color: 'var(--ink-3)',
      fontSize: 12
    }
  }, "\u91CD\u65B0\u52A0\u8F7D"), !error && loading && filtered.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 24,
      color: 'var(--ink-3)',
      fontSize: 12,
      textAlign: 'center'
    }
  }, "\u52A0\u8F7D\u4E2D\u2026"), !error && !loading && filtered.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 40,
      color: 'var(--ink-3)',
      fontSize: 12,
      textAlign: 'center'
    }
  }, tab === 'mine' ? '你还没有发布过灵感' : tab === 'favorite' ? '你还没有收藏灵感' : '还没有灵感，去生张图试试吧'), filtered.length > 0 && (() => {
    // cols 已经在 useMemo 中算好
    return React.createElement('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(' + waterFallCols.colCount + ', minmax(0, 1fr))',
        gap: COLUMN_GAP,
        alignItems: 'flex-start'
      }
    }, waterFallCols.cols.map(function (col, ci) {
      return React.createElement('div', {
        key: ci,
        style: {
          display: 'flex',
          flexDirection: 'column',
          gap: COLUMN_GAP,
          minWidth: 0
        }
      }, col.items.map(function (item) {
        return React.createElement(InspirationCard, {
          key: item.post.id,
          post: item.post,
          height: item.height,
          onRatioLoad: setRatio,
          onOpen: function () {
            openDetail(item.post);
          },
          onToggleFavorite: toggleFavorite
        });
      }));
    }));
  })()), detailPost && /*#__PURE__*/React.createElement(InspirationDetail, {
    post: detailPost,
    onClose: closeDetail,
    onUsePrompt: onUsePrompt,
    onToggleFavorite: toggleFavorite,
    onUnpublish: detailPost.can_manage ? handleUnpublish : null
  }));
};
const InspirationCard = ({
  post,
  height,
  onRatioLoad,
  onOpen,
  onToggleFavorite
}) => {
  return React.createElement('div', {
    role: 'button',
    tabIndex: 0,
    onClick: onOpen,
    onKeyDown: function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen && onOpen();
      }
    },
    style: {
      width: '100%',
      display: 'block',
      padding: 0,
      border: '1px solid var(--line-2)',
      borderRadius: 10,
      background: 'var(--panel)',
      cursor: 'pointer',
      overflow: 'hidden',
      textAlign: 'left',
      transition: 'transform 120ms, box-shadow 120ms',
      position: 'relative'
    },
    onMouseEnter: function (e) {
      e.currentTarget.style.transform = 'translateY(-2px)';
      e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.08)';
    },
    onMouseLeave: function (e) {
      e.currentTarget.style.transform = 'none';
      e.currentTarget.style.boxShadow = 'none';
    }
  }, React.createElement('div', {
    style: {
      position: 'relative'
    }
  }, React.createElement('img', {
    src: post.image_url,
    alt: post.prompt,
    loading: 'lazy',
    onLoad: function (e) {
      const img = e.currentTarget;
      if (img.naturalWidth && img.naturalHeight && onRatioLoad) {
        onRatioLoad(post.id, img.naturalWidth / img.naturalHeight);
      }
    },
    style: height ? {
      width: '100%',
      height: height + 'px',
      objectFit: 'cover',
      display: 'block',
      background: 'var(--panel-2)'
    } : {
      width: '100%',
      display: 'block',
      background: 'var(--panel-2)'
    }
  }), React.createElement('button', {
    type: 'button',
    title: post.favorited ? '取消收藏这张图' : '收藏这张图',
    'aria-label': post.favorited ? '取消收藏这张图' : '收藏这张图',
    onClick: function (e) {
      e.preventDefault();
      e.stopPropagation();
      onToggleFavorite && onToggleFavorite(post);
    },
    onMouseEnter: function (e) {
      e.currentTarget.style.transform = post.favorited ? 'scale(1.08)' : 'scale(1.06)';
    },
    onMouseLeave: function (e) {
      e.currentTarget.style.transform = post.favorited ? 'scale(1.04)' : 'scale(1)';
    },
    onMouseDown: function (e) {
      e.currentTarget.style.transform = 'scale(0.94)';
    },
    onMouseUp: function (e) {
      e.currentTarget.style.transform = post.favorited ? 'scale(1.08)' : 'scale(1.06)';
    },
    style: {
      position: 'absolute',
      right: 8,
      top: 8,
      width: 28,
      height: 28,
      borderRadius: 999,
      border: post.favorited ? '1px solid oklch(0.74 0.16 35)' : '1px solid rgba(255,255,255,0.72)',
      background: post.favorited ? 'oklch(0.62 0.18 35)' : 'rgba(255,255,255,0.84)',
      color: post.favorited ? '#fff' : 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer',
      backdropFilter: 'blur(8px)',
      boxShadow: post.favorited ? '0 8px 18px rgba(190,72,45,0.28)' : '0 4px 12px rgba(15,23,42,0.10)',
      transform: post.favorited ? 'scale(1.04)' : 'scale(1)',
      transition: 'background 140ms, color 140ms, border-color 140ms, box-shadow 140ms, transform 140ms'
    }
  }, React.createElement(I.heart, {
    size: post.favorited ? 14 : 13
  }))));
};
const InspirationDetail = ({
  post,
  onClose,
  onUsePrompt,
  onToggleFavorite,
  onUnpublish
}) => {
  const [entered, setEntered] = React.useState(false);
  React.useEffect(function () {
    var raf = requestAnimationFrame(function () {
      setEntered(true);
    });
    return function () {
      cancelAnimationFrame(raf);
    };
  }, []);
  const [describing, setDescribing] = React.useState(false);
  const [localPost, setLocalPost] = React.useState(post);
  React.useEffect(function () {
    setLocalPost(post);
  }, [post]);
  const activePost = localPost || post;
  const handleDescribe = React.useCallback(function () {
    if (!activePost || !activePost.id) return;
    setDescribing(true);
    window.API.describeInspiration(activePost.id).then(function (res) {
      setLocalPost(function (prev) {
        return Object.assign({}, prev || activePost, {
          vlm_prompt: res.prompt || '',
          vlm_description: res.description || ''
        });
      });
    }).catch(function (e) {
      window.dfError(e, '图片暂时无法分析，请稍后重试。');
    }).finally(function () {
      setDescribing(false);
    });
  }, [activePost]);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    onClick: onClose,
    style: {
      position: 'absolute',
      inset: 0,
      background: 'rgba(0,0,0,0.32)',
      zIndex: 20,
      opacity: entered ? 1 : 0,
      transition: 'opacity 180ms ease'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      width: 420,
      zIndex: 21,
      background: 'var(--panel)',
      borderLeft: '1px solid var(--line)',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: entered ? '-8px 0 28px rgba(0,0,0,0.14)' : 'none',
      transform: entered ? 'translateX(0)' : 'translateX(100%)',
      transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 220ms ease'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      padding: '0 14px',
      gap: 8,
      borderBottom: '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: 'var(--ink)'
    }
  }, "\u7075\u611F\u8BE6\u60C5"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    onClick: function () {
      onToggleFavorite && onToggleFavorite(activePost);
      setLocalPost(Object.assign({}, activePost, {
        favorited: !activePost.favorited
      }));
    },
    style: {
      height: 28,
      padding: '0 9px',
      borderRadius: 6,
      background: activePost.favorited ? 'oklch(0.96 0.04 35)' : 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      color: activePost.favorited ? 'var(--warn)' : 'var(--ink-2)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      cursor: 'pointer',
      fontSize: 11
    }
  }, /*#__PURE__*/React.createElement(I.heart, {
    size: 12
  }), activePost.favorited ? '已收藏' : '收藏'), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      width: 28,
      height: 28,
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      color: 'var(--ink-2)',
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(I.close, {
    size: 12
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: activePost.full_image_url || activePost.image_url,
    alt: activePost.prompt,
    style: {
      width: '100%',
      maxHeight: 360,
      objectFit: 'contain',
      borderRadius: 8,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      display: 'block'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflowY: 'auto',
      padding: '0 14px 14px'
    }
  }, activePost.original_prompt && activePost.original_prompt !== activePost.prompt ? /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      marginBottom: 4
    },
    className: "mono"
  }, "\u539F\u59CB\u8F93\u5165"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--ink-2)',
      lineHeight: 1.55,
      padding: '8px 10px',
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word'
    }
  }, activePost.original_prompt)) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      marginBottom: 4
    },
    className: "mono"
  }, "\u751F\u6210 Prompt"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--ink)',
      lineHeight: 1.55,
      padding: '8px 10px',
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word'
    }
  }, activePost.resolved_prompt || activePost.prompt || '（无）')), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    },
    className: "mono"
  }, "VLM \u53CD\u63A8 Prompt"), /*#__PURE__*/React.createElement("button", {
    onClick: handleDescribe,
    disabled: describing,
    style: {
      height: 22,
      padding: '0 8px',
      borderRadius: 999,
      background: 'var(--panel)',
      color: 'var(--ink-2)',
      border: '1px solid var(--line)',
      fontSize: 11,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      cursor: describing ? 'default' : 'pointer',
      opacity: describing ? 0.65 : 1
    }
  }, /*#__PURE__*/React.createElement(I.eye, {
    size: 11
  }), describing ? '分析中' : activePost.vlm_prompt ? '重新反推' : '反推')), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: activePost.vlm_prompt ? 'var(--ink)' : 'var(--ink-3)',
      lineHeight: 1.55,
      padding: '8px 10px',
      borderRadius: 6,
      background: 'var(--panel-2)',
      border: '1px solid var(--line-2)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      minHeight: 42
    }
  }, activePost.vlm_prompt || (describing ? '正在分析图片并生成可复用 prompt…' : '尚未反推。点击右上角“反推”，用 VLM 从图片生成更详细的复刻 prompt。'))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 12
    }
  }, [['分类', activePost.category_label || '分享卡片'], ['模型', activePost.model], ['尺寸', activePost.size], ['分辨率', activePost.resolution || '默认'], activePost.has_ref ? ['参考图', '有'] : null].filter(Boolean).map(function (item, i) {
    return React.createElement('span', {
      key: i,
      className: 'mono',
      style: {
        fontSize: 11,
        padding: '3px 8px',
        borderRadius: 4,
        background: 'var(--panel-2)',
        border: '1px solid var(--line-2)',
        color: 'var(--ink-2)'
      }
    }, item[0] + '：' + item[1]);
  })), Array.isArray(activePost.tags) && activePost.tags.length > 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 5,
      marginBottom: 12
    }
  }, activePost.tags.map(function (tag) {
    return React.createElement('span', {
      key: tag,
      style: {
        fontSize: 11,
        color: 'var(--ink-2)',
        padding: '3px 8px',
        borderRadius: 999,
        background: 'var(--panel-2)',
        border: '1px solid var(--line-2)'
      }
    }, '#' + tag);
  })) : null), /*#__PURE__*/React.createElement("div", {
    style: {
      flexShrink: 0,
      padding: 12,
      borderTop: '1px solid var(--line)',
      display: 'flex',
      flexDirection: 'column',
      gap: 7
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: function () {
      const finalPrompt = activePost.vlm_prompt || activePost.resolved_prompt || activePost.prompt || activePost.original_prompt || '';
      const promptSource = activePost.vlm_prompt ? 'vlm' : activePost.resolved_prompt ? 'resolved' : 'original';
      onUsePrompt(Object.assign({}, activePost, {
        prompt: finalPrompt,
        prompt_source: promptSource
      }));
    },
    style: {
      flex: 1,
      height: 36,
      padding: '0 14px',
      borderRadius: 6,
      background: 'var(--ink)',
      color: 'white',
      border: '1px solid var(--ink)',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(I.sparkles, {
    size: 12
  }), activePost.vlm_prompt ? '用反推 Prompt 生成同款' : activePost.resolved_prompt ? '用生成 Prompt 生成同款' : '用原始 Prompt 生成同款'), onUnpublish && /*#__PURE__*/React.createElement("button", {
    onClick: function () {
      onUnpublish(post);
    },
    style: {
      height: 36,
      padding: '0 12px',
      borderRadius: 6,
      background: 'var(--panel)',
      color: 'var(--warn)',
      border: '1px solid var(--line)',
      fontSize: 12,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      cursor: 'pointer'
    }
  }, "\u4E0B\u67B6")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--ink-3)',
      lineHeight: 1.4
    }
  }, "\u5F53\u524D\u4F18\u5148\u4F7F\u7528 VLM \u53CD\u63A8 Prompt\uFF1B\u6CA1\u6709\u53CD\u63A8\u7ED3\u679C\u65F6\u4F7F\u7528\u751F\u6210\u65F6\u7684\u5B8C\u6574 Prompt\uFF0C\u518D\u515C\u5E95\u539F\u59CB\u8F93\u5165\u3002"))));
};
window.InspirationPanel = InspirationPanel;

// src/WhatsNewModal.jsx
// What's New update card — each release version shows once after login

const WHATS_NEW_SEEN_KEY = 'designflow_whats_new_seen';
const markWhatsNewSeen = function (version) {
  const value = String(version || '').trim();
  if (!value) return;
  try {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, value);
  } catch (e) {}
};
const getSeenWhatsNewVersion = function () {
  try {
    return String(localStorage.getItem(WHATS_NEW_SEEN_KEY) || '').trim();
  } catch (e) {
    return '';
  }
};
const WhatsNewFeatureIcon = ({
  type
}) => {
  const wrap = {
    width: 36,
    height: 36,
    borderRadius: 10,
    background: 'var(--accent-soft)',
    color: 'var(--accent-ink)',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    alignSelf: 'center'
  };
  let glyph = null;
  if (type === 'image') {
    glyph = React.createElement(I.image, {
      size: 16,
      stroke: 1.7
    });
  } else if (type === 'agent') {
    glyph = React.createElement(I.user, {
      size: 16,
      stroke: 1.7
    });
  } else if (type === 'pages') {
    glyph = React.createElement(I.grid, {
      size: 16,
      stroke: 1.7
    });
  } else if (type === 'sparkles') {
    glyph = React.createElement(I.sparkles, {
      size: 16,
      stroke: 1.7
    });
  } else if (type === 'canvas') {
    glyph = React.createElement(I.layers, {
      size: 16,
      stroke: 1.7
    });
  } else if (type === 'move') {
    glyph = React.createElement(I.dims, {
      size: 16,
      stroke: 1.7
    });
  } else {
    glyph = React.createElement(I.zap, {
      size: 16,
      stroke: 1.7
    });
  }
  return React.createElement('div', {
    style: wrap
  }, glyph);
};
const WhatsNewModal = ({
  release,
  onClose
}) => {
  if (!release) return null;
  const features = Array.isArray(release.features) ? release.features : [];
  const versionLabel = [release.version, release.date].filter(Boolean).join(' · ');

  // 用户确认后写入当前版本；同一 version 之后不再弹出
  const dismiss = function () {
    markWhatsNewSeen(release.version);
    if (onClose) onClose();
  };
  const openChangelog = function () {
    const raw = String(release.changelogUrl || 'changelog.html').trim() || 'changelog.html';
    try {
      // 相对路径基于当前页面（通常 /ui/），确保站内 changelog.html 可正确解析
      const url = new URL(raw, window.location.href).toString();
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      window.open(raw, '_blank', 'noopener,noreferrer');
    }
  };
  return React.createElement('div', {
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 240,
      display: 'grid',
      placeItems: 'center',
      padding: 20,
      background: 'rgba(40, 42, 48, 0.48)'
    },
    onClick: function (e) {
      if (e.target === e.currentTarget) dismiss();
    }
  }, React.createElement('div', {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': release.title || '更新提示',
    style: {
      width: 'min(420px, calc(100vw - 40px))',
      background: 'var(--panel)',
      borderRadius: 20,
      boxShadow: '0 24px 64px rgba(20, 22, 40, 0.18), 0 2px 8px rgba(20, 22, 40, 0.06)',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    },
    onClick: function (e) {
      e.stopPropagation();
    }
  }, React.createElement('div', {
    style: {
      padding: '22px 22px 8px',
      position: 'relative'
    }
  }, React.createElement('div', {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 18
    }
  }, React.createElement('div', {
    style: {
      width: 40,
      height: 40,
      borderRadius: 12,
      background: 'var(--ink)',
      color: 'var(--panel)',
      display: 'grid',
      placeItems: 'center'
    }
  }, React.createElement(I.sparkles, {
    size: 18,
    stroke: 1.8
  })), React.createElement('button', {
    type: 'button',
    onClick: dismiss,
    'aria-label': '关闭',
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      display: 'grid',
      placeItems: 'center',
      color: 'var(--ink-3)',
      cursor: 'pointer',
      marginTop: -2,
      marginRight: -4
    }
  }, React.createElement(I.close, {
    size: 15,
    stroke: 1.8
  }))), React.createElement('div', {
    style: {
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: '-0.02em',
      color: 'var(--ink)',
      lineHeight: 1.25,
      marginBottom: 6
    }
  }, release.title || 'XLJ Studio 更新了'), versionLabel ? React.createElement('div', {
    style: {
      fontSize: 12,
      color: 'var(--ink-3)',
      letterSpacing: '-0.01em',
      marginBottom: 18
    }
  }, versionLabel) : null, React.createElement('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      paddingBottom: 8
    }
  }, features.map(function (item, idx) {
    return React.createElement('div', {
      key: item.title || idx,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }
    }, React.createElement(WhatsNewFeatureIcon, {
      type: item.icon
    }), React.createElement('div', {
      style: {
        minWidth: 0,
        flex: 1,
        paddingTop: 1
      }
    }, React.createElement('div', {
      style: {
        fontSize: 13,
        fontWeight: 650,
        color: 'var(--ink)',
        letterSpacing: '-0.01em',
        lineHeight: 1.3,
        marginBottom: 3
      }
    }, item.title || ''), item.desc ? React.createElement('div', {
      style: {
        fontSize: 12,
        color: 'var(--ink-2)',
        lineHeight: 1.55,
        letterSpacing: '-0.005em'
      }
    }, item.desc) : null));
  }))), React.createElement('div', {
    style: {
      borderTop: '1px solid var(--line)',
      padding: '14px 18px 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 8,
      background: 'var(--panel)'
    }
  }, React.createElement('button', {
    type: 'button',
    onClick: openChangelog,
    style: {
      height: 34,
      padding: '0 14px',
      borderRadius: 10,
      border: '1px solid var(--line)',
      background: 'var(--panel)',
      color: 'var(--ink-2)',
      fontSize: 12,
      fontWeight: 550,
      cursor: 'pointer',
      letterSpacing: '-0.01em'
    }
  }, '更新日志'), React.createElement('button', {
    type: 'button',
    onClick: dismiss,
    style: {
      height: 34,
      padding: '0 16px',
      borderRadius: 10,
      border: '1px solid var(--ink)',
      background: 'var(--ink)',
      color: 'var(--panel)',
      fontSize: 12,
      fontWeight: 650,
      cursor: 'pointer',
      letterSpacing: '-0.01em'
    }
  }, '我知道了'))));
};

// 仅当 whats-new.json 的 version 与本地已确认版本不同时弹出
const shouldShowWhatsNew = function (release) {
  if (!release) return false;
  const version = String(release.version || '').trim();
  if (!version) return false;
  return getSeenWhatsNewVersion() !== version;
};
const loadWhatsNewRelease = function () {
  return fetch('whats-new.json', {
    cache: 'no-cache'
  }).then(function (res) {
    if (!res.ok) throw new Error('whats-new fetch failed');
    return res.json();
  }).catch(function () {
    return null;
  });
};
window.WhatsNewModal = WhatsNewModal;
window.shouldShowWhatsNew = shouldShowWhatsNew;
window.loadWhatsNewRelease = loadWhatsNewRelease;
window.markWhatsNewSeen = markWhatsNewSeen;
window.WHATS_NEW_SEEN_KEY = WHATS_NEW_SEEN_KEY;

// src/app.jsx
// App root - wires panels + overlays + host communication

const LAST_USERNAME_KEY = 'designflow_last_username';
const CHAT_WIDTH_KEY = 'designflow_chat_width';
const TEMPLATE_HINT_KEY = 'designflow_template_hint_shown';
const CHAT_WIDTH_MIN = 320;
const CHAT_WIDTH_MAX = 600;
const isTypingTarget = el => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
const LiteLoginGate = ({
  onLogin,
  loading,
  initialName,
  reauth
}) => {
  const [name, setName] = React.useState(initialName || '');
  const [password, setPassword] = React.useState('');
  React.useEffect(() => {
    setName(initialName || '');
  }, [initialName]);
  const submit = async () => {
    const clean = name.trim();
    if (!clean || !password.trim() || loading) return;
    await onLogin(clean, password.trim());
  };
  const [showPwd, setShowPwd] = React.useState(false);
  const canSubmit = !!name.trim() && !!password.trim() && !loading;
  return /*#__PURE__*/React.createElement("div", {
    className: "lg-root"
  }, /*#__PURE__*/React.createElement("style", null, `
        .lg-root { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; overflow: hidden;
          font-family: 'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif;
          -webkit-font-smoothing: antialiased; background: var(--bg); }
        .lg-root::before { content: ''; position: absolute; inset: 0; pointer-events: none;
          background-image: radial-gradient(oklch(0.18 0.01 260 / .09) 1px, transparent 1px); background-size: 22px 22px;
          -webkit-mask-image: radial-gradient(ellipse 60% 55% at 50% 50%, #000 0%, transparent 100%);
                  mask-image: radial-gradient(ellipse 60% 55% at 50% 50%, #000 0%, transparent 100%); }
        @keyframes lg-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
        .lg-card { position: relative; width: min(400px, calc(100vw - 32px)); box-sizing: border-box; padding: 36px 32px 26px;
          border-radius: 18px; background: var(--panel); border: 1px solid var(--line);
          box-shadow: 0 1px 2px rgba(20,22,40,.04), 0 20px 48px rgba(20,22,40,.08);
          display: flex; flex-direction: column; gap: 16px; animation: lg-in .45s cubic-bezier(.2,.8,.2,1); }
        .lg-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 6px; }
        .lg-logo { width: 40px; height: 40px; border-radius: 11px; display: grid; place-items: center; color: #fff; flex: none;
          background: linear-gradient(135deg, var(--ink) 0%, oklch(0.28 0.04 275) 100%);
          box-shadow: 0 6px 16px rgba(20,22,40,.22); }
        .lg-brandname { font-size: 18px; font-weight: 600; letter-spacing: -0.01em; color: var(--ink); line-height: 1.2; }
        .lg-brandmeta { font-size: 11px; color: var(--ink-3); letter-spacing: .04em; margin-top: 2px; }
        .lg-title { font-size: 24px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.25; color: var(--ink); margin: 0; }
        .lg-sub { font-size: 13px; color: var(--ink-3); line-height: 1.6; margin-top: 6px; }
        .lg-field { position: relative; }
        .lg-input { width: 100%; box-sizing: border-box; height: 44px; border-radius: 10px; border: 1px solid var(--line);
          background: var(--panel-2); color: var(--ink); padding: 0 14px; font-size: 13px; font-family: inherit; outline: none;
          transition: border-color .15s, box-shadow .15s, background .15s; }
        .lg-input.has-eye { padding-right: 44px; }
        .lg-input::placeholder { color: var(--ink-3); }
        .lg-input:hover { border-color: oklch(0.85 0.006 260); }
        .lg-input:focus { border-color: var(--ink); background: var(--panel); box-shadow: 0 0 0 3px oklch(0.18 0.01 260 / .08); }
        .lg-eye { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border-radius: 8px;
          display: grid; place-items: center; color: var(--ink-3); background: transparent; border: 0; cursor: pointer; }
        .lg-eye:hover { color: var(--ink); background: var(--line-2); }
        .lg-btn { height: 44px; border-radius: 10px; border: 0; color: #fff; font-size: 13px; font-weight: 600; font-family: inherit; letter-spacing: .02em;
          background: var(--ink); cursor: pointer; margin-top: 2px; transition: transform .12s, box-shadow .15s, background .15s; }
        .lg-btn:hover:not(:disabled) { background: oklch(0.26 0.02 260); transform: translateY(-1px); box-shadow: 0 8px 18px rgba(20,22,40,.2); }
        .lg-btn:active:not(:disabled) { transform: translateY(0); box-shadow: none; }
        .lg-btn:disabled { background: var(--line); color: rgba(255,255,255,.95); cursor: default; }
        .lg-foot { text-align: center; font-size: 12px; color: var(--ink-3); letter-spacing: .02em; padding-top: 4px; }
      `), /*#__PURE__*/React.createElement("form", {
    className: "lg-card",
    onSubmit: e => {
      e.preventDefault();
      submit();
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "lg-brand"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lg-logo"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "20",
    height: "20",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.2",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M4 20 V6 M4 6 C10 6, 10 14, 16 14 C22 14, 22 6, 20 6"
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "lg-brandname"
  }, "XLJ Studio"), /*#__PURE__*/React.createElement("div", {
    className: "lg-brandmeta"
  }, "\u946B\u4E50\u7EAAAI\u89C6\u89C9\u521B\u4F5C\u5E73\u53F0"))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "lg-title"
  }, reauth ? '登录已失效' : '欢迎回来'), /*#__PURE__*/React.createElement("div", {
    className: "lg-sub"
  }, reauth ? '重新登录后继续，当前画布会保留。' : '登录后进入 AI 电商设计工作台。')), /*#__PURE__*/React.createElement("div", {
    className: "lg-field"
  }, /*#__PURE__*/React.createElement("input", {
    className: "lg-input",
    value: name,
    onChange: e => setName(e.target.value),
    placeholder: "\u7528\u6237\u540D",
    autoComplete: "username",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "lg-field"
  }, /*#__PURE__*/React.createElement("input", {
    className: "lg-input has-eye",
    type: showPwd ? 'text' : 'password',
    value: password,
    onChange: e => setPassword(e.target.value),
    placeholder: "\u5BC6\u7801",
    autoComplete: "current-password"
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "lg-eye",
    tabIndex: -1,
    onClick: () => setShowPwd(v => !v),
    "aria-label": showPwd ? '隐藏密码' : '显示密码'
  }, /*#__PURE__*/React.createElement("svg", {
    width: "18",
    height: "18",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, showPwd ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M17.94 17.94A10.9 10.9 0 0 1 12 20c-7 0-11-8-11-8a19.8 19.8 0 0 1 5.06-5.94M9.9 4.24A10.9 10.9 0 0 1 12 4c7 0 11 8 11 8a19.7 19.7 0 0 1-3.17 4.19M1 1l22 22"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M14.12 14.12a3 3 0 1 1-4.24-4.24"
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  }))))), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "lg-btn",
    disabled: !canSubmit
  }, loading ? '登录中...' : reauth ? '重新登录' : '进入工作台'), /*#__PURE__*/React.createElement("div", {
    className: "lg-foot"
  }, "AI \u9A71\u52A8\xB7\u5173\u8054\u672C\u5730\u7D20\u6750\u5E93\xB7\u56E2\u961F\u5171\u4EAB")));
};
const ConnectionStatus = () => {
  const monitor = window.DesignflowConnection;
  const [state, setState] = React.useState(() => monitor ? monitor.getSnapshot() : {
    status: 'online'
  });
  React.useEffect(() => monitor ? monitor.subscribe(setState) : undefined, [monitor]);
  const messages = {
    offline: '网络已断开，正在等待重连…',
    reconnecting: '连接中断，正在重连…',
    recovering: '连接已恢复，正在恢复任务状态…',
    restored: '连接已恢复'
  };
  const message = messages[state.status];
  React.useEffect(() => {
    if (message) window.DesignflowFeedback.show(message, {
      key: 'connection',
      tone: state.status === 'restored' ? 'ok' : 'info',
      persistent: state.status !== 'restored'
    });else window.DesignflowFeedback.resolve('connection');
  }, [message, state.status]);
  React.useEffect(() => () => window.DesignflowFeedback.resolve('connection'), []);
  return null;
};
const FlipStage = ({
  inspirationOpen,
  childrenA,
  childrenB
}) => {
  const stageRef = React.useRef(null);
  const panelARef = React.useRef(null);
  const panelBRef = React.useRef(null);
  const currentRef = React.useRef(inspirationOpen ? 'B' : 'A');
  const isFirstMount = React.useRef(true);
  React.useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const target = inspirationOpen ? 'B' : 'A';
    if (currentRef.current === target) return;
    const forward = target === 'B';
    const from = forward ? panelARef.current : panelBRef.current;
    const to = forward ? panelBRef.current : panelARef.current;
    const reduceMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !from || !to) {
      if (from) from.className = 'designflow-panel';
      if (to) to.className = 'designflow-panel active';
      currentRef.current = target;
      return;
    }
    if (stageRef.current) {
      stageRef.current.style.setProperty('--dir', forward ? '1' : '-1');
    }
    to.className = 'designflow-panel active entering';
    from.className = 'designflow-panel active leaving';
    const onAnimEnd = e => {
      if (e.target !== from) return;
      from.removeEventListener('animationend', onAnimEnd);
      from.className = 'designflow-panel';
      to.className = 'designflow-panel active';
      currentRef.current = target;
    };
    from.addEventListener('animationend', onAnimEnd);
    return () => {
      from.removeEventListener('animationend', onAnimEnd);
    };
  }, [inspirationOpen]);
  return /*#__PURE__*/React.createElement("div", {
    className: "designflow-stage-wrap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "designflow-stage",
    ref: stageRef
  }, /*#__PURE__*/React.createElement("div", {
    ref: panelARef,
    className: `designflow-panel ${!inspirationOpen ? 'active' : ''}`
  }, childrenA), /*#__PURE__*/React.createElement("div", {
    ref: panelBRef,
    className: `designflow-panel ${inspirationOpen ? 'active' : ''}`
  }, childrenB)));
};
const App = () => {
  const [activeTemplate, setActiveTemplate] = React.useState(TEMPLATES[0]);
  const [resultTemplate, setResultTemplate] = React.useState(null);
  // 画布指令排队：同一次渲染里连续下发的多条指令（例如 Agent 同时取回几张图）都要送达，不能互相覆盖
  const [editorCommands, setEditorCommands] = React.useState([]);
  const setEditorCommand = React.useCallback(function (command) {
    setEditorCommands(function (queue) {
      return queue.concat([command]).slice(-50);
    });
  }, []);
  const [currentUser, setCurrentUser] = React.useState(null);
  const currentUserIdRef = React.useRef('');
  currentUserIdRef.current = currentUser && currentUser.id ? String(currentUser.id) : '';
  const [authLoading, setAuthLoading] = React.useState(true);
  const [authError, setAuthError] = React.useState('');
  const [inspirationOpen, setInspirationOpen] = React.useState(false);
  const [seedPrompt, setSeedPrompt] = React.useState('');
  const [canvasReferenceSelection, setCanvasReferenceSelection] = React.useState(null);
  const [pendingCanvasImages, setPendingCanvasImages] = React.useState([]);
  const [templatePanelCollapsed, setTemplatePanelCollapsed] = React.useState(true);
  const [templateRevealHovered, setTemplateRevealHovered] = React.useState(false);
  const [whatsNewRelease, setWhatsNewRelease] = React.useState(null);
  const [chatWidth, setChatWidth] = React.useState(() => {
    try {
      const saved = parseInt(localStorage.getItem(CHAT_WIDTH_KEY), 10);
      if (saved >= CHAT_WIDTH_MIN && saved <= CHAT_WIDTH_MAX) return saved;
    } catch (e) {}
    return 360;
  });
  const [chatResizing, setChatResizing] = React.useState(false);
  const isFirstTemplateMountRef = React.useRef(true);
  const handleUseInspirationPrompt = React.useCallback(function (post) {
    setInspirationOpen(false);
    setSeedPrompt(post.vlm_prompt || post.resolved_prompt || post.prompt || post.original_prompt || '');
    const refUrl = post.full_image_url || post.image_url || '';
    if (refUrl) {
      setCanvasReferenceSelection({
        key: Date.now() + Math.random(),
        images: [{
          src: refUrl,
          name: 'inspiration-' + (post.id || Date.now()) + '.png'
        }]
      });
    }
  }, []);
  const handleSeedConsumed = React.useCallback(function () {
    setSeedPrompt('');
  }, []);
  const handleUseCanvasReferences = React.useCallback(function (images) {
    if (!Array.isArray(images)) return;
    setCanvasReferenceSelection({
      key: Date.now() + Math.random(),
      images: images.slice(0, 9)
    });
  }, []);
  const handleLightboxReference = React.useCallback(function (url, title) {
    setInspirationOpen(false);
    handleUseCanvasReferences([{
      src: url,
      name: (title ? String(title).slice(0, 24) : 'reference') + '.png'
    }]);
  }, [handleUseCanvasReferences]);
  const handleLightboxInsert = React.useCallback(function (url, title) {
    setInspirationOpen(false);
    setEditorCommand({
      key: Date.now() + Math.random(),
      type: 'insert-images',
      mode: 'image',
      urls: [url],
      images: [{
        url: url
      }],
      name: title ? String(title).slice(0, 24) : '图片'
    });
  }, []);
  const [quickEditRequest, setQuickEditRequest] = React.useState(null);
  const handleQuickEditGenerate = React.useCallback(function (payload) {
    if (!payload || !payload.prompt) return;
    setQuickEditRequest({
      key: Date.now() + Math.random(),
      prompt: payload.prompt,
      displayPrompt: payload.displayPrompt,
      image: payload.image
    });
  }, []);
  const normalizeDesignflowAssetUrl = React.useCallback(function (rawUrl) {
    const value = String(rawUrl || '').trim();
    if (!value) return '';
    const publicPrefixes = ['/ai-images/', '/results/', '/output/', '/avatars/'];
    const isPublicPath = function (pathname) {
      return publicPrefixes.some(function (prefix) {
        return pathname.indexOf(prefix) === 0;
      }) || /^\/compose\/[^/]+\/image\/?$/.test(pathname) || pathname.indexOf('/export/grid/') === 0;
    };
    try {
      const parsed = new URL(value, window.location.origin);
      if (isPublicPath(parsed.pathname)) {
        return parsed.pathname + parsed.search + parsed.hash;
      }
      return parsed.toString();
    } catch (e) {
      return value;
    }
  }, []);
  const getViewFromHash = () => window.location.hash === '#/admin' ? 'admin' : 'workbench';
  const [currentView, setCurrentView] = React.useState(getViewFromHash);
  const navigateTo = React.useCallback(function (hash) {
    window.location.hash = hash;
  }, []);
  const [lastUsername, setLastUsername] = React.useState(() => {
    try {
      return localStorage.getItem(LAST_USERNAME_KEY) || '';
    } catch (e) {
      return '';
    }
  });
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const reauthRequestedRef = React.useRef(false);
  React.useEffect(() => {
    if (authError) window.dfError(authError, '登录未成功，请检查用户名和密码后重试。', {
      key: 'login'
    });else window.DesignflowFeedback.resolve('login');
  }, [authError]);
  const rememberUser = React.useCallback(user => {
    if (currentUserIdRef.current !== String(user && user.id || '')) window.DesignflowFeedback.clear();
    const username = user && user.username ? String(user.username).trim() : '';
    setCurrentUser(user || null);
    if (window.DesignflowConnection) window.DesignflowConnection.setUser(user);
    if (!username) return;
    setLastUsername(username);
    try {
      localStorage.setItem(LAST_USERNAME_KEY, username);
    } catch (e) {}
  }, []);
  const handleComposeComplete = React.useCallback((jobId, penpotEditUrl, directImageUrls, resultTpl, sourceUserId, options) => {
    if (sourceUserId && currentUserIdRef.current && String(sourceUserId) !== currentUserIdRef.current) return;
    const explicitClear = !jobId && !resultTpl && Array.isArray(directImageUrls) && directImageUrls.length === 0;
    const rawItems = Array.isArray(directImageUrls) ? directImageUrls.filter(Boolean) : directImageUrls ? [directImageUrls] : [];
    const normalizedItems = rawItems.map(function (item) {
      if (typeof item === 'string') {
        const u = normalizeDesignflowAssetUrl(item);
        return u ? {
          url: u
        } : null;
      }
      if (item && typeof item === 'object' && item.url) {
        const u = normalizeDesignflowAssetUrl(item.url);
        return u ? Object.assign({}, item, {
          url: u
        }) : null;
      }
      return null;
    }).filter(Boolean);
    const urls = (normalizedItems.length ? normalizedItems.map(function (x) {
      return x.url;
    }) : jobId ? ['/compose/' + encodeURIComponent(jobId) + '/image'] : []).map(normalizeDesignflowAssetUrl).filter(Boolean);
    if (explicitClear) {
      setResultTemplate(null);
      setEditorCommand({
        key: Date.now() + Math.random(),
        type: 'new-canvas',
        pageName: activeTemplate?.name || '画板 1'
      });
      if (penpotEditUrl) {
        window.resultPenpotUrl = penpotEditUrl;
      }
      return;
    }
    if (resultTpl) {
      setResultTemplate(resultTpl);
    } else if (urls.length > 0) {
      setResultTemplate(function (prev) {
        const templateId = jobId || prev && prev.id || 'generated_' + Date.now();
        const sameBatch = !!(prev && prev.id && jobId && prev.id === jobId);
        const nextFrames = urls.map(function (url, i) {
          return {
            id: `${templateId}_${Date.now()}_${i}`,
            resultUrl: url
          };
        });
        if (sameBatch && prev && Array.isArray(prev.frames)) {
          return Object.assign({}, prev, {
            frames: prev.frames.concat(nextFrames)
          });
        }
        return {
          id: templateId,
          name: '生成结果',
          frames: nextFrames
        };
      });
    }
    if (urls.length > 0) {
      setInspirationOpen(false);
      setEditorCommand({
        key: Date.now() + Math.random(),
        type: 'insert-images',
        mode: 'image',
        urls,
        images: normalizedItems.length > 0 ? normalizedItems : urls.map(function (u) {
          return {
            url: u
          };
        }),
        name: resultTpl && resultTpl.name || '生成结果',
        // 默认插入后选中（会自动带成参考图）；Agent 放图传 select:false
        select: !(options && options.select === false)
      });
    }
    if (penpotEditUrl) {
      window.resultPenpotUrl = penpotEditUrl;
    }
  }, [activeTemplate, normalizeDesignflowAssetUrl]);
  React.useEffect(() => {
    if (isFirstTemplateMountRef.current) {
      isFirstTemplateMountRef.current = false;
      return;
    }
    setResultTemplate(null);
    setEditorCommand({
      key: Date.now() + Math.random(),
      type: 'new-canvas',
      pageName: activeTemplate?.name || '画板 1'
    });
  }, [activeTemplate]);
  React.useEffect(() => {
    const handler = e => {
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'designflow:auth-required') {
        window.dispatchEvent(new CustomEvent('designflow-auth-required'));
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);
  React.useEffect(() => {
    const handleAuthRequired = () => {
      if (reauthRequestedRef.current) return;
      reauthRequestedRef.current = true;
      setAuthLoading(false);
      setAuthError('登录状态已失效，请重新输入用户名和密码。');
      setReauthOpen(true);
    };
    window.addEventListener('designflow-auth-required', handleAuthRequired);
    return () => window.removeEventListener('designflow-auth-required', handleAuthRequired);
  }, []);
  React.useEffect(() => {
    const handleAuthRestored = () => {
      if (!currentUser) return;
      reauthRequestedRef.current = false;
      setReauthOpen(false);
      setAuthError('');
      setEditorCommand({
        key: Date.now() + Math.random(),
        type: 'auth-restored',
        user: currentUser
      });
    };
    window.addEventListener('designflow-auth-restored', handleAuthRestored);
    return () => window.removeEventListener('designflow-auth-restored', handleAuthRestored);
  }, [currentUser]);
  React.useEffect(() => {
    const onHashChange = () => setCurrentView(getViewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  React.useEffect(() => {
    let alive = true;
    window.API.getCurrentUser().then(function (user) {
      if (!alive) return;
      rememberUser(user);
      setAuthError('');
    }).catch(function () {
      if (!alive) return;
      setCurrentUser(null);
    }).finally(function () {
      if (alive) setAuthLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [rememberUser]);
  React.useEffect(() => {
    if (!currentUser) {
      setWhatsNewRelease(null);
      return;
    }
    let alive = true;
    const loader = window.loadWhatsNewRelease;
    if (typeof loader !== 'function') return;
    loader().then(function (release) {
      if (!alive) return;
      if (release && window.shouldShowWhatsNew && window.shouldShowWhatsNew(release)) {
        setWhatsNewRelease(release);
      } else {
        setWhatsNewRelease(null);
      }
    });
    return () => {
      alive = false;
    };
  }, [currentUser]);
  const handleLogin = React.useCallback(async (username, password) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const user = await window.API.loginLite(username, password);
      const isSameUser = currentUser && String(currentUser.id) === String(user.id);
      rememberUser(user);
      reauthRequestedRef.current = false;
      setReauthOpen(false);
      if (!isSameUser) {
        setResultTemplate(null);
        setEditorCommand(null);
      }
      setEditorCommand({
        key: Date.now() + Math.random(),
        type: 'auth-restored',
        user
      });
    } catch (err) {
      setAuthError(err && err.message ? err.message : '进入失败，请重试');
    } finally {
      setAuthLoading(false);
    }
  }, [rememberUser, currentUser]);
  const handleSwitchUser = React.useCallback(async () => {
    try {
      await window.API.logout();
    } catch (e) {}
    window.DesignflowFeedback.clear();
    setCurrentUser(null);
    if (window.DesignflowConnection) window.DesignflowConnection.setUser(null);
    reauthRequestedRef.current = false;
    setReauthOpen(false);
    setResultTemplate(null);
    setEditorCommand(null);
    setAuthError('');
  }, []);

  // 模板栏快捷键 [（焦点在画布 iframe 内时由画布接管键盘，不触发）
  React.useEffect(() => {
    if (!currentUser) return;
    const onKey = e => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      setTemplatePanelCollapsed(v => !v);
    };
    window.addEventListener('keydown', onKey);
    let hintTimer = 0;
    try {
      if (!localStorage.getItem(TEMPLATE_HINT_KEY)) {
        hintTimer = setTimeout(() => {
          window.dfToast('模板栏默认收起：鼠标移到画布左边缘，或按 [ 键展开');
          try {
            localStorage.setItem(TEMPLATE_HINT_KEY, '1');
          } catch (e) {}
        }, 1500);
      }
    } catch (e) {}
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(hintTimer);
    };
  }, [currentUser]);
  const startChatResize = React.useCallback(e => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = chatWidth;
    let latest = startWidth;
    setChatResizing(true);
    const onMove = ev => {
      latest = Math.max(CHAT_WIDTH_MIN, Math.min(CHAT_WIDTH_MAX, startWidth + (startX - ev.clientX)));
      setChatWidth(latest);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setChatResizing(false);
      try {
        localStorage.setItem(CHAT_WIDTH_KEY, String(latest));
      } catch (err) {}
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [chatWidth]);
  const selectTemplate = React.useCallback(t => {
    if (!t) return;
    setActiveTemplate(t);
  }, []);
  const handleRequestSpecialTemplate = React.useCallback(kind => {
    const templates = Array.isArray(window.TEMPLATES) ? window.TEMPLATES : [];
    const target = templates.find(function (t) {
      return kind === 'full' ? t.is_special_full : t.is_special && !t.is_special_full;
    });
    if (target) {
      setActiveTemplate(target);
    }
  }, []);
  const showAdmin = currentView === 'admin' && currentUser && currentUser.role === 'admin';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement(ConnectionStatus, null), /*#__PURE__*/React.createElement(OverlayHost, {
    onInsertToCanvas: currentUser && !showAdmin ? handleLightboxInsert : null,
    onUseAsReference: currentUser && !showAdmin ? handleLightboxReference : null
  }), (!currentUser || reauthOpen) && /*#__PURE__*/React.createElement(LiteLoginGate, {
    onLogin: handleLogin,
    loading: authLoading,
    initialName: lastUsername || (currentUser ? currentUser.username : ''),
    reauth: reauthOpen && !!currentUser
  }), currentUser && showAdmin && /*#__PURE__*/React.createElement(AdminPage, {
    user: currentUser,
    onBack: () => navigateTo('')
  }), currentUser && !showAdmin && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopBar, {
    user: currentUser,
    onSwitchUser: handleSwitchUser,
    onUserChange: setCurrentUser,
    currentView: "workbench",
    onNavigate: navigateTo,
    onOpenInspiration: function () {
      setInspirationOpen(function (v) {
        return !v;
      });
    },
    inspirationOpen: inspirationOpen
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      display: 'grid',
      gridTemplateColumns: (templatePanelCollapsed ? '0px' : '260px') + ' minmax(0, 1fr) ' + chatWidth + 'px',
      gridTemplateRows: 'minmax(0, 1fr)',
      minHeight: 0,
      transition: chatResizing ? 'none' : 'grid-template-columns 180ms ease',
      cursor: chatResizing ? 'col-resize' : undefined,
      userSelect: chatResizing ? 'none' : undefined
    }
  }, /*#__PURE__*/React.createElement(TemplatePanel, {
    key: 'templates:' + currentUser.id,
    activeId: activeTemplate ? (activeTemplate.file_id || '') + ':' + (activeTemplate.group_name || activeTemplate.id) : null,
    onSelect: selectTemplate,
    collapsed: templatePanelCollapsed
  }), /*#__PURE__*/React.createElement("div", {
    onMouseEnter: function () {
      setTemplateRevealHovered(true);
    },
    onMouseLeave: function () {
      setTemplateRevealHovered(false);
    },
    style: {
      position: 'absolute',
      left: templatePanelCollapsed ? 0 : 260,
      top: 0,
      bottom: 0,
      width: 14,
      zIndex: 30,
      pointerEvents: 'auto',
      transition: 'left 180ms ease'
    }
  }, /*#__PURE__*/React.createElement("button", {
    title: (templatePanelCollapsed ? '展开模板栏' : '收起模板栏') + '（[）',
    "aria-label": templatePanelCollapsed ? '展开模板栏' : '收起模板栏',
    onClick: function () {
      setTemplatePanelCollapsed(function (v) {
        return !v;
      });
    },
    style: {
      position: 'absolute',
      left: 0,
      top: '50%',
      transform: 'translateY(-50%)',
      width: 26,
      height: 76,
      borderRadius: '0 999px 999px 0',
      border: '1px solid rgba(20,22,40,0.28)',
      borderLeft: 'none',
      background: templateRevealHovered ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.54)',
      boxShadow: templateRevealHovered ? '0 10px 28px rgba(20,22,40,0.14), inset 1px 0 0 rgba(20,22,40,0.18)' : '0 4px 14px rgba(20,22,40,0.06)',
      color: 'var(--ink-2)',
      cursor: 'pointer',
      opacity: templateRevealHovered ? 0.7 : 0,
      transition: 'opacity 160ms ease, background 160ms ease, box-shadow 160ms ease',
      backdropFilter: 'blur(10px)',
      display: 'grid',
      placeItems: 'center',
      fontSize: 18,
      fontWeight: 500,
      lineHeight: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      transform: 'translateX(-1px)',
      opacity: templateRevealHovered ? 0.9 : 0.55
    }
  }, templatePanelCollapsed ? '›' : '‹'))), /*#__PURE__*/React.createElement(FlipStage, {
    inspirationOpen: inspirationOpen,
    childrenA: /*#__PURE__*/React.createElement(Canvas, {
      key: 'canvas:' + currentUser.id,
      template: activeTemplate,
      resultTemplate: resultTemplate,
      editorCommands: editorCommands,
      pendingImages: pendingCanvasImages,
      onUseReferenceImages: handleUseCanvasReferences,
      onQuickEditGenerate: handleQuickEditGenerate,
      userId: currentUser.id,
      preferences: currentUser.preferences
    }),
    childrenB: /*#__PURE__*/React.createElement(InspirationPanel, {
      open: inspirationOpen,
      onClose: function () {
        setInspirationOpen(false);
      },
      onUsePrompt: handleUseInspirationPrompt
    })
  }), /*#__PURE__*/React.createElement("div", {
    role: "separator",
    "aria-orientation": "vertical",
    "aria-label": "\u62D6\u52A8\u8C03\u6574\u5BF9\u8BDD\u680F\u5BBD\u5EA6",
    title: "\u62D6\u52A8\u8C03\u6574\u5BF9\u8BDD\u680F\u5BBD\u5EA6\uFF0C\u53CC\u51FB\u6062\u590D\u9ED8\u8BA4",
    onMouseDown: startChatResize,
    onDoubleClick: () => {
      setChatWidth(360);
      try {
        localStorage.removeItem(CHAT_WIDTH_KEY);
      } catch (e) {}
    },
    className: "df-chat-resizer",
    style: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: chatWidth - 3,
      width: 6,
      zIndex: 31,
      cursor: 'col-resize'
    }
  }), chatResizing && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      zIndex: 32,
      cursor: 'col-resize'
    }
  }), /*#__PURE__*/React.createElement(Chat, {
    key: 'chat:' + currentUser.id,
    template: activeTemplate,
    onComposeComplete: function (jobId, penpotEditUrl, directImageUrls, resultTpl, options) {
      handleComposeComplete(jobId, penpotEditUrl, directImageUrls, resultTpl, currentUser.id, options);
    },
    user: currentUser,
    onRequestSpecialTemplate: handleRequestSpecialTemplate,
    seedPrompt: seedPrompt,
    onSeedConsumed: handleSeedConsumed,
    canvasReferenceSelection: canvasReferenceSelection,
    quickEditRequest: quickEditRequest,
    onPendingImagesChange: setPendingCanvasImages
  }))), currentUser && whatsNewRelease && window.WhatsNewModal && React.createElement(window.WhatsNewModal, {
    release: whatsNewRelease,
    onClose: function () {
      setWhatsNewRelease(null);
    }
  }));
};
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
