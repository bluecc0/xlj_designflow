#target photoshop

if (typeof $._loomExpandWorker === "undefined") {
  $._loomExpandWorker = {};
}

$._loomExpandWorker._escape = function (v) {
  return String(v).replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\r/g, "\\r").replace(/\n/g, "\\n");
};

$._loomExpandWorker._stringify = function (val) {
  if (val === null || typeof val === "undefined") return "null";
  var t = typeof val;
  if (t === "string") return "\"" + $._loomExpandWorker._escape(val) + "\"";
  if (t === "number" || t === "boolean") return String(val);
  if (val instanceof Array) {
    var arr = [];
    for (var i = 0; i < val.length; i += 1) arr.push($._loomExpandWorker._stringify(val[i]));
    return "[" + arr.join(",") + "]";
  }
  var pairs = [];
  for (var k in val) {
    if (val.hasOwnProperty(k) && typeof val[k] !== "undefined") {
      pairs.push("\"" + $._loomExpandWorker._escape(k) + "\":" + $._loomExpandWorker._stringify(val[k]));
    }
  }
  return "{" + pairs.join(",") + "}";
};

$._loomExpandWorker._ok = function (data) {
  return $._loomExpandWorker._stringify({ ok: true, data: data });
};

$._loomExpandWorker._err = function (message, code, extra) {
  var payload = {
    ok: false,
    error: String(message || "Photoshop 执行失败"),
    errorCode: code || "PS_EXEC_FAILED"
  };
  if (extra && typeof extra === "object") {
    for (var k in extra) {
      if (extra.hasOwnProperty(k) && typeof extra[k] !== "undefined") {
        payload[k] = extra[k];
      }
    }
  }
  return $._loomExpandWorker._stringify(payload);
};

