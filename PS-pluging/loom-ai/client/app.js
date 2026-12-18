(function () {
  "use strict";

  var fs = require("fs");
  var os = require("os");
  var path = require("path");

  var $L = window.__loom;
  var CONFIG = $L.CONFIG;
  var utils = $L.utils;
  var api = $L.api;
  var hostBridge = $L.hostBridge;
  var updater = $L.updater;

  // Photoshop Crop 事件的 4-char TypeID ('Crop' = 0x43726f70 = 1131573104)
  var PS_EVENT_CROP = 1131573104;

  // ─── DOM 引用 ─────────────────────────────────────────

  var connectionStatus = document.getElementById("connectionStatus");
  var versionTag = document.getElementById("versionTag");
  var updateBanner = document.getElementById("updateBanner");
  var updateBannerText = document.getElementById("updateBannerText");
  var reloadPanelButton = document.getElementById("reloadPanelButton");

  var promptInput = document.getElementById("promptInput");
  var generateButton = document.getElementById("generateButton");
  var upscaleButton = document.getElementById("upscaleButton");
  var scale2xButton = document.getElementById("scale2xButton");
  var scale4xButton = document.getElementById("scale4xButton");
  var cancelButton = document.getElementById("cancelButton");

  var variantsSection = document.getElementById("variantsSection");
  var variantsMeta = document.getElementById("variantsMeta");
  var variantsGrid = document.getElementById("variantsGrid");

  var openTemplateButton = document.getElementById("openTemplateButton");
  var exportAssetsButton = document.getElementById("exportAssetsButton");
  var statusText = document.getElementById("statusText");
  var logPanel = document.getElementById("logPanel");
  var toggleLogButton = document.getElementById("toggleLogButton");

  // ─── 运行态状态机 ─────────────────────────────────────
  // phase: "idle" | "selecting_crop" | "waiting_result"

  var phase = "idle";
  var logEntries = [];
  var isLogExpanded = false;
  var cropSession = null;       // { documentId, documentName, origWidth, origHeight, resolution, historyLength, preCropImagePath }
  var cropPollTimerId = null;
  var cropHandling = false;
  var activeTask = null;        // { mode, taskId, documentId, groupName, historyLabel, startedAt, cancelled, stageText, remoteStatus, queuePosition }
  var selectedUpscaleFactor = 2;
  var lastWorkerStatus = { reachable: false, online: false, busy: false, queue_length: 0, avg_duration_sec: 20 };
  var busyTimerId = null;
  var statusTimerId = null;
  var activeVariants = null;    // { taskId, documentId, groupName, cacheDir, items: [...], activeIndex: 0 }
  var renderedVariantsTaskId = null;
  var isSwitchingVariant = false;

  // ─── 日志 ─────────────────────────────────────────────

  $L.log = function (message, variant) {
    logEntries.push({
      time: utils.formatLogTime(new Date()),
      message: String(message || ""),
      variant: variant || "muted"
    });
    if (logEntries.length > 30) logEntries = logEntries.slice(logEntries.length - 30);
    renderLogs();
  };

  function appendLog(message, variant) {
    $L.log(message, variant);
  }

  function renderLogs() {
    if (!logPanel) return;
    logPanel.innerHTML = logEntries.map(function (entry) {
      return '<div class="log-line log-line--' + utils.escapeHtml(entry.variant) + '">' +
        '<span class="log-line__time">' + utils.escapeHtml(entry.time) + "</span>" +
        "<span>" + utils.escapeHtml(entry.message) + "</span></div>";
    }).join("");
    logPanel.scrollTop = logPanel.scrollHeight;
  }

  // ─── UI 辅助 ──────────────────────────────────────────

  function setStatus(message, variant) {
    if (!statusText) return;
    statusText.textContent = message;
    statusText.setAttribute("data-variant", variant || "default");
  }

  function setConnectionState(label, state) {
    if (!connectionStatus) return;
    connectionStatus.textContent = label;
    connectionStatus.className = "connection-status connection-status--" + state;
  }

  function setLogExpanded(expanded) {
    isLogExpanded = expanded;
    if (logPanel) logPanel.classList.toggle("log-panel--collapsed", !expanded);
    if (toggleLogButton) toggleLogButton.textContent = expanded ? "收起" : "日志";
  }

  function stopBusyTimer() {
    if (busyTimerId) {
      clearInterval(busyTimerId);
      busyTimerId = null;
    }
  }

  function setUpscaleFactor(scale) {
    selectedUpscaleFactor = Number(scale) === 4 ? 4 : 2;
    if (scale2xButton) scale2xButton.classList.toggle("scale-option--active", selectedUpscaleFactor === 2);
    if (scale4xButton) scale4xButton.classList.toggle("scale-option--active", selectedUpscaleFactor === 4);
    updateActionButtonsLabel();
  }

  function updateActionButtonsLabel() {
    if (generateButton) {
      if (phase === "selecting_crop") {
        generateButton.textContent = "拖出范围 · Enter 确认";
      } else if (phase === "waiting_result" && activeTask && (activeTask.mode === "fill" || activeTask.mode === "expand")) {
        var genSecs = Math.max(0, Math.floor((Date.now() - activeTask.startedAt) / 1000));
        var fallbackStage = activeTask.mode === "expand" ? "扩图中" : "生成中";
        generateButton.textContent = (activeTask.stageText || fallbackStage) + " · " + genSecs + "s";
      } else {
        generateButton.textContent = "创成式填充";
      }
    }
    if (upscaleButton) {
      if (phase === "waiting_result" && activeTask && activeTask.mode === "upscale") {
        var upSecs = Math.max(0, Math.floor((Date.now() - activeTask.startedAt) / 1000));
        upscaleButton.textContent = (activeTask.stageText || "放大中") + " · " + upSecs + "s";
      } else {
        upscaleButton.textContent = "生成式放大 " + selectedUpscaleFactor + "x";
      }
    }
  }

  function updateExpandButtonLabel() {
    updateActionButtonsLabel();
  }

  function formatEtaText(aheadCount, avgSec) {
    var totalSec = Math.max(10, Math.round(Math.max(1, aheadCount) * (Number(avgSec) || 20)));
    if (totalSec >= 60) {
      var mins = Math.floor(totalSec / 60);
      return "约 " + mins + " 分钟";
    }
    return "约 " + totalSec + "s";
  }

  function updateQueueBanner() {
    // 极简模式：排队与执行状态统一收敛到顶部胶囊、主按钮与底部单行状态
  }

  function updateCancelButtonLabel() {
    if (!cancelButton) return;
    if (phase === "selecting_crop") {
      cancelButton.textContent = "取消";
      return;
    }
    if (phase === "waiting_result" && activeTask) {
      if (activeTask.remoteStatus === "queued") {
        cancelButton.textContent = "取消排队";
      } else if (activeTask.remoteStatus === "processing") {
        cancelButton.textContent = "放弃等待";
      } else {
        cancelButton.textContent = "取消";
      }
    }
  }

  function setPhase(nextPhase) {
    phase = nextPhase;
    var locked = phase !== "idle";

    if (generateButton) generateButton.disabled = locked;
    if (upscaleButton) upscaleButton.disabled = locked;
    if (scale2xButton) scale2xButton.disabled = locked;
    if (scale4xButton) scale4xButton.disabled = locked;
    if (promptInput) promptInput.disabled = phase === "waiting_result";
    if (openTemplateButton) openTemplateButton.disabled = locked;
    if (exportAssetsButton) exportAssetsButton.disabled = locked;

    if (cancelButton) {
      cancelButton.classList.toggle("cancel-button--hidden", phase === "idle");
    }

    stopBusyTimer();
    if (phase === "waiting_result") {
      busyTimerId = setInterval(updateExpandButtonLabel, 1000);
    }
    updateExpandButtonLabel();
    updateCancelButtonLabel();
    renderVariants();
  }

  // ─── 用户侧错误脱敏（不在设计师端暴露内部错误详情） ───

  function makeUserError(message, code) {
    var err = new Error(message);
    if (code) err.code = code;
    err.userFacing = true;
    return err;
  }

  function toUserFacingError(error, fallbackMessage) {
    if (error && error.userFacing && error.message) {
      return String(error.message);
    }
    var raw = (error && error.message) ? String(error.message) : String(error || "");
    try { console.error("[Loom AI Internal Error]", error); } catch (_e) {}

    // 仅放行明确由设计师本地画布状态导致的可操作提示
    if (/请先在 Photoshop 中打开|请先打开/.test(raw)) return "请先在 Photoshop 中打开图片文档。";
    if (/请先在 Photoshop 中拉出选区/.test(raw)) return "请先在 Photoshop 中拉出选区后再执行局部生成或移除。";
    if (/目标文档已关闭/.test(raw)) return "目标文档已关闭，请重新打开后再试。";
    if (/扩展图层已不存在/.test(raw)) return "当前生成图层已不存在，无法切换变体。";
    if (/请先将模板副本另存为货号文件名/.test(raw)) return "请先将模板副本另存为货号文件名，例如 ABC-123.psd。";
    if (/无法从当前文档名获取货号/.test(raw)) return "无法从当前文档名获取货号，请先保存为货号文件名。";
    return fallbackMessage || "操作失败，请稍后重试。";
  }

  function mapRemoteTaskError(status, errorCode) {
    if (status === "cancelled") {
      return makeUserError("任务已取消。", "CANCELLED");
    }
    if (status === "timeout") {
      return makeUserError("处理超时，请稍后重试。", "TIMEOUT");
    }
    var code = String(errorCode || "").toUpperCase();
    if (code === "PS_CONTENT_VIOLATION") {
      return makeUserError("画面内容触发安全限制，请调整后重试。", code);
    }
    if (code === "INVALID_FILL_MASK") {
      return makeUserError("选区蒙版无效，请重新拉取选区后重试。", code);
    }
    if (code === "PS_UPSCALE_UNSUPPORTED") {
      return makeUserError("当前订阅机 Photoshop 版本暂不支持生成式放大（需 PS 27+），请联系管理员。", code);
    }
    if (code === "INVALID_EXPAND_SPEC") {
      return makeUserError("任务参数不符合要求，请调整后重试。", code);
    }
    if (
      code === "PS_AUTH_EXPIRED" ||
      code === "PS_CREDITS_EXHAUSTED" ||
      code === "PS_FIREFLY_UNAVAILABLE" ||
      code === "PS_GENERATIVE_ABORTED" ||
      code === "PS_EXPAND_DISABLED" ||
      code === "PS_CEP_UNAVAILABLE" ||
      code === "PS_HOST_SCRIPT_MISSING"
    ) {
      return makeUserError("AI 服务暂不可用，请联系管理员处理。", code);
    }
    return makeUserError("处理失败，请稍后重试。", code || "EXPAND_FAILED");
  }

  // ─── 前置校验 ─────────────────────────────────────────

  function ensureHostReady() {
    var cs = hostBridge.cs;
    if (!cs || typeof cs.evalScript !== "function") {
      throw makeUserError("无法连接到 Photoshop，请确认面板是在 Photoshop 中打开的。", "HOST_NOT_READY");
    }
    if (!fs || !os || !path) {
      throw makeUserError("面板运行异常，请重新打开面板。", "RUNTIME_NOT_READY");
    }
    if (!CONFIG.expandServerUrl) {
      throw makeUserError("扩图服务未配置，请联系管理员。", "SERVER_NOT_CONFIGURED");
    }
  }

  // ─── Photoshop Crop 事件解析 ─────────────────────────

  function resolveDescriptorNumber(rawVal, resolution, refDimension) {
    if (typeof rawVal === "number" && isFinite(rawVal)) return rawVal;
    if (rawVal && typeof rawVal === "object") {
      var val = Number(rawVal._value);
      if (!isFinite(val)) return null;
      var unit = String(rawVal._unit || "");
      if (unit === "pixelsUnit" || !unit) return val;
      if (unit === "distanceUnit" || unit === "pointsUnit") {
        return val * ((Number(resolution) || 72) / 72);
      }
      if (unit === "percentUnit" && refDimension) {
        return (val / 100) * refDimension;
      }
      return val;
    }
    return null;
  }

  function extractCropRectFromEventData(rawData, session) {
    if (!rawData || !session) return null;
    var text = String(rawData).replace(/^ver\d+,/i, "").trim();
    if (!text) return null;

    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_e) {
      return null;
    }

    var eventId = Number(parsed.eventID || parsed.eventId || 0);
    if (eventId && eventId !== PS_EVENT_CROP) return null;

    var desc = parsed.eventData || parsed;
    var toRect = desc.to || desc["T   "] || desc.bounds;
    if (!toRect || typeof toRect !== "object") return null;

    var res = session.resolution || 72;
    var left = resolveDescriptorNumber(toRect.left !== undefined ? toRect.left : toRect["Left"], res, session.origWidth);
    var top = resolveDescriptorNumber(toRect.top !== undefined ? toRect.top : toRect["Top "], res, session.origHeight);
    var right = resolveDescriptorNumber(toRect.right !== undefined ? toRect.right : toRect["Rght"], res, session.origWidth);
    var bottom = resolveDescriptorNumber(toRect.bottom !== undefined ? toRect.bottom : toRect["Btom"], res, session.origHeight);

    if (left === null || top === null || right === null || bottom === null) return null;
    return { left: left, top: top, right: right, bottom: bottom };
  }

  function registerPhotoshopCropListener() {
    var csInterface = hostBridge.csInterface;
    if (!csInterface || typeof csInterface.addEventListener !== "function" || typeof window.CSEvent !== "function") {
      appendLog("当前环境不支持原生 Crop 事件监听，将使用画布变化轮询。", "muted");
      return;
    }

    var extId = csInterface.getExtensionID();
    var appId = csInterface.getApplicationID();
    if (!extId) return;

    var callbackEventName = "com.adobe.PhotoshopJSONCallback" + extId;
    csInterface.addEventListener(callbackEventName, function (csEvent) {
      if (phase !== "selecting_crop" || !cropSession || cropHandling) return;
      var rect = extractCropRectFromEventData(csEvent && csEvent.data, cropSession);
      if (!rect) return;
      handleCropConfirmed(rect, "event");
    });

    var regEvent = new window.CSEvent("com.adobe.PhotoshopRegisterEvent", "APPLICATION", appId, extId);
    regEvent.data = String(PS_EVENT_CROP);
    csInterface.dispatchEvent(regEvent);
  }

  function stopCropFallbackPoll() {
    if (cropPollTimerId) {
      clearInterval(cropPollTimerId);
      cropPollTimerId = null;
    }
  }

  function startCropFallbackPoll() {
    stopCropFallbackPoll();
    cropPollTimerId = setInterval(async function () {
      if (phase !== "selecting_crop" || !cropSession || cropHandling) return;
      try {
        var state = await hostBridge.evalHost("getExpandDocumentState", { documentId: cropSession.documentId });
        if (phase !== "selecting_crop" || !cropSession || cropHandling) return;
        if (!state || !state.exists) {
          cancelCropSession("目标文档已关闭，已退出裁剪。");
          return;
        }
        if (state.width !== cropSession.origWidth || state.height !== cropSession.origHeight) {
          // 检测到画布尺寸变化，等待原生 Crop 事件送达精确裁剪坐标（绝不通过宽高猜测对称坐标，避免破坏单侧扩图）
          var capturedSession = cropSession;
          stopCropFallbackPoll();
          setTimeout(function () {
            if (phase !== "selecting_crop" || cropSession !== capturedSession || cropHandling) return;
            cancelCropSession("未捕获到 Photoshop 精确裁剪坐标，已取消本次提交（请撤销裁剪后重试）。");
          }, 1200);
        }
      } catch (_pollErr) {}
    }, CONFIG.cropFallbackPollMs || 700);
  }

  // ─── 统一入口：创成式填充（有选区 → 局部生成/移除；无选区 → 裁剪扩图） ───

  async function handleStartGenerative() {
    try {
      ensureHostReady();
      if (phase !== "idle") return;

      var entry = await hostBridge.evalHost("detectGenerativeEntry", {});
      if (entry && entry.hasSelection) {
        await handleStartFill();
      } else {
        await handleStartExpand();
      }
    } catch (error) {
      setPhase("idle");
      var entryErrMsg = toUserFacingError(error, "操作失败，请重试。");
      setStatus(entryErrMsg, "error");
      appendLog(entryErrMsg, "error");
      refreshWorkerStatus();
    }
  }

  // ─── 生成式扩展主流程 ─────────────────────────────────

  async function handleStartExpand() {
    try {
      ensureHostReady();
      if (phase !== "idle") return;

      setStatus("正在准备画布并进入裁剪...", "default");
      appendLog("准备进入裁剪状态。", "muted");

      var snapshot = await hostBridge.evalHost("beginGenerativeExpandCrop", {});
      cropSession = snapshot;
      cropHandling = false;

      setPhase("selecting_crop");
      setConnectionState("裁剪中", "busy");
      setStatus("拖出扩展范围，Enter 确认", "default");
      appendLog("已切换至裁剪工具，原图 " + snapshot.origWidth + "x" + snapshot.origHeight + "。", "muted");
      startCropFallbackPoll();
    } catch (error) {
      setPhase("idle");
      var startErrMsg = toUserFacingError(error, "进入裁剪状态失败，请重试。");
      setStatus(startErrMsg, "error");
      appendLog(startErrMsg, "error");
      refreshWorkerStatus();
    }
  }

  async function cancelCropSession(reason) {
    stopCropFallbackPoll();
    if (cropSession && cropSession.preCropImagePath) {
      utils.cleanupFile(cropSession.preCropImagePath);
    }
    cropSession = null;
    cropHandling = false;
    try {
      await hostBridge.evalHost("exitCropTool", {});
    } catch (_e) {}
    setPhase("idle");
    setStatus(reason || "已取消裁剪", "default");
    appendLog(reason || "已取消裁剪。", "muted");
    refreshWorkerStatus();
  }

  async function handleCropConfirmed(cropRect, sourceTag) {
    if (cropHandling || !cropSession) return;
    cropHandling = true;
    stopCropFallbackPoll();

    var session = cropSession;
    cropSession = null;
    var preparedSourcePath = null;

    try {
      setPhase("waiting_result");
      activeTask = {
        mode: "expand",
        taskId: null,
        documentId: session.documentId,
        groupName: "AI 扩展 " + utils.formatShortClock(new Date()),
        historyLabel: "AI 扩展",
        startedAt: Date.now(),
        cancelled: false,
        stageText: "准备原图",
        remoteStatus: "submitting",
        queuePosition: 0
      };
      updateExpandButtonLabel();
      setConnectionState("扩图中", "busy");
      setStatus("正在计算扩展范围...", "default");

      var prepared = await hostBridge.evalHost("prepareExpandSourceImage", {
        preCropImagePath: session.preCropImagePath,
        origWidth: session.origWidth,
        origHeight: session.origHeight,
        cropRect: cropRect
      });
      preparedSourcePath = prepared.sourcePath;

      var pad = prepared.padding || { top: 0, right: 0, bottom: 0, left: 0 };
      var totalPad = (pad.top || 0) + (pad.right || 0) + (pad.bottom || 0) + (pad.left || 0);
      if (totalPad <= 0) {
        throw makeUserError("未检测到向外扩展区域（仅向内裁剪无需调用生成式扩展）。", "INVALID_EXPAND_SPEC");
      }

      if (prepared.targetWidth > CONFIG.maxOutputSidePx || prepared.targetHeight > CONFIG.maxOutputSidePx) {
        throw makeUserError("扩展后目标尺寸 " + prepared.targetWidth + "x" + prepared.targetHeight + " 超过上限 " + CONFIG.maxOutputSidePx + "px。", "INVALID_EXPAND_SPEC");
      }

      appendLog(
        "裁剪确认（" + (sourceTag === "event" ? "精确坐标" : "画布检测") + "）：扩展 " +
        utils.describePadding(pad) + "，目标 " + prepared.targetWidth + "x" + prepared.targetHeight + "。",
        "muted"
      );

      activeTask.stageText = "提交任务";
      updateExpandButtonLabel();
      setStatus("正在提交扩图任务...", "default");

      var userPrompt = promptInput ? (promptInput.value || "").trim() : "";
      var submitRes = await api.submitExpandTask({
        imagePath: prepared.sourcePath,
        padding: pad,
        prompt: userPrompt,
        outputFormat: CONFIG.outputFormat,
        quality: CONFIG.outputQuality,
        clientRequestId: "loom-" + session.documentId + "-" + Date.now()
      });

      if (!activeTask || activeTask.cancelled) return;
      activeTask.taskId = submitRes.task_id;
      var qPos = Number(submitRes.queue_position || 1);
      activeTask.remoteStatus = String(submitRes.status || "queued");
      activeTask.queuePosition = qPos;
      activeTask.stageText = qPos > 1 ? ("排队第" + qPos + "位") : "排队中";
      setConnectionState(activeTask.remoteStatus === "queued" ? "排队中" : "扩图中", "busy");
      updateExpandButtonLabel();
      updateCancelButtonLabel();
      updateQueueBanner();
      setStatus("任务已入队，等待订阅机处理...", "default");
      appendLog("任务已入队：" + submitRes.task_id + (qPos ? ("（第 " + qPos + " 位）") : "") + "。", "muted");

      var finalResult = await pollExpandTaskUntilDone(submitRes.task_id);
      if (!activeTask || activeTask.cancelled) return;

      var expectedCount = Number(finalResult.requested_variants || 3);
      var actualCount = (finalResult.outputs && finalResult.outputs.length) || 0;
      activeTask.stageText = "下载成图";
      updateExpandButtonLabel();
      setStatus("正在下载 " + actualCount + " 张变体成图...", "default");
      var downloaded = await api.downloadVariantImages(finalResult.outputs, submitRes.task_id);
      if (!activeTask || activeTask.cancelled) return;

      var cacheDir = downloaded[0] ? downloaded[0].cacheDir : null;
      utils.cleanupStaleExpandCaches(cacheDir);

      activeVariants = {
        taskId: submitRes.task_id,
        documentId: session.documentId,
        groupName: activeTask.groupName,
        historyLabel: activeTask.historyLabel || "AI 扩展",
        layerId: null,
        cacheDir: cacheDir,
        items: downloaded,
        activeIndex: 0
      };

      activeTask.stageText = "写回画布";
      updateExpandButtonLabel();
      setStatus("正在置入默认变体...", "default");
      var placeResult = await applyVariantByIndex(0, true);
      if (!placeResult || !placeResult.ok) {
        var placeErr = (placeResult && placeResult.error) || "置入画布失败，请重试。";
        setStatus(placeErr, "error");
        appendLog(placeErr, "error");
        return;
      }

      var elapsed = utils.formatElapsed(activeTask.startedAt);
      var variantsComplete = finalResult.variants_complete !== false && downloaded.length >= expectedCount;
      if (!variantsComplete) {
        setStatus("完成（仅 " + downloaded.length + "/" + expectedCount + " 变体）", "default");
        appendLog("扩图完成，共生成 " + downloaded.length + "/" + expectedCount + " 个变体，总耗时 " + elapsed + "。", "muted");
      } else {
        setStatus("完成 · " + downloaded.length + " 变体", "success");
        appendLog("扩图完成，共 " + downloaded.length + " 个变体，总耗时 " + elapsed + "。", "success");
      }
    } catch (error) {
      if (activeTask && activeTask.cancelled) return;
      var msg = toUserFacingError(error, "扩图失败，请稍后重试。");
      setStatus(msg, "error");
      appendLog(msg, "error");
    } finally {
      utils.cleanupFile(session.preCropImagePath);
      if (preparedSourcePath && preparedSourcePath !== session.preCropImagePath) {
        utils.cleanupFile(preparedSourcePath);
      }
      activeTask = null;
      cropHandling = false;
      setPhase("idle");
      refreshWorkerStatus();
    }
  }

  // ─── 选区局部生成 / 移除主流程 ───────────────────────

  async function handleStartFill() {
    var captured = null;
    try {
      ensureHostReady();
      if (phase !== "idle") return;

      setStatus("正在检查选区并导出蒙版...", "default");
      captured = await hostBridge.evalHost("captureGenerativeFillInputs", {});

      var userPrompt = promptInput ? (promptInput.value || "").trim() : "";
      var isAutoRemove = !userPrompt;

      setPhase("waiting_result");
      activeTask = {
        mode: "fill",
        taskId: null,
        documentId: captured.documentId,
        groupName: (isAutoRemove ? "AI 移除 " : "AI 局部生成 ") + utils.formatShortClock(new Date()),
        historyLabel: isAutoRemove ? "AI 移除" : "AI 局部生成",
        startedAt: Date.now(),
        cancelled: false,
        stageText: "提交任务",
        remoteStatus: "submitting",
        queuePosition: 0
      };
      updateActionButtonsLabel();
      setConnectionState("生成中", "busy");
      setStatus(isAutoRemove ? "正在提交移除任务..." : "正在提交局部生成任务...", "default");
      appendLog(
        (isAutoRemove ? "选区自然移除（留空提示词）" : ("选区局部生成：「" + userPrompt.slice(0, 32) + "」")) +
        "，画布 " + captured.origWidth + "x" + captured.origHeight + "。",
        "muted"
      );

      var submitRes = await api.submitFillTask({
        imagePath: captured.imagePath,
        maskPath: captured.maskPath,
        prompt: userPrompt,
        outputFormat: CONFIG.outputFormat,
        quality: CONFIG.outputQuality,
        clientRequestId: "loom-fill-" + captured.documentId + "-" + Date.now()
      });

      if (!activeTask || activeTask.cancelled) return;
      activeTask.taskId = submitRes.task_id;
      var qPos = Number(submitRes.queue_position || 1);
      activeTask.remoteStatus = String(submitRes.status || "queued");
      activeTask.queuePosition = qPos;
      activeTask.stageText = qPos > 1 ? ("排队第" + qPos + "位") : "排队中";
      setConnectionState(activeTask.remoteStatus === "queued" ? "排队中" : "生成中", "busy");
      updateActionButtonsLabel();
      updateCancelButtonLabel();
      setStatus("任务已入队，等待订阅机处理...", "default");
      appendLog("任务已入队：" + submitRes.task_id + (qPos ? ("（第 " + qPos + " 位）") : "") + "。", "muted");

      var finalResult = await pollExpandTaskUntilDone(submitRes.task_id);
      if (!activeTask || activeTask.cancelled) return;

      var expectedCount = Number(finalResult.requested_variants || 3);
      var actualCount = (finalResult.outputs && finalResult.outputs.length) || 0;
      activeTask.stageText = "下载成图";
      updateActionButtonsLabel();
      setStatus("正在下载 " + actualCount + " 张变体成图...", "default");
      var downloaded = await api.downloadVariantImages(finalResult.outputs, submitRes.task_id);
      if (!activeTask || activeTask.cancelled) return;

      var cacheDir = downloaded[0] ? downloaded[0].cacheDir : null;
      utils.cleanupStaleExpandCaches(cacheDir);

      activeVariants = {
        taskId: submitRes.task_id,
        documentId: captured.documentId,
        groupName: activeTask.groupName,
        historyLabel: activeTask.historyLabel,
        layerId: null,
        cacheDir: cacheDir,
        items: downloaded,
        activeIndex: 0
      };

      activeTask.stageText = "写回画布";
      updateActionButtonsLabel();
      setStatus("正在置入默认变体...", "default");
      var placeResult = await applyVariantByIndex(0, true);
      if (!placeResult || !placeResult.ok) {
        var placeErr = (placeResult && placeResult.error) || "置入画布失败，请重试。";
        setStatus(placeErr, "error");
        appendLog(placeErr, "error");
        return;
      }

      var elapsed = utils.formatElapsed(activeTask.startedAt);
      var variantsComplete = finalResult.variants_complete !== false && downloaded.length >= expectedCount;
      if (!variantsComplete) {
        setStatus("完成（仅 " + downloaded.length + "/" + expectedCount + " 变体）", "default");
        appendLog("局部生成完成，共生成 " + downloaded.length + "/" + expectedCount + " 个变体，总耗时 " + elapsed + "。", "muted");
      } else {
        setStatus("完成 · " + downloaded.length + " 变体", "success");
        appendLog("局部生成完成，共 " + downloaded.length + " 个变体，总耗时 " + elapsed + "。", "success");
      }
    } catch (error) {
      if (activeTask && activeTask.cancelled) return;
      var msg = toUserFacingError(error, "局部生成失败，请稍后重试。");
      setStatus(msg, "error");
      appendLog(msg, "error");
    } finally {
      if (captured) {
        utils.cleanupFile(captured.imagePath);
        utils.cleanupFile(captured.maskPath);
      }
      activeTask = null;
      setPhase("idle");
      refreshWorkerStatus();
    }
  }

  // ─── 生成式放大主流程（2x / 4x，低优先级收尾调试） ───

  async function handleStartUpscale() {
    var captured = null;
    try {
      ensureHostReady();
      if (phase !== "idle") return;

      var scale = selectedUpscaleFactor === 4 ? 4 : 2;
      setStatus("正在准备原图快照...", "default");
      captured = await hostBridge.evalHost("captureUpscaleSource", {});

      var targetW = captured.origWidth * scale;
      var targetH = captured.origHeight * scale;
      var upscaleMax = Math.max(CONFIG.maxOutputSidePx || 6000, 8192);
      if (targetW > upscaleMax || targetH > upscaleMax) {
        throw makeUserError("放大后尺寸 " + targetW + "x" + targetH + " 超过上限 " + upscaleMax + "px。", "INVALID_EXPAND_SPEC");
      }

      setPhase("waiting_result");
      activeTask = {
        mode: "upscale",
        taskId: null,
        documentId: captured.documentId,
        groupName: "AI 放大 " + scale + "x " + utils.formatShortClock(new Date()),
        historyLabel: "AI 放大 " + scale + "x",
        startedAt: Date.now(),
        cancelled: false,
        stageText: "提交任务",
        remoteStatus: "submitting",
        queuePosition: 0
      };
      updateActionButtonsLabel();
      setConnectionState("放大中", "busy");
      setStatus("正在提交 " + scale + "x 放大任务...", "default");
      appendLog("提交生成式放大 " + scale + "x：" + captured.origWidth + "x" + captured.origHeight + " -> " + targetW + "x" + targetH + "。", "muted");

      var submitRes = await api.submitUpscaleTask({
        imagePath: captured.imagePath,
        scale: scale,
        outputFormat: "png",
        clientRequestId: "loom-upscale-" + captured.documentId + "-" + Date.now()
      });

      if (!activeTask || activeTask.cancelled) return;
      activeTask.taskId = submitRes.task_id;
      var qPos = Number(submitRes.queue_position || 1);
      activeTask.remoteStatus = String(submitRes.status || "queued");
      activeTask.queuePosition = qPos;
      activeTask.stageText = qPos > 1 ? ("排队第" + qPos + "位") : "排队中";
      setConnectionState(activeTask.remoteStatus === "queued" ? "排队中" : "放大中", "busy");
      updateActionButtonsLabel();
      updateCancelButtonLabel();
      setStatus("放大任务已入队，等待订阅机处理...", "default");

      var finalResult = await pollExpandTaskUntilDone(submitRes.task_id);
      if (!activeTask || activeTask.cancelled) return;

      activeTask.stageText = "下载高清图";
      updateActionButtonsLabel();
      setStatus("正在下载放大结果...", "default");
      var downloaded = await api.downloadVariantImages(finalResult.outputs, submitRes.task_id);
      if (!activeTask || activeTask.cancelled || !downloaded.length) return;

      var cacheDir = downloaded[0].cacheDir;
      utils.cleanupStaleExpandCaches(cacheDir);
      // 放大为单图结果，清空旧的 3 变体面板避免误点
      activeVariants = null;
      renderVariants();

      activeTask.stageText = "写回画布";
      updateActionButtonsLabel();
      setStatus("正在放大画布并置入高清图层...", "default");
      var applied = await hostBridge.evalHost("applyUpscaleResult", {
        documentId: captured.documentId,
        imagePath: downloaded[0].localPath,
        layerName: activeTask.groupName,
        historyLabel: activeTask.historyLabel
      });

      var elapsed = utils.formatElapsed(activeTask.startedAt);
      setStatus("放大完成 · " + applied.width + "x" + applied.height, "success");
      appendLog("生成式放大完成（" + applied.width + "x" + applied.height + "），耗时 " + elapsed + "。", "success");
    } catch (error) {
      if (activeTask && activeTask.cancelled) return;
      var msg = toUserFacingError(error, "生成式放大失败，请稍后重试。");
      setStatus(msg, "error");
      appendLog(msg, "error");
    } finally {
      if (captured) {
        utils.cleanupFile(captured.imagePath);
      }
      activeTask = null;
      setPhase("idle");
      refreshWorkerStatus();
    }
  }

  async function pollExpandTaskUntilDone(taskId) {
    var deadline = Date.now() + (CONFIG.taskTimeoutMs || 180000);
    while (activeTask && !activeTask.cancelled) {
      if (Date.now() > deadline) {
        throw makeUserError("扩图超时，请稍后重试。", "CLIENT_POLL_TIMEOUT");
      }

      var data = await api.getExpandTask(taskId);
      if (!activeTask || activeTask.cancelled) return null;

      var st = String(data.status || "");
      activeTask.remoteStatus = st;
      if (st === "queued") {
        var pos = Math.max(1, Number(data.queue_position || 1));
        activeTask.queuePosition = pos;
        activeTask.stageText = pos > 1 ? ("排队第" + pos + "位") : "排队中";
        setConnectionState("排队中", "busy");
        setStatus(pos > 1 ? ("排队第 " + pos + " 位（" + formatEtaText(pos - 1, lastWorkerStatus.avg_duration_sec) + "）") : "排队中...", "default");
      } else if (st === "processing") {
        activeTask.queuePosition = 0;
        var modeLabel = activeTask.mode === "fill" ? "生成中" : (activeTask.mode === "upscale" ? "放大中" : "扩图中");
        setConnectionState(modeLabel, "busy");
        var stage = String(data.stage || "");
        if (stage === "downloading") {
          activeTask.stageText = "读取中";
          setStatus("读取原图...", "default");
        } else if (stage === "uploading") {
          activeTask.stageText = "回传中";
          setStatus("回传结果...", "default");
        } else if (stage === "filling") {
          activeTask.stageText = "生成中";
          setStatus("局部生成中...", "default");
        } else if (stage === "upscaling") {
          activeTask.stageText = "放大中";
          setStatus("生成式放大中...", "default");
        } else {
          activeTask.stageText = modeLabel;
          setStatus(modeLabel + "...", "default");
        }
      } else if (st === "succeeded") {
        return data;
      } else if (st === "cancelled" || st === "timeout" || st === "failed") {
        throw mapRemoteTaskError(st, data.error_code);
      }

      updateExpandButtonLabel();
      updateCancelButtonLabel();
      updateQueueBanner();
      await api.sleep(CONFIG.pollIntervalMs || 1500);
    }
    return null;
  }

  async function handleCancelAction() {
    if (phase === "selecting_crop") {
      await cancelCropSession("已取消裁剪。");
      return;
    }
    if (phase === "waiting_result" && activeTask) {
      var taskId = activeTask.taskId;
      activeTask.cancelled = true;
      if (taskId) {
        try {
          var res = await api.cancelExpandTask(taskId);
          if (res.ok) {
            appendLog("已取消排队任务：" + taskId + "。", "muted");
          } else {
            appendLog("任务已在处理中，已解锁本地面板。", "muted");
          }
        } catch (_e) {}
      }
      activeTask = null;
      setPhase("idle");
      setStatus("已取消等待", "default");
      refreshWorkerStatus();
    }
  }

  // ─── 3 变体缩略图渲染与画布秒切（原地更新 DOM 消除缩略图闪烁） ───

  function renderVariants() {
    if (!variantsSection || !variantsGrid) return;
    if (!activeVariants || !activeVariants.items || !activeVariants.items.length) {
      variantsSection.classList.add("variants-section--hidden");
      if (renderedVariantsTaskId !== null) {
        variantsGrid.innerHTML = "";
        renderedVariantsTaskId = null;
      }
      return;
    }

    variantsSection.classList.remove("variants-section--hidden");
    if (variantsMeta) {
      variantsMeta.textContent = (activeVariants.activeIndex + 1) + "/" + activeVariants.items.length;
    }

    var disabled = phase !== "idle" || isSwitchingVariant;

    // 仅当任务变更时才重建 <img> DOM，避免每次点击/状态更新导致图片重载闪烁
    if (renderedVariantsTaskId !== activeVariants.taskId) {
      renderedVariantsTaskId = activeVariants.taskId;
      variantsGrid.innerHTML = activeVariants.items.map(function (item, idx) {
        return (
          '<button type="button" class="variant-card" data-variant-idx="' + idx + '" title="变体 ' + (idx + 1) + '">' +
          '<img class="variant-card__img" src="' + utils.escapeHtml(item.fileUrl) + '" alt="变体 ' + (idx + 1) + '" />' +
          '<span class="variant-card__badge">' + (idx + 1) + "</span>" +
          "</button>"
        );
      }).join("");

      var createdButtons = variantsGrid.querySelectorAll(".variant-card");
      Array.prototype.forEach.call(createdButtons, function (btn) {
        btn.addEventListener("click", function () {
          var idx = Number(btn.getAttribute("data-variant-idx"));
          if (!isNaN(idx)) applyVariantByIndex(idx, false);
        });
      });
    }

    var buttons = variantsGrid.querySelectorAll(".variant-card");
    Array.prototype.forEach.call(buttons, function (btn, idx) {
      btn.classList.toggle("variant-card--active", idx === activeVariants.activeIndex);
      btn.disabled = disabled;
    });
  }

  async function applyVariantByIndex(index, isInitial) {
    if (!activeVariants || !activeVariants.items[index]) return { ok: false, error: "变体数据不存在" };
    if (!isInitial && (phase !== "idle" || isSwitchingVariant)) return { ok: false, error: "当前正在操作中" };

    var item = activeVariants.items[index];
    isSwitchingVariant = true;
    renderVariants();

    try {
      var startedAt = Date.now();
      var res = await hostBridge.evalHost("applyExpandVariant", {
        documentId: activeVariants.documentId,
        taskId: activeVariants.taskId,
        layerId: isInitial ? null : activeVariants.layerId,
        isInitial: Boolean(isInitial),
        layerName: activeVariants.groupName || "AI 扩展",
        historyLabel: activeVariants.historyLabel || "AI 扩展",
        variantIndex: index,
        totalVariants: activeVariants.items.length || 3,
        imagePath: item.localPath,
        psdPath: item.psdLocalPath || ""
      });
      if (res && typeof res.layerId === "number") {
        activeVariants.layerId = res.layerId;
      }
      activeVariants.activeIndex = index;
      if (!isInitial) {
        setStatus("变体 " + (index + 1), "success");
        appendLog(
          "切换至变体 " + (index + 1) + (res.nativeSwitch ? "（原生单层零闪烁切换）" : "（首次置入单层）") +
          "，耗时 " + utils.formatElapsed(startedAt) + "。",
          "muted"
        );
      }
      return { ok: true, created: Boolean(res && res.created) };
    } catch (error) {
      var msg = toUserFacingError(error, isInitial ? "置入画布失败，请重试。" : "切换变体失败，请重试。");
      if (!isInitial) {
        setStatus(msg, "error");
        appendLog(msg, "error");
      }
      return { ok: false, error: msg };
    } finally {
      isSwitchingVariant = false;
      renderVariants();
    }
  }

  // ─── 特殊品：打开模板 / 导出素材（完整保留） ─────────

  async function handleOpenTemplate() {
    try {
      ensureHostReady();
      var platformPaths = hostBridge.resolvePlatformPaths();
      setStatus("正在复制模板副本...", "default");
      appendLog("打开模板：开始复制副本。", "muted");

      var result;
      if (process.platform === "win32") {
        if (!fs.existsSync(platformPaths.templateSourcePath)) {
          throw new Error("模板文件不存在：" + platformPaths.templateSourcePath);
        }
        var templateExt = path.extname(platformPaths.templateSourcePath) || ".psd";
        var copyDir = path.join(os.tmpdir(), "loom-template-" + Date.now());
        var copyPath = path.join(copyDir, "场景图-副本" + templateExt);
        fs.mkdirSync(copyDir, { recursive: true });
        fs.copyFileSync(platformPaths.templateSourcePath, copyPath);
        appendLog("打开模板：副本已复制到临时目录。", "muted");
        result = await hostBridge.evalHost("openDocument", { path: copyPath });
        result.ok = true;
      } else {
        result = await hostBridge.runPlatformTool("open-template.js", {
          TemplatePath: platformPaths.templateSourcePath,
          CopyName: "场景图-副本"
        });
      }

      if (!result.ok) throw new Error(result.error || "打开模板失败。");
      setStatus("模板副本已打开", "success");
      appendLog("打开模板：已打开 " + (result.documentName || "场景图-副本.psd"), "success");
    } catch (error) {
      var openErrMsg = toUserFacingError(error, "打开模板失败，请联系管理员。");
      setStatus(openErrMsg, "error");
      appendLog(openErrMsg, "error");
    }
  }

  async function runStandaloneArtboardExport(exportsPayload) {
    var payloadPath = utils.writeTempTextFile("loom-export", JSON.stringify({ exports: exportsPayload }), ".json");
    var scriptPath = path.join(hostBridge.getExtensionRootPath(), "scripts", "export-artboards.jsx");

    try {
      if (!fs.existsSync(scriptPath)) {
        throw new Error("导出脚本不存在：" + scriptPath);
      }
      var jsx = [
        "(function () {",
        "  var LOOM_EXPORT_PAYLOAD_PATH = " + hostBridge.escapeForJsx(payloadPath) + ";",
        "  return $.evalFile(new File(" + hostBridge.escapeForJsx(scriptPath) + "));",
        "}())"
      ].join("\n");
      var rawResult = await hostBridge.evalScriptDirect(jsx);
      var parsed = JSON.parse(rawResult || "{}");
      if (!parsed.ok) throw new Error(parsed.error || "画板导出失败。");
      return parsed.data || {};
    } finally {
      utils.cleanupFile(payloadPath);
    }
  }

  async function handleExportAssets() {
    try {
      if (exportAssetsButton) {
        exportAssetsButton.disabled = true;
        exportAssetsButton.textContent = "导出中...";
      }
      ensureHostReady();
      var platformPaths = hostBridge.resolvePlatformPaths();
      setStatus("正在导出素材...", "default");
      appendLog("导出素材：开始执行。", "muted");

      var result;
      if (process.platform === "win32") {
        var context = await hostBridge.evalHost("getDocumentContext", {});
        if (!context || !context.documentName) {
          throw new Error("请先打开需要导出的 Photoshop 文档。");
        }
        var productName = path.basename(context.documentName, path.extname(context.documentName)).trim();
        if (!productName) throw new Error("无法从当前文档名获取货号，请先保存为货号文件名。");
        if (productName.indexOf("副本") !== -1 || productName.indexOf("场景图") !== -1) {
          throw new Error("请先将模板副本另存为货号文件名，例如 ABC-123.psd。");
        }

        var safeProductName = productName.replace(/[\\/:*?"<>|]/g, "-");
        if (!fs.existsSync(platformPaths.exportBannerDir)) fs.mkdirSync(platformPaths.exportBannerDir, { recursive: true });
        if (!fs.existsSync(platformPaths.exportPosterDir)) fs.mkdirSync(platformPaths.exportPosterDir, { recursive: true });

        var bannerPath = path.join(platformPaths.exportBannerDir, safeProductName + ".png");
        var posterPath = path.join(platformPaths.exportPosterDir, safeProductName + ".png");
        var posterExtraPath = path.join(platformPaths.exportPosterDir, safeProductName + "_1.png");
        result = await runStandaloneArtboardExport([
          { artboardName: "横版", outputPath: bannerPath },
          { artboardName: "竖版", outputPath: posterPath },
          { artboardName: "竖版", outputPath: posterExtraPath, hideLayerNames: ["poster-1"] }
        ]);
        result.ok = true;
        result.bannerPath = bannerPath;
        result.posterPath = posterPath;
        result.posterExtraPath = posterExtraPath;
      } else {
        result = await hostBridge.runPlatformTool("export-assets.js", {
          HostScriptPath: path.join(hostBridge.getExtensionRootPath(), "host", "main.jsx"),
          BannerDir: platformPaths.exportBannerDir,
          PosterDir: platformPaths.exportPosterDir,
          HorizontalArtboardName: "横版",
          VerticalArtboardName: "竖版",
          TemplateMarker: "副本"
        });
      }

      if (!result.ok) throw new Error(result.error || "素材导出失败。");
      setStatus("素材导出完成", "success");
      appendLog("导出素材：横版 -> " + (result.bannerPath || "完成"), "success");
      appendLog("导出素材：竖版 -> " + (result.posterPath || "完成"), "success");
      appendLog("导出素材：竖版(隐藏poster-1) -> " + (result.posterExtraPath || "完成"), "success");
    } catch (error) {
      var exportErrMsg = toUserFacingError(error, "素材导出失败，请重试。");
      setStatus(exportErrMsg, "error");
      appendLog(exportErrMsg, "error");
    } finally {
      if (exportAssetsButton) {
        exportAssetsButton.disabled = phase !== "idle";
        exportAssetsButton.textContent = "导出素材";
      }
    }
  }

  // ─── 自动更新（纯 Node.js 跨平台 + 热重载） ────────────

  function showUpdateBanner(message, options) {
    if (!updateBanner || !updateBannerText) return;
    var opts = options || {};
    updateBannerText.textContent = message;
    updateBanner.classList.remove("update-banner--hidden");
    updateBanner.classList.toggle("update-banner--warn", Boolean(opts.warn));
    if (reloadPanelButton) {
      reloadPanelButton.classList.toggle("update-banner__action--hidden", !opts.showReload);
    }
  }

  function hideUpdateBanner() {
    if (updateBanner) updateBanner.classList.add("update-banner--hidden");
  }

  async function autoCheckForUpdate(isManual) {
    try {
      if (!updater || typeof updater.checkAndInstallUpdate !== "function") return;

      var platformPaths = hostBridge.resolvePlatformPaths();
      var sources = [];
      if (CONFIG.updateManifestUrl) sources.push(CONFIG.updateManifestUrl);
      if (platformPaths && platformPaths.updateManifestPath) sources.push(platformPaths.updateManifestPath);
      if (!sources.length) return;

      var extensionRoot = hostBridge.getExtensionRootPath();
      if (hostBridge.isSymlinkPath(extensionRoot)) {
        appendLog(isManual ? "开发软连接模式，跳过在线更新。" : "开发模式，跳过自动更新检查。", "muted");
        if (isManual) setStatus("开发模式无需更新", "default");
        return;
      }

      if (isManual) setStatus("正在检查更新...", "default");
      appendLog("正在检查更新...", "muted");

      var result = await updater.checkAndInstallUpdate({
        extensionRoot: extensionRoot,
        sources: sources
      });

      if (!result || !result.ok) {
        var errText = (result && result.error) || "未知错误";
        try { console.error("[Loom AI Update Error]", errText); } catch (_e) {}

        if (result && result.code === "NO_WRITE_PERMISSION") {
          showUpdateBanner("发现 v" + result.latestVersion + "，请运行一键安装脚本迁移目录", { warn: true, showReload: false });
          setStatus("需迁移至用户目录才能自动更新", "error");
          appendLog("自动更新失败：" + errText, "error");
          return;
        }

        appendLog("检查更新失败：" + errText, isManual ? "error" : "muted");
        if (isManual) setStatus("检查更新失败，详见日志", "error");
        return;
      }

      if (!result.updated) {
        hideUpdateBanner();
        appendLog("已是最新版本 (v" + result.currentVersion + ")。", "muted");
        if (isManual) setStatus("已是最新版本 v" + result.currentVersion, "success");
        return;
      }

      if (result.restartHostRequired) {
        showUpdateBanner("已更新至 v" + result.latestVersion + "，请重启 Photoshop 生效", { warn: false, showReload: false });
        setStatus("已更新至 v" + result.latestVersion + "，请重启 PS", "success");
      } else {
        showUpdateBanner("已更新至 v" + result.latestVersion, { warn: false, showReload: true });
        setStatus("已更新至 v" + result.latestVersion + "，点击立即重载", "success");
      }
      appendLog("自动更新：已从 v" + result.currentVersion + " 更新到 v" + result.latestVersion + "。", "success");
    } catch (error) {
      var msg = (error && error.message) ? error.message : String(error);
      try { console.error("[Loom AI Update Exception]", error); } catch (_e) {}
      appendLog("检查更新异常：" + msg, isManual ? "error" : "muted");
      if (isManual) setStatus("检查更新失败，详见日志", "error");
    }
  }

  // ─── Worker 状态与设置 ────────────────────────────────

  async function refreshWorkerStatus() {
    var st = await api.getWorkerStatus();
    lastWorkerStatus = st;
    if (phase !== "idle") {
      updateQueueBanner();
      return;
    }

    if (!st.reachable) {
      setConnectionState("服务离线", "offline");
      updateQueueBanner();
      return;
    }
    if (!st.online) {
      setConnectionState("PS 离线", "offline");
      updateQueueBanner();
      return;
    }
    var pending = Number(st.queue_length || 0) + (st.busy ? 1 : 0);
    if (pending > 0) {
      setConnectionState("前方 " + pending + " 人", "busy");
      updateQueueBanner();
      return;
    }
    setConnectionState("空闲", "ready");
    updateQueueBanner();
  }

  // ─── 事件绑定与启动 ───────────────────────────────────

  if (generateButton) generateButton.addEventListener("click", handleStartGenerative);
  if (upscaleButton) upscaleButton.addEventListener("click", handleStartUpscale);
  if (scale2xButton) scale2xButton.addEventListener("click", function () { setUpscaleFactor(2); });
  if (scale4xButton) scale4xButton.addEventListener("click", function () { setUpscaleFactor(4); });
  if (cancelButton) cancelButton.addEventListener("click", handleCancelAction);
  if (openTemplateButton) openTemplateButton.addEventListener("click", handleOpenTemplate);
  if (exportAssetsButton) exportAssetsButton.addEventListener("click", handleExportAssets);
  if (toggleLogButton) toggleLogButton.addEventListener("click", function () { setLogExpanded(!isLogExpanded); });
  if (versionTag) {
    versionTag.addEventListener("click", function () { autoCheckForUpdate(true); });
    versionTag.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        autoCheckForUpdate(true);
      }
    });
  }
  if (reloadPanelButton) {
    reloadPanelButton.addEventListener("click", function () {
      window.location.reload();
    });
  }

  if (promptInput) {
    promptInput.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && phase === "idle") {
        handleStartGenerative();
      }
    });
  }

  window.addEventListener("beforeunload", function () {
    stopCropFallbackPoll();
    stopBusyTimer();
    if (statusTimerId) clearInterval(statusTimerId);
    if (cropSession && cropSession.preCropImagePath) utils.cleanupFile(cropSession.preCropImagePath);
    utils.cleanupStaleExpandCaches(null);
  });

  // 启动初始化
  utils.cleanupStaleExpandCaches(null);
  registerPhotoshopCropListener();
  setUpscaleFactor(2);
  setPhase("idle");
  setLogExpanded(false);
  appendLog("Loom AI v" + CONFIG.version + " 已就绪。", "muted");
  refreshWorkerStatus();
  statusTimerId = setInterval(refreshWorkerStatus, CONFIG.statusPollIntervalMs || 15000);
  autoCheckForUpdate();
})();
