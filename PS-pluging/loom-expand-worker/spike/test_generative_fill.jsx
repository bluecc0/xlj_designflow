#target photoshop
/**
 * Spike 验证脚本：在 Windows 正版订阅机 Photoshop 上验证
 * 「选区局部生成 / 移除（syntheticFill in_painting）-> 3 变体预览 + 单份分层 PSD」。
 *
 * 使用方法：
 *   1. 在正版 Photoshop 打开一张测试图，用套索/选框拉出任意选区（若未拉选区会自动选中心 30% 区域）；
 *   2. 菜单栏：文件 > 脚本 > 浏览...，选择本文件运行；
 *   3. 结果导出至桌面 `ps-fill-spike-out/`（包含 v0~v2.jpg 和 result.psd）。
 */

(function () {
  var prevUnits = app.preferences.rulerUnits;
  var prevDialogs = app.displayDialogs;
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;

  var testDoc = null;
  try {
    if (!app.documents.length) {
      alert("请先打开一张测试图片再运行 Spike 脚本。");
      return;
    }

    var outDir = new Folder(Folder.desktop.fsName + "/ps-fill-spike-out");
    if (!outDir.exists) outDir.create();

    var hasOrigSel = false;
    var origBounds = null;
    try {
      origBounds = app.activeDocument.selection.bounds;
      hasOrigSel = origBounds != null;
    } catch (_selErr) {}

    testDoc = app.activeDocument.duplicate("spike_fill_test");
    if (testDoc.mode !== DocumentMode.RGB) testDoc.changeMode(ChangeMode.RGB);
    if (testDoc.bitsPerChannel !== BitsPerChannelType.EIGHT) testDoc.bitsPerChannel = BitsPerChannelType.EIGHT;
    try {
      if (testDoc.activeLayer && testDoc.activeLayer.isBackgroundLayer) {
        testDoc.activeLayer.isBackgroundLayer = false;
      }
    } catch (_bgErr) {}

    var w = Math.round(Number(testDoc.width.as("px")));
    var h = Math.round(Number(testDoc.height.as("px")));
    if (hasOrigSel && origBounds) {
      testDoc.selection.select([
        [Number(origBounds[0].as("px")), Number(origBounds[1].as("px"))],
        [Number(origBounds[2].as("px")), Number(origBounds[1].as("px"))],
        [Number(origBounds[2].as("px")), Number(origBounds[3].as("px"))],
        [Number(origBounds[0].as("px")), Number(origBounds[3].as("px"))]
      ]);
    } else {
      var l = Math.round(w * 0.35), t = Math.round(h * 0.35);
      var r = Math.round(w * 0.65), b = Math.round(h * 0.65);
      testDoc.selection.select([[l, t], [r, t], [r, b], [l, b]]);
    }

    // 留空 prompt = 自然移除/无缝填补；可改为具体中文或英文提示词测试局部生成
    var promptText = "";
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
    desc.putReference(charIDToTypeID("null"), ref);
    desc.putString(stringIDToTypeID("prompt"), promptText);
    desc.putString(stringIDToTypeID("serviceID"), "clio");
    desc.putString(stringIDToTypeID("workflow"), "in_painting");
    desc.putEnumerated(stringIDToTypeID("workflowType"), stringIDToTypeID("genWorkflow"), stringIDToTypeID("in_painting"));
    executeAction(stringIDToTypeID("syntheticFill"), desc, DialogModes.NO);

    var exported = 0;
    for (var i = 0; i < 3; i += 1) {
      if (i > 0) {
        var vDesc = new ActionDescriptor();
        var vRef = new ActionReference();
        vRef.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        vDesc.putReference(charIDToTypeID("null"), vRef);
        vDesc.putInteger(stringIDToTypeID("index"), i);
        vDesc.putInteger(stringIDToTypeID("remainingVariationsCount"), 3);
        executeAction(stringIDToTypeID("selectGeneratedVariation"), vDesc, DialogModes.NO);
      }
      var dup = testDoc.duplicate();
      dup.flatten();
      var jpgOpt = new JPEGSaveOptions();
      jpgOpt.quality = 11;
      dup.saveAs(new File(outDir.fsName + "/spike_fill_v" + i + ".jpg"), jpgOpt, true, Extension.LOWERCASE);
      dup.close(SaveOptions.DONOTSAVECHANGES);
      exported += 1;
    }

    var psdOpt = new PhotoshopSaveOptions();
    psdOpt.layers = true;
    psdOpt.alphaChannels = true;
    psdOpt.embedColorProfile = true;
    psdOpt.maximizeCompatibility = true;
    testDoc.saveAs(new File(outDir.fsName + "/spike_fill_result.psd"), psdOpt, true, Extension.LOWERCASE);

    testDoc.close(SaveOptions.DONOTSAVECHANGES);
    testDoc = null;
    alert("局部生成/移除 Spike 成功！PS " + app.version + "，导出 " + exported + " 个变体 + result.psd -> " + outDir.fsName);
  } catch (err) {
    if (testDoc) {
      try { testDoc.close(SaveOptions.DONOTSAVECHANGES); } catch (_ce) {}
    }
    alert("局部生成/移除 Spike 报错（PS " + app.version + "）：\n" + (err.message || err.toString()));
  } finally {
    app.preferences.rulerUnits = prevUnits;
    app.displayDialogs = prevDialogs;
  }
})();