$._loomExpandWorker._classifyExpandError = function (step, e) {
  var rawMsg = String((e && e.message) || e || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  var errNum = (e && typeof e.number !== "undefined" && e.number !== null) ? Number(e.number) : null;
  var errLine = (e && typeof e.line !== "undefined" && e.line !== null) ? Number(e.line) : null;
  var numTag = errNum !== null ? ("#" + errNum + " ") : "";
  var detail = numTag + (rawMsg || "未返回错误详情");
  var stepName = step || "unknown";

  if (/sign\s*in|log\s*in|logged\s*out|adobe\s*id|ims|unauthoriz|auth|session\s*expir|未登录|掉登录|登录|账号|会话过期/i.test(rawMsg)) {
    return {
      code: "PS_AUTH_EXPIRED",
      message: "Photoshop Adobe 账号未登录或登录已失效（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (/credit|quota|subscription|license|entitlement|billing|plan|积分|额度|订阅|许可/i.test(rawMsg)) {
    return {
      code: "PS_CREDITS_EXHAUSTED",
      message: "Photoshop 订阅或生成额度不足（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (/guideline|violation|policy|safety|inappropriate|flagged|违反|准则|政策|安全/i.test(rawMsg)) {
    return {
      code: "PS_CONTENT_VIOLATION",
      message: "触发 Adobe Firefly 内容安全限制（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (/network|offline|internet|connect|timed?\s*out|service\s*unavailable|server\s*error|firefly|网络|连接|脱机|离线|服务器|超时/i.test(rawMsg)) {
    return {
      code: "PS_NETWORK_ERROR",
      message: "Photoshop 无法连接 Adobe Firefly 服务（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }

  // 在无界面 Worker（DialogModes.NO）下，syntheticFill 报 8007 / -128 / "用户取消了操作" 并非人工取消，
  // 而是 Photoshop 试图弹出登录/授权/错误弹窗时被静默拦截中止。
  var isSuppressedCancel = (errNum === 8007 || errNum === -128 || /user\s*cancell?ed|用户取消/i.test(rawMsg));
  if (stepName === "synthetic_fill" && isSuppressedCancel) {
    return {
      code: "PS_GENERATIVE_ABORTED",
      message: "Photoshop 静默中止了生成式扩展（常见原因：订阅机 Adobe 账号掉登录/未登录、授权弹窗被拦截或 Firefly 不可用；原始返回: " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "synthetic_fill" && /not\s*currently\s*available|不可用|当前不可用/i.test(rawMsg)) {
    return {
      code: "PS_FIREFLY_UNAVAILABLE",
      message: "Photoshop 生成式扩展命令当前不可用（常见原因：未登录 Adobe 账号、未联网或当前文档不支持；原始返回: " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "synthetic_fill") {
    return {
      code: "PS_SYNTHETIC_FILL_FAILED",
      message: "Photoshop 生成式扩展执行失败（" + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "open_input") {
    return {
      code: "PS_INPUT_OPEN_FAILED",
      message: "打开待扩展原图失败（" + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "load_mask") {
    return {
      code: "INVALID_FILL_MASK",
      message: "加载选区蒙版失败（" + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "generative_upscale") {
    if (/not\s*currently\s*available|不可用|不支持|unsupported|syntax\s*error/i.test(rawMsg) || errNum === 8) {
      return {
        code: "PS_UPSCALE_UNSUPPORTED",
        message: "当前 Photoshop (" + app.version + ") 不支持通过 ExtendScript 直接执行生成式放大，需 PS 27.2+ 或先用 spike 脚本校准（原始返回: " + detail + "）",
        step: stepName,
        psErrorNumber: errNum,
        psErrorLine: errLine,
        rawError: rawMsg
      };
    }
    return {
      code: "PS_UPSCALE_FAILED",
      message: "Photoshop 生成式放大执行失败（" + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "preprocess" || stepName === "expand_canvas" || stepName === "select_region") {
    return {
      code: "PS_CANVAS_PREP_FAILED",
      message: "画布预处理失败（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  if (stepName === "export_variants" || stepName === "export_psd") {
    return {
      code: "PS_EXPORT_FAILED",
      message: "导出扩展结果失败（step=" + stepName + ", " + detail + "）",
      step: stepName,
      psErrorNumber: errNum,
      psErrorLine: errLine,
      rawError: rawMsg
    };
  }
  return {
    code: "PS_EXEC_FAILED",
    message: "Photoshop 执行失败（step=" + stepName + ", " + detail + "）",
    step: stepName,
    psErrorNumber: errNum,
    psErrorLine: errLine,
    rawError: rawMsg
  };
};

$._loomExpandWorker._readJsonFile = function (filePath) {
  var f = new File(filePath);
  if (!f.exists) throw new Error("Payload file not found: " + filePath);
  f.encoding = "UTF8";
  if (!f.open("r")) throw new Error("Unable to open payload file: " + filePath);
  var raw = f.read();
  f.close();
  return raw ? eval("(" + raw + ")") : {};
};

$._loomExpandWorker._withPixels = function (fn) {
  var prevUnits = app.preferences.rulerUnits;
  var prevDialogs = app.displayDialogs;
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;
  try {
    return fn();
  } finally {
    app.preferences.rulerUnits = prevUnits;
    app.displayDialogs = prevDialogs;
  }
};

$._loomExpandWorker.invokeFromPath = function (methodName, payloadPath) {
  try {
    var fn = $._loomExpandWorker[methodName];
    if (typeof fn !== "function") throw new Error("Unknown host method: " + methodName);
    var args = payloadPath ? $._loomExpandWorker._readJsonFile(payloadPath) : {};
    return fn(args);
  } catch (e) {
    return $._loomExpandWorker._err(e.message || e.toString());
  }
};

$._loomExpandWorker.getHostInfo = function () {
  return $._loomExpandWorker._ok({
    psVersion: String(app.version || "unknown"),
    openDocuments: app.documents ? app.documents.length : 0
  });
};

// ─── 原生 Generative Expand ActionManager 封装 ────────────
// Phase 1 Spike 注意：不同 PS 25.x / 26.x 小版本的 Firefly 内部 descriptor
// 可能有细微差异。若本机实测报错，请用 ScriptingListener 录制一次 Generative Expand
// 并替换 _executeGenerativeFillDescriptor 中的 ActionDescriptor 即可。

$._loomExpandWorker._unlockBackgroundLayer = function (doc) {
  try {
    if (doc.activeLayer && doc.activeLayer.isBackgroundLayer) {
      doc.activeLayer.isBackgroundLayer = false;
    }
  } catch (_e) {}
};

$._loomExpandWorker._expandCanvasWithPadding = function (doc, pad) {
  var w = Math.round(Number(doc.width.as("px")));
  var h = Math.round(Number(doc.height.as("px")));
  var top = Math.max(0, Math.round(Number(pad.top) || 0));
  var right = Math.max(0, Math.round(Number(pad.right) || 0));
  var bottom = Math.max(0, Math.round(Number(pad.bottom) || 0));
  var left = Math.max(0, Math.round(Number(pad.left) || 0));

  // 分步扩展画布以支持任意四边不对称 padding
  if (left > 0) {
    doc.resizeCanvas(UnitValue(w + left, "px"), UnitValue(h, "px"), AnchorPosition.MIDDLERIGHT);
    w += left;
  }
  if (right > 0) {
    doc.resizeCanvas(UnitValue(w + right, "px"), UnitValue(h, "px"), AnchorPosition.MIDDLELEFT);
    w += right;
  }
  if (top > 0) {
    doc.resizeCanvas(UnitValue(w, "px"), UnitValue(h + top, "px"), AnchorPosition.BOTTOMCENTER);
    h += top;
  }
  if (bottom > 0) {
    doc.resizeCanvas(UnitValue(w, "px"), UnitValue(h + bottom, "px"), AnchorPosition.TOPCENTER);
    h += bottom;
  }

  return { width: w, height: h, origLeft: left, origTop: top, origRight: w - right, origBottom: h - bottom };
};

$._loomExpandWorker._selectExpandedRegion = function (doc, origRect) {
  // 选中原图区域并反选 → 得到外扩的空白区域（向内略微羽化/重叠 2px 保证接缝无缝衔接）
  var overlap = 2;
  var l = Math.min(origRect.origRight - 1, origRect.origLeft + overlap);
  var t = Math.min(origRect.origBottom - 1, origRect.origTop + overlap);
  var r = Math.max(l + 1, origRect.origRight - overlap);
  var b = Math.max(t + 1, origRect.origBottom - overlap);
  doc.selection.select([[l, t], [r, t], [r, b], [l, b]]);
  doc.selection.invert();
};

$._loomExpandWorker._executeGenerativeFillDescriptor = function (promptText, workflowMode) {
  var workflow = workflowMode || "out_painting";
  var text = String(promptText || "");

  if (workflow === "out_painting") {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
    desc.putReference(charIDToTypeID("null"), ref);
    desc.putString(stringIDToTypeID("prompt"), text);
    desc.putString(stringIDToTypeID("serviceID"), "clio");
    desc.putString(stringIDToTypeID("workflow"), "out_painting");
    desc.putEnumerated(
      stringIDToTypeID("dualCrop"),
      stringIDToTypeID("dualCrop"),
      stringIDToTypeID("dualCrop")
    );
    executeAction(stringIDToTypeID("syntheticFill"), desc, DialogModes.NO);
    return;
  }

  // in_painting（选区局部生成 / 移除）：先尝试标准 syntheticFill 描述符，失败时再尝试带 serviceOptionsList.clio 的兼容描述符
  var lastErr = null;
  var attempts = [false, true];
  for (var i = 0; i < attempts.length; i += 1) {
    try {
      var fillDesc = new ActionDescriptor();
      var fillRef = new ActionReference();
      fillRef.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
      fillDesc.putReference(charIDToTypeID("null"), fillRef);
      fillDesc.putString(stringIDToTypeID("prompt"), text);
      fillDesc.putString(stringIDToTypeID("serviceID"), "clio");
      fillDesc.putString(stringIDToTypeID("workflow"), "in_painting");
      fillDesc.putEnumerated(
        stringIDToTypeID("workflowType"),
        stringIDToTypeID("genWorkflow"),
        stringIDToTypeID("in_painting")
      );
      if (attempts[i]) {
        var clio = new ActionDescriptor();
        clio.putString(stringIDToTypeID("gi_PROMPT"), text);
        clio.putString(stringIDToTypeID("gi_MODE"), "ginp");
        var opts = new ActionDescriptor();
        opts.putObject(stringIDToTypeID("clio"), stringIDToTypeID("clio"), clio);
        fillDesc.putObject(stringIDToTypeID("serviceOptionsList"), stringIDToTypeID("null"), opts);
      }
      executeAction(stringIDToTypeID("syntheticFill"), fillDesc, DialogModes.NO);
      return;
    } catch (eFill) {
      lastErr = eFill;
      var errNum = (eFill && typeof eFill.number !== "undefined" && eFill.number !== null) ? Number(eFill.number) : null;
      var rawMsg = String((eFill && eFill.message) || eFill || "");
      // 账号未登录、额度不足、安全拦截、用户静默取消等非参数错误直接抛出，不重复触发第二次 Firefly 请求
      if (
        errNum === 8007 || errNum === -128 ||
        /sign\s*in|log\s*in|auth|credit|quota|guideline|violation|policy|safety|network|offline|user\s*cancell?ed|用户取消/i.test(rawMsg)
      ) {
        throw eFill;
      }
    }
  }
  throw lastErr || new Error("syntheticFill (in_painting) failed");
};

$._loomExpandWorker._loadSelectionFromMaskFile = function (doc, maskPath, featherPx) {
  var maskFile = new File(maskPath);
  if (!maskFile.exists) {
    throw new Error("选区蒙版文件不存在: " + maskPath);
  }
  var baseLayer = doc.activeLayer;
  var maskDoc = app.open(maskFile);
  var tempMaskLayer = null;
  try {
    if (maskDoc.mode !== DocumentMode.RGB) maskDoc.changeMode(ChangeMode.RGB);
    if (maskDoc.bitsPerChannel !== BitsPerChannelType.EIGHT) maskDoc.bitsPerChannel = BitsPerChannelType.EIGHT;
    try { maskDoc.flatten(); } catch (_fErr) {}
    tempMaskLayer = maskDoc.layers[0].duplicate(doc, ElementPlacement.PLACEATBEGINNING);
  } finally {
    try { maskDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_mcErr) {}
  }

  app.activeDocument = doc;
  doc.activeLayer = tempMaskLayer;
  try {
    // 强制左上角对齐 (0, 0)，确保全画布不透明黑白蒙版零像素偏移
    var lb = tempMaskLayer.bounds;
    var left = Number(lb[0].as("px"));
    var top = Number(lb[1].as("px"));
    if (Math.abs(left) > 0.5 || Math.abs(top) > 0.5) {
      tempMaskLayer.translate(-left, -top);
    }

    // 加载 RGB 复合通道亮度作为选区（白=选中，黑=未选，灰度=精确羽化）
    var selDesc = new ActionDescriptor();
    var selRef = new ActionReference();
    selRef.putProperty(charIDToTypeID("Chnl"), charIDToTypeID("fsel"));
    selDesc.putReference(charIDToTypeID("null"), selRef);
    var rgbRef = new ActionReference();
    rgbRef.putEnumerated(charIDToTypeID("Chnl"), charIDToTypeID("Chnl"), charIDToTypeID("RGB "));
    selDesc.putReference(charIDToTypeID("T   "), rgbRef);
    executeAction(charIDToTypeID("setd"), selDesc, DialogModes.NO);
  } finally {
    try { tempMaskLayer.remove(); } catch (_rmErr) {}
    try { doc.activeLayer = baseLayer; } catch (_blErr) {}
  }

  // 确认蒙版包含有效选区
  var hasSelection = false;
  try {
    hasSelection = doc.selection.bounds != null;
  } catch (_selCheckErr) {
    hasSelection = false;
  }
  if (!hasSelection) {
    throw new Error("选区蒙版为空白，未检测到有效选区。");
  }

  var feather = Math.max(0, Math.min(20, Math.round(Number(featherPx) || 0)));
  if (feather > 0) {
    try {
      doc.selection.feather(UnitValue(feather, "px"));
    } catch (_featherErr) {}
  }
};

$._loomExpandWorker._assertSyntheticFillCreatedLayer = function (doc, layersBefore, activeLayerIdBefore, workflowLabel) {
  var layersAfter = doc && doc.layers ? doc.layers.length : 0;
  var activeIdAfter = (doc && doc.activeLayer) ? doc.activeLayer.id : -1;
  if (layersAfter <= layersBefore || activeIdAfter === activeLayerIdBefore) {
    throw new Error(
      "Photoshop " + (workflowLabel || "syntheticFill") +
      " 未创建新的生成式图层（图层数 " + layersBefore + " -> " + layersAfter +
      "，可能选区覆盖整张画布或命令静默无操作），拒绝回传未改动原图。"
    );
  }
};

$._loomExpandWorker._exportGenerativeVariantsAndPsd = function (doc, outputDir, format, quality, returnAll) {
  if (!doc || !doc.layers || doc.layers.length < 2) {
    throw new Error("未检测到生成式图层，拒绝导出未改动原图。");
  }
  var exported = [];
  var maxVariants = returnAll ? 3 : 1;
  var variantWarning = "";
  for (var i = 0; i < maxVariants; i += 1) {
    if (i > 0) {
      try {
        $._loomExpandWorker._selectVariationIndex(i, 3);
      } catch (varErr) {
        variantWarning = "PS " + app.version + " 变体切换不可用（" + (varErr.message || varErr.toString()) + "），仅导出 " + exported.length + "/" + maxVariants + " 个变体";
        break;
      }
    }
    var previewPath = outputDir + "/v" + i + "." + format;
    $._loomExpandWorker._exportCurrentDocPreview(doc, previewPath, format, quality);
    exported.push({
      variantIndex: i,
      previewPath: previewPath
    });
  }

  // 切回默认变体 0 后只保存 1 份分层 PSD，避免传输 3 份重复 PSD
  if (exported.length > 1) {
    try {
      $._loomExpandWorker._selectVariationIndex(0, 3);
    } catch (_resetVarErr) {}
  }
  var resultPsdPath = outputDir + "/result.psd";
  $._loomExpandWorker._exportCurrentDocLayeredPsd(doc, resultPsdPath);

  return {
    variants: exported,
    psdPath: resultPsdPath,
    requested_variants: maxVariants,
    variants_complete: exported.length >= maxVariants,
    variant_warning: variantWarning
  };
};

$._loomExpandWorker._selectVariationIndex = function (index, totalCount) {
  // 来自 PS 26.0.0 ScriptingListener 实测录制的精确 ActionDescriptor
  var desc = new ActionDescriptor();
  var ref = new ActionReference();
  ref.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
  desc.putReference(charIDToTypeID("null"), ref);
  desc.putInteger(stringIDToTypeID("index"), index);
  desc.putInteger(stringIDToTypeID("remainingVariationsCount"), totalCount || 3);
  executeAction(stringIDToTypeID("selectGeneratedVariation"), desc, DialogModes.NO);
};

$._loomExpandWorker._exportCurrentDocPreview = function (doc, outputPath, format, quality) {
  var dup = doc.duplicate();
  try {
    dup.flatten();
    var outFile = new File(outputPath);
    if (format === "png") {
      var pngOpt = new PNGSaveOptions();
      pngOpt.compression = 6;
      pngOpt.interlaced = false;
      dup.saveAs(outFile, pngOpt, true, Extension.LOWERCASE);
    } else {
      var jpgOpt = new JPEGSaveOptions();
      jpgOpt.quality = Math.max(1, Math.min(12, Math.round((Number(quality) || 92) / 100 * 12)));
      jpgOpt.matte = MatteType.NONE;
      dup.saveAs(outFile, jpgOpt, true, Extension.LOWERCASE);
    }
  } finally {
    try { dup.close(SaveOptions.DONOTSAVECHANGES); } catch (_e) {}
  }
};

$._loomExpandWorker._exportCurrentDocLayeredPsd = function (doc, psdPath) {
  // 保留原生分层结构（hasUserMask=true, isSyntheticFill=true），使用 asCopy=true 不改变当前文档状态
  var psdFile = new File(psdPath);
  var psdOpt = new PhotoshopSaveOptions();
  psdOpt.layers = true;
  psdOpt.alphaChannels = true;
  psdOpt.embedColorProfile = true;
  psdOpt.maximizeCompatibility = true;
  doc.saveAs(psdFile, psdOpt, true, Extension.LOWERCASE);
};

$._loomExpandWorker.runGenerativeExpand = function (args) {
  var doc = null;
  var step = "init";
  try {
    return $._loomExpandWorker._ok($._loomExpandWorker._withPixels(function () {
      step = "open_input";
      var inputFile = new File(args.inputPath);
      if (!inputFile.exists) throw new Error("输入原图不存在: " + args.inputPath);

      var spec = args.spec || {};
      var pad = spec.padding || { top: 0, right: 0, bottom: 0, left: 0 };
      var format = (spec.output_format === "png") ? "png" : "jpg";
      var quality = Number(spec.quality || 92);
      var returnAll = spec.return_all_variants !== false;

      doc = app.open(inputFile);

      // 1. 色彩与图层预处理（RGB 8-bit + sRGB + 解锁背景层）
      step = "preprocess";
      if (doc.mode !== DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
      if (doc.bitsPerChannel !== BitsPerChannelType.EIGHT) doc.bitsPerChannel = BitsPerChannelType.EIGHT;
      try { doc.convertProfile("sRGB IEC61966-2.1", Intent.RELATIVECOLORIMETRIC, true, false); } catch (_iccErr) {}
      $._loomExpandWorker._unlockBackgroundLayer(doc);

      // 2. 扩展画布并选中外扩空白区
      step = "expand_canvas";
      var expanded = $._loomExpandWorker._expandCanvasWithPadding(doc, pad);
      step = "select_region";
      $._loomExpandWorker._selectExpandedRegion(doc, expanded);

      // 3. 执行 Adobe 原生 Generative Expand（前后校验必须新增生成式图层，杜绝静默空跑假成功）
      step = "synthetic_fill";
      var expandLayersBefore = doc.layers.length;
      var expandActiveIdBefore = doc.activeLayer ? doc.activeLayer.id : -1;
      $._loomExpandWorker._executeGenerativeFillDescriptor(spec.prompt || "", "out_painting");
      $._loomExpandWorker._assertSyntheticFillCreatedLayer(doc, expandLayersBefore, expandActiveIdBefore, "out_painting");

      // 4. 导出 1~3 个原生变体预览图，并只保存 1 份原生分层 PSD（内嵌全部 3 个变体 + 原生蒙版）
      step = "export_variants";
      var exportRes = $._loomExpandWorker._exportGenerativeVariantsAndPsd(doc, args.outputDir, format, quality, returnAll);

      step = "cleanup";
      doc.close(SaveOptions.DONOTSAVECHANGES);
      doc = null;

      if (args.purgeAfter) {
        try { app.purge(PurgeTarget.ALLCACHES); } catch (_pErr) {}
      }

      return {
        variants: exportRes.variants,
        psdPath: exportRes.psdPath,
        width: expanded.width,
        height: expanded.height,
        requested_variants: exportRes.requested_variants,
        variants_complete: exportRes.variants_complete,
        variant_warning: exportRes.variant_warning
      };
    }));
  } catch (e) {
    if (doc) {
      try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce) {}
    }
    var info = $._loomExpandWorker._classifyExpandError(step, e);
    return $._loomExpandWorker._err(info.message, info.code, {
      step: info.step,
      psErrorNumber: info.psErrorNumber,
      psErrorLine: info.psErrorLine,
      rawError: info.rawError
    });
  }
};

$._loomExpandWorker._executeGenerativeUpscaleDescriptor = function (doc, targetScale) {
  var origW = Math.round(Number(doc.width.as("px")));
  var origH = Math.round(Number(doc.height.as("px")));
  var prevIds = {};
  for (var d = 0; d < app.documents.length; d += 1) {
    prevIds[app.documents[d].id] = true;
  }

  var actionNames = ["generativeUpscale", "superResolution", "enhanceDetail"];
  var lastErr = null;
  for (var i = 0; i < actionNames.length; i += 1) {
    try {
      var desc = new ActionDescriptor();
      desc.putInteger(stringIDToTypeID("scale"), targetScale);
      executeAction(stringIDToTypeID(actionNames[i]), desc, DialogModes.NO);

      // PS 27+ Generative Upscale 通常会新建一个放大后的文档，优先检测新文档
      for (var k = 0; k < app.documents.length; k += 1) {
        var candidate = app.documents[k];
        if (!prevIds[candidate.id]) {
          var cw = Math.round(Number(candidate.width.as("px")));
          var ch = Math.round(Number(candidate.height.as("px")));
          if (cw > origW || ch > origH) {
            return { resultDoc: candidate, createdNewDoc: true, actionId: actionNames[i] };
          }
        }
      }
      // 若为原地放大，校验当前文档尺寸确实增大（绝不静默返回未放大的原图）
      var curW = Math.round(Number(doc.width.as("px")));
      var curH = Math.round(Number(doc.height.as("px")));
      if (curW > origW || curH > origH) {
        return { resultDoc: doc, createdNewDoc: false, actionId: actionNames[i] };
      }
      lastErr = new Error("Action " + actionNames[i] + " returned without resizing document");
    } catch (upErr) {
      lastErr = upErr;
      var errNum = (upErr && typeof upErr.number !== "undefined" && upErr.number !== null) ? Number(upErr.number) : null;
      var rawMsg = String((upErr && upErr.message) || upErr || "");
      if (
        errNum === 8007 || errNum === -128 ||
        /sign\s*in|log\s*in|auth|credit|quota|guideline|violation|policy|safety|network|offline/i.test(rawMsg)
      ) {
        throw upErr;
      }
    }
  }
  throw lastErr || new Error("Generative Upscale action unsupported on Photoshop " + app.version);
};

$._loomExpandWorker.runGenerativeUpscale = function (args) {
  var doc = null;
  var upscaledDoc = null;
  var step = "init";
  try {
    return $._loomExpandWorker._ok($._loomExpandWorker._withPixels(function () {
      step = "open_input";
      var inputFile = new File(args.inputPath);
      if (!inputFile.exists) throw new Error("输入原图不存在: " + args.inputPath);

      var spec = args.spec || {};
      var scale = Number(spec.scale) === 4 ? 4 : 2;
      var format = (spec.output_format === "jpg" || spec.output_format === "jpeg") ? "jpg" : "png";
      var quality = Number(spec.quality || 95);

      doc = app.open(inputFile);

      step = "preprocess";
      if (doc.mode !== DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
      if (doc.bitsPerChannel !== BitsPerChannelType.EIGHT) doc.bitsPerChannel = BitsPerChannelType.EIGHT;
      try { doc.convertProfile("sRGB IEC61966-2.1", Intent.RELATIVECOLORIMETRIC, true, false); } catch (_iccErr) {}
      $._loomExpandWorker._unlockBackgroundLayer(doc);

      step = "generative_upscale";
      var upRes = $._loomExpandWorker._executeGenerativeUpscaleDescriptor(doc, scale);
      var targetDoc = upRes.resultDoc || doc;
      if (upRes.createdNewDoc && targetDoc !== doc) {
        upscaledDoc = targetDoc;
      }

      step = "export_variants";
      var outW = Math.round(Number(targetDoc.width.as("px")));
      var outH = Math.round(Number(targetDoc.height.as("px")));
      var previewPath = args.outputDir + "/v0." + format;
      $._loomExpandWorker._exportCurrentDocPreview(targetDoc, previewPath, format, quality);

      step = "cleanup";
      if (upscaledDoc) {
        try { upscaledDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ucErr) {}
        upscaledDoc = null;
      }
      doc.close(SaveOptions.DONOTSAVECHANGES);
      doc = null;

      if (args.purgeAfter) {
        try { app.purge(PurgeTarget.ALLCACHES); } catch (_pErr) {}
      }

      return {
        variants: [{ variantIndex: 0, previewPath: previewPath }],
        psdPath: "",
        width: outW,
        height: outH,
        requested_variants: 1,
        variants_complete: true,
        variant_warning: ""
      };
    }));
  } catch (e) {
    if (upscaledDoc) {
      try { upscaledDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce1) {}
    }
    if (doc) {
      try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce2) {}
    }
    var info = $._loomExpandWorker._classifyExpandError(step, e);
    return $._loomExpandWorker._err(info.message, info.code, {
      step: info.step,
      psErrorNumber: info.psErrorNumber,
      psErrorLine: info.psErrorLine,
      rawError: info.rawError
    });
  }
};

$._loomExpandWorker.runGenerativeFill = function (args) {
  var doc = null;
  var step = "init";
  try {
    return $._loomExpandWorker._ok($._loomExpandWorker._withPixels(function () {
      step = "open_input";
      var inputFile = new File(args.inputPath);
      if (!inputFile.exists) throw new Error("输入原图不存在: " + args.inputPath);

      var spec = args.spec || {};
      var format = (spec.output_format === "png") ? "png" : "jpg";
      var quality = Number(spec.quality || 92);
      var returnAll = spec.return_all_variants !== false;
      var featherPx = Number(spec.feather_px || 0);

      doc = app.open(inputFile);

      // 1. 色彩与图层预处理（RGB 8-bit + sRGB + 解锁背景层）
      step = "preprocess";
      if (doc.mode !== DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
      if (doc.bitsPerChannel !== BitsPerChannelType.EIGHT) doc.bitsPerChannel = BitsPerChannelType.EIGHT;
      try { doc.convertProfile("sRGB IEC61966-2.1", Intent.RELATIVECOLORIMETRIC, true, false); } catch (_iccErr) {}
      $._loomExpandWorker._unlockBackgroundLayer(doc);

      var docW = Math.round(Number(doc.width.as("px")));
      var docH = Math.round(Number(doc.height.as("px")));

      // 2. 加载客户端导出的像素级选区蒙版（保留套索形状与羽化）
      step = "load_mask";
      $._loomExpandWorker._loadSelectionFromMaskFile(doc, args.maskPath, featherPx);

      // 3. 执行 Adobe 原生 Generative Fill（前后校验必须新增生成式图层，杜绝全选静默空跑假成功）
      step = "synthetic_fill";
      var fillLayersBefore = doc.layers.length;
      var fillActiveIdBefore = doc.activeLayer ? doc.activeLayer.id : -1;
      $._loomExpandWorker._executeGenerativeFillDescriptor(spec.prompt || "", "in_painting");
      $._loomExpandWorker._assertSyntheticFillCreatedLayer(doc, fillLayersBefore, fillActiveIdBefore, "in_painting");

      // 4. 导出 1~3 个原生变体预览图 + 1 份原生分层 PSD（自带选区蒙版与全部 3 变体）
      step = "export_variants";
      var exportRes = $._loomExpandWorker._exportGenerativeVariantsAndPsd(doc, args.outputDir, format, quality, returnAll);

      step = "cleanup";
      doc.close(SaveOptions.DONOTSAVECHANGES);
      doc = null;

      if (args.purgeAfter) {
        try { app.purge(PurgeTarget.ALLCACHES); } catch (_pErr) {}
      }

      return {
        variants: exportRes.variants,
        psdPath: exportRes.psdPath,
        width: docW,
        height: docH,
        requested_variants: exportRes.requested_variants,
        variants_complete: exportRes.variants_complete,
        variant_warning: exportRes.variant_warning
      };
    }));
  } catch (e) {
    if (doc) {
      try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce) {}
    }
    var info = $._loomExpandWorker._classifyExpandError(step, e);
    return $._loomExpandWorker._err(info.message, info.code, {
      step: info.step,
      psErrorNumber: info.psErrorNumber,
      psErrorLine: info.psErrorLine,
      rawError: info.rawError
    });
  }
};

$._loomExpandWorker._executeGenerativeUpscaleDescriptor = function (doc, targetScale) {
  var origW = Math.round(Number(doc.width.as("px")));
  var origH = Math.round(Number(doc.height.as("px")));
  var prevIds = {};
  for (var d = 0; d < app.documents.length; d += 1) {
    prevIds[app.documents[d].id] = true;
  }

  var actionNames = ["generativeUpscale", "superResolution", "enhanceDetail"];
  var lastErr = null;
  for (var i = 0; i < actionNames.length; i += 1) {
    try {
      var desc = new ActionDescriptor();
      desc.putInteger(stringIDToTypeID("scale"), targetScale);
      executeAction(stringIDToTypeID(actionNames[i]), desc, DialogModes.NO);

      // PS 27+ Generative Upscale 通常会新建一个放大后的文档，优先检测新文档
      for (var k = 0; k < app.documents.length; k += 1) {
        var candidate = app.documents[k];
        if (!prevIds[candidate.id]) {
          var cw = Math.round(Number(candidate.width.as("px")));
          var ch = Math.round(Number(candidate.height.as("px")));
          if (cw > origW || ch > origH) {
            return { resultDoc: candidate, createdNewDoc: true, actionId: actionNames[i] };
          }
        }
      }
      // 若为原地放大，校验当前文档尺寸确实增大（绝不静默返回未放大的原图）
      var curW = Math.round(Number(doc.width.as("px")));
      var curH = Math.round(Number(doc.height.as("px")));
      if (curW > origW || curH > origH) {
        return { resultDoc: doc, createdNewDoc: false, actionId: actionNames[i] };
      }
      lastErr = new Error("Action " + actionNames[i] + " returned without resizing document");
    } catch (upErr) {
      lastErr = upErr;
      var errNum = (upErr && typeof upErr.number !== "undefined" && upErr.number !== null) ? Number(upErr.number) : null;
      var rawMsg = String((upErr && upErr.message) || upErr || "");
      if (
        errNum === 8007 || errNum === -128 ||
        /sign\s*in|log\s*in|auth|credit|quota|guideline|violation|policy|safety|network|offline/i.test(rawMsg)
      ) {
        throw upErr;
      }
    }
  }
  throw lastErr || new Error("Generative Upscale action unsupported on Photoshop " + app.version);
};

$._loomExpandWorker.runGenerativeUpscale = function (args) {
  var doc = null;
  var upscaledDoc = null;
  var step = "init";
  try {
    return $._loomExpandWorker._ok($._loomExpandWorker._withPixels(function () {
      step = "open_input";
      var inputFile = new File(args.inputPath);
      if (!inputFile.exists) throw new Error("输入原图不存在: " + args.inputPath);

      var spec = args.spec || {};
      var scale = Number(spec.scale) === 4 ? 4 : 2;
      var format = (spec.output_format === "jpg" || spec.output_format === "jpeg") ? "jpg" : "png";
      var quality = Number(spec.quality || 95);

      doc = app.open(inputFile);

      step = "preprocess";
      if (doc.mode !== DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
      if (doc.bitsPerChannel !== BitsPerChannelType.EIGHT) doc.bitsPerChannel = BitsPerChannelType.EIGHT;
      try { doc.convertProfile("sRGB IEC61966-2.1", Intent.RELATIVECOLORIMETRIC, true, false); } catch (_iccErr) {}
      $._loomExpandWorker._unlockBackgroundLayer(doc);

      step = "generative_upscale";
      var upRes = $._loomExpandWorker._executeGenerativeUpscaleDescriptor(doc, scale);
      var targetDoc = upRes.resultDoc || doc;
      if (upRes.createdNewDoc && targetDoc !== doc) {
        upscaledDoc = targetDoc;
      }

      step = "export_variants";
      var outW = Math.round(Number(targetDoc.width.as("px")));
      var outH = Math.round(Number(targetDoc.height.as("px")));
      var previewPath = args.outputDir + "/v0." + format;
      $._loomExpandWorker._exportCurrentDocPreview(targetDoc, previewPath, format, quality);

      step = "cleanup";
      if (upscaledDoc) {
        try { upscaledDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ucErr) {}
        upscaledDoc = null;
      }
      doc.close(SaveOptions.DONOTSAVECHANGES);
      doc = null;

      if (args.purgeAfter) {
        try { app.purge(PurgeTarget.ALLCACHES); } catch (_pErr) {}
      }

      return {
        variants: [{ variantIndex: 0, previewPath: previewPath }],
        psdPath: "",
        width: outW,
        height: outH,
        requested_variants: 1,
        variants_complete: true,
        variant_warning: ""
      };
    }));
  } catch (e) {
    if (upscaledDoc) {
      try { upscaledDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce1) {}
    }
    if (doc) {
      try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce2) {}
    }
    var info = $._loomExpandWorker._classifyExpandError(step, e);
    return $._loomExpandWorker._err(info.message, info.code, {
      step: info.step,
      psErrorNumber: info.psErrorNumber,
      psErrorLine: info.psErrorLine,
      rawError: info.rawError
    });
  }
};
