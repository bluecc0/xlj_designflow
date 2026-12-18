(function (root) {
  "use strict";

  var fs = require("fs");
  var os = require("os");
  var path = require("path");
  var crypto = require("crypto");
  var http = require("http");
  var https = require("https");
  var url = require("url");
  var childProcess = require("child_process");

  function compareVersions(a, b) {
    var left = String(a || "0").split(".").map(function (v) { return parseInt(v, 10) || 0; });
    var right = String(b || "0").split(".").map(function (v) { return parseInt(v, 10) || 0; });
    var len = Math.max(left.length, right.length);
    for (var i = 0; i < len; i += 1) {
      var diff = (left[i] || 0) - (right[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }

  function isHttpUrl(target) {
    return /^https?:\/\//i.test(String(target || "").trim());
  }

  function quotePsSingle(value) {
    return "'" + String(value || "").replace(/'/g, "''") + "'";
  }

  function readFileUtf8Async(filePath) {
    return new Promise(function (resolve, reject) {
      fs.readFile(filePath, "utf8", function (err, data) {
        if (err) { reject(err); return; }
        resolve(String(data || "").replace(/^\uFEFF/, ""));
      });
    });
  }

  function copyFileAsync(src, dest) {
    return new Promise(function (resolve, reject) {
      fs.copyFile(src, dest, function (err) {
        if (err) { reject(err); return; }
        resolve(dest);
      });
    });
  }

  function sha256File(filePath) {
    return new Promise(function (resolve, reject) {
      var hash = crypto.createHash("sha256");
      var stream = fs.createReadStream(filePath);
      stream.on("data", function (chunk) { hash.update(chunk); });
      stream.on("error", reject);
      stream.on("end", function () { resolve(hash.digest("hex").toLowerCase()); });
    });
  }

  function removeDirSafe(dirPath) {
    try {
      if (!dirPath || !fs.existsSync(dirPath)) return;
      if (typeof fs.rmSync === "function") {
        fs.rmSync(dirPath, { recursive: true, force: true });
        return;
      }
      var entries = fs.readdirSync(dirPath);
      entries.forEach(function (name) {
        var full = path.join(dirPath, name);
        var stat = fs.lstatSync(full);
        if (stat.isDirectory()) removeDirSafe(full);
        else fs.unlinkSync(full);
      });
      fs.rmdirSync(dirPath);
    } catch (_e) {}
  }

  function fetchBufferHttp(targetUrl, timeoutMs, redirectCount) {
    return new Promise(function (resolve, reject) {
      var parsed;
      try {
        parsed = new url.URL(String(targetUrl));
      } catch (e) {
        reject(new Error("无效的更新地址：" + targetUrl));
        return;
      }
      var transport = parsed.protocol === "https:" ? https : http;
      var req = transport.request({
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: parsed.pathname + parsed.search,
        method: "GET",
        headers: { "Cache-Control": "no-cache" }
      }, function (res) {
        var status = Number(res.statusCode || 0);
        if (res.headers && res.headers.location && status >= 300 && status < 400) {
          res.resume();
          if ((redirectCount || 0) >= 5) {
            reject(new Error("更新请求重定向次数过多"));
            return;
          }
          var nextUrl = new url.URL(res.headers.location, parsed).toString();
          fetchBufferHttp(nextUrl, timeoutMs, (redirectCount || 0) + 1).then(resolve, reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error("HTTP " + status));
          return;
        }
        var chunks = [];
        res.on("data", function (c) { chunks.push(c); });
        res.on("end", function () { resolve(Buffer.concat(chunks)); });
        res.on("error", reject);
      });
      req.on("error", reject);
      req.setTimeout(timeoutMs || 15000, function () {
        req.destroy(new Error("连接超时"));
      });
      req.end();
    });
  }

  function downloadFileHttp(targetUrl, destPath, timeoutMs, redirectCount) {
    return new Promise(function (resolve, reject) {
      var parsed;
      try {
        parsed = new url.URL(String(targetUrl));
      } catch (e) {
        reject(new Error("无效的更新包地址：" + targetUrl));
        return;
      }
      var transport = parsed.protocol === "https:" ? https : http;
      var req = transport.request({
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: parsed.pathname + parsed.search,
        method: "GET",
        headers: { "Cache-Control": "no-cache" }
      }, function (res) {
        var status = Number(res.statusCode || 0);
        if (res.headers && res.headers.location && status >= 300 && status < 400) {
          res.resume();
          if ((redirectCount || 0) >= 5) {
            reject(new Error("更新包下载重定向次数过多"));
            return;
          }
          var nextUrl = new url.URL(res.headers.location, parsed).toString();
          downloadFileHttp(nextUrl, destPath, timeoutMs, (redirectCount || 0) + 1).then(resolve, reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error("下载更新包失败（HTTP " + status + "）"));
          return;
        }
        var out = fs.createWriteStream(destPath);
        res.pipe(out);
        out.on("finish", function () { out.close(function () { resolve(destPath); }); });
        out.on("error", function (err) {
          try { out.close(); } catch (_e) {}
          reject(err);
        });
      });
      req.on("error", reject);
      req.setTimeout(timeoutMs || 60000, function () {
        req.destroy(new Error("下载更新包超时"));
      });
      req.end();
    });
  }

  function loadManifestFromSource(source) {
    if (isHttpUrl(source)) {
      return fetchBufferHttp(source, 8000, 0).then(function (buf) {
        var text = buf.toString("utf8").replace(/^\uFEFF/, "").trim();
        return {
          source: source,
          sourceType: "http",
          basePath: source.replace(/\/[^/?#]*(\?.*)?$/, "/"),
          manifest: JSON.parse(text)
        };
      });
    }
    return readFileUtf8Async(source).then(function (text) {
      return {
        source: source,
        sourceType: "file",
        basePath: path.dirname(source),
        manifest: JSON.parse(text.trim())
      };
    });
  }

  function loadFirstAvailableManifest(sources) {
    var list = (sources || []).filter(function (s) { return Boolean(String(s || "").trim()); });
    if (!list.length) {
      return Promise.reject(new Error("未配置更新源"));
    }

    var errors = [];
    var idx = 0;

    function tryNext() {
      if (idx >= list.length) {
        var detail = errors.map(function (item) {
          return item.source + " (" + item.error + ")";
        }).join("; ");
        var err = new Error("无法读取更新清单：" + detail);
        err.code = "MANIFEST_UNREACHABLE";
        return Promise.reject(err);
      }
      var currentSource = String(list[idx]).trim();
      idx += 1;
      return loadManifestFromSource(currentSource).catch(function (e) {
        errors.push({ source: currentSource, error: (e && e.message) ? e.message : String(e) });
        return tryNext();
      });
    }

    return tryNext();
  }

  function readLocalManifestXml(extensionRoot) {
    var xmlPath = path.join(extensionRoot, "CSXS", "manifest.xml");
    if (!fs.existsSync(xmlPath)) {
      throw new Error("未找到本地插件清单：" + xmlPath);
    }
    return fs.readFileSync(xmlPath, "utf8");
  }

  function parseManifestVersion(xml) {
    var match = String(xml || "").match(/ExtensionBundleVersion="([^"]+)"/);
    if (!match) throw new Error("无法解析插件版本号");
    return match[1];
  }

  function normalizeManifestForStructureDiff(xml) {
    return String(xml || "")
      .replace(/\r\n/g, "\n")
      .replace(/ExtensionBundleVersion="[^"]+"/g, 'ExtensionBundleVersion=""')
      .replace(/Version="[^"]+"/g, 'Version=""')
      .trim();
  }

  function testDirectoryWritable(dirPath) {
    var probePath = path.join(dirPath, ".loom-write-probe-" + process.pid + "-" + Date.now());
    try {
      fs.writeFileSync(probePath, "ok", "utf8");
      fs.unlinkSync(probePath);
      return true;
    } catch (_e) {
      try { if (fs.existsSync(probePath)) fs.unlinkSync(probePath); } catch (_e2) {}
      return false;
    }
  }

  function extractZip(zipPath, outputDir) {
    return new Promise(function (resolve, reject) {
      if (process.platform === "win32") {
        var cmd = "Expand-Archive -LiteralPath " + quotePsSingle(zipPath) +
          " -DestinationPath " + quotePsSingle(outputDir) + " -Force";
        childProcess.execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", cmd],
          { windowsHide: true, timeout: 120000, maxBuffer: 20 * 1024 * 1024 },
          function (error, stdout, stderr) {
            if (error) {
              reject(new Error(String(stderr || stdout || error.message).trim()));
              return;
            }
            resolve();
          }
        );
        return;
      }

      if (process.platform === "darwin") {
        childProcess.execFile(
          "/usr/bin/unzip",
          ["-oq", zipPath, "-d", outputDir],
          { timeout: 120000, maxBuffer: 20 * 1024 * 1024 },
          function (error, stdout, stderr) {
            if (error) {
              reject(new Error(String(stderr || stdout || error.message).trim()));
              return;
            }
            resolve();
          }
        );
        return;
      }

      reject(new Error("不支持的操作系统：" + process.platform));
    });
  }

  function isLocalhostUrl(urlText) {
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(\/|$)/i.test(String(urlText || "").trim());
  }

  function extractConfigDefaultLiteral(jsText, fieldName) {
    var re = new RegExp(
      "\\b" + fieldName + "\\s*:\\s*String\\(\\s*localOverride\\." + fieldName + "\\s*\\|\\|\\s*\"([^\"]*)\"\\s*\\)"
    );
    var m = String(jsText || "").match(re);
    return m ? m[1] : null;
  }

  function replaceConfigDefaultLiteral(jsText, fieldName, nextValue) {
    var re = new RegExp(
      "(\\b" + fieldName + "\\s*:\\s*String\\(\\s*localOverride\\." + fieldName + "\\s*\\|\\|\\s*)\"([^\"]*)\"(\\s*\\))"
    );
    if (!re.test(jsText)) return jsText;
    return jsText.replace(re, "$1" + JSON.stringify(String(nextValue)) + "$3");
  }

  function preserveInstalledConfigContent(localJs, incomingJs) {
    if (!localJs || !incomingJs) return incomingJs;
    var result = String(incomingJs);

    var localUrl = extractConfigDefaultLiteral(localJs, "expandServerUrl");
    var incomingUrl = extractConfigDefaultLiteral(result, "expandServerUrl");
    if (localUrl && !isLocalhostUrl(localUrl) && (!incomingUrl || isLocalhostUrl(incomingUrl))) {
      result = replaceConfigDefaultLiteral(result, "expandServerUrl", localUrl);
    }

    var localToken = extractConfigDefaultLiteral(localJs, "expandAuthToken");
    var incomingToken = extractConfigDefaultLiteral(result, "expandAuthToken");
    if (localToken && localToken.trim() && (!incomingToken || !incomingToken.trim())) {
      result = replaceConfigDefaultLiteral(result, "expandAuthToken", localToken);
    }

    return result;
  }

  function preserveInstalledConfigIfPlaceholder(extensionRoot, sourceRoot) {
    try {
      var localConfigPath = path.join(extensionRoot, "client", "config.js");
      var incomingConfigPath = path.join(sourceRoot, "client", "config.js");
      if (!fs.existsSync(localConfigPath) || !fs.existsSync(incomingConfigPath)) return;
      var localJs = fs.readFileSync(localConfigPath, "utf8");
      var incomingJs = fs.readFileSync(incomingConfigPath, "utf8");
      var merged = preserveInstalledConfigContent(localJs, incomingJs);
      if (merged !== incomingJs) {
        fs.writeFileSync(incomingConfigPath, merged, "utf8");
      }
    } catch (_e) {}
  }

  function copyTreeOverwrite(sourceDir, targetDir) {
    var entries = fs.readdirSync(sourceDir);
    fs.mkdirSync(targetDir, { recursive: true });
    entries.forEach(function (entry) {
      if (entry === "__MACOSX" || entry === ".DS_Store") return;
      var src = path.join(sourceDir, entry);
      var dst = path.join(targetDir, entry);
      var stat = fs.statSync(src);
      if (stat.isDirectory()) {
        copyTreeOverwrite(src, dst);
      } else {
        fs.copyFileSync(src, dst);
      }
    });
  }

  function resolveExtractedRoot(extractDir, bundleId) {
    if (bundleId) {
      var candidate = path.join(extractDir, bundleId);
      if (fs.existsSync(path.join(candidate, "CSXS", "manifest.xml"))) {
        return candidate;
      }
    }
    if (fs.existsSync(path.join(extractDir, "CSXS", "manifest.xml"))) {
      return extractDir;
    }
    var entries = fs.readdirSync(extractDir);
    for (var i = 0; i < entries.length; i += 1) {
      if (entries[i] === "__MACOSX") continue;
      var sub = path.join(extractDir, entries[i]);
      if (fs.existsSync(path.join(sub, "CSXS", "manifest.xml"))) {
        return sub;
      }
    }
    return null;
  }

  var activeUpdatePromise = null;

  function checkAndInstallUpdate(options) {
    if (activeUpdatePromise) return activeUpdatePromise;

    var opts = options || {};
    var extensionRoot = path.resolve(opts.extensionRoot || "");
    var sources = opts.sources || [];

    activeUpdatePromise = Promise.resolve().then(function () {
      if (!extensionRoot || !fs.existsSync(extensionRoot)) {
        throw new Error("无法定位插件安装目录");
      }

      var localManifestXml = readLocalManifestXml(extensionRoot);
      var currentVersion = parseManifestVersion(localManifestXml);

      return loadFirstAvailableManifest(sources).then(function (loaded) {
        var manifest = loaded.manifest || {};
        var latestVersion = String(manifest.version || "").trim();
        var packageRef = String(manifest.packageUrl || manifest.packageFile || "").trim();

        if (!latestVersion || !packageRef) {
          throw new Error("更新清单缺少 version 或 packageFile 字段");
        }

        if (compareVersions(latestVersion, currentVersion) <= 0) {
          return {
            ok: true,
            updated: false,
            currentVersion: currentVersion,
            latestVersion: latestVersion,
            source: loaded.source
          };
        }

        var checkWritable = typeof opts.isWritable === "function" ? opts.isWritable : testDirectoryWritable;
        if (!checkWritable(extensionRoot)) {
          return {
            ok: false,
            code: "NO_WRITE_PERMISSION",
            currentVersion: currentVersion,
            latestVersion: latestVersion,
            extensionRoot: extensionRoot,
            source: loaded.source,
            error: "发现新版本 v" + latestVersion + "，但当前插件在只读/系统目录，无法自动覆盖；请运行共享目录的一键安装脚本迁移到用户目录。"
          };
        }

        var packageSource;
        if (isHttpUrl(packageRef)) {
          packageSource = packageRef;
        } else if (loaded.sourceType === "http") {
          packageSource = new url.URL(packageRef, loaded.basePath).toString();
        } else {
          packageSource = path.join(loaded.basePath, packageRef);
        }

        var tempRoot = path.join(os.tmpdir(), "loom-update-" + Date.now() + "-" + Math.random().toString(16).slice(2, 8));
        var zipName = path.basename(String(manifest.packageFile || "update.zip"));
        var zipPath = path.join(tempRoot, zipName);
        var extractDir = path.join(tempRoot, "extract");

        fs.mkdirSync(tempRoot, { recursive: true });

        var fetchPromise = isHttpUrl(packageSource)
          ? downloadFileHttp(packageSource, zipPath, 90000, 0)
          : copyFileAsync(packageSource, zipPath);

        return fetchPromise
          .then(function () {
            if (!manifest.sha256) return;
            return sha256File(zipPath).then(function (actualHash) {
              var expectedHash = String(manifest.sha256).trim().toLowerCase();
              if (actualHash !== expectedHash) {
                throw new Error("更新包完整性校验失败（SHA-256 不匹配）");
              }
            });
          })
          .then(function () {
            return extractZip(zipPath, extractDir);
          })
          .then(function () {
            var sourceRoot = resolveExtractedRoot(extractDir, manifest.bundleId || path.basename(extensionRoot));
            if (!sourceRoot) {
              throw new Error("更新包结构无效：未找到 CSXS/manifest.xml");
            }

            var incomingManifestXml = readLocalManifestXml(sourceRoot);
            var restartHostRequired = normalizeManifestForStructureDiff(localManifestXml) !==
              normalizeManifestForStructureDiff(incomingManifestXml);

            // 兜底保护：若更新包误带入开发占位配置（127.0.0.1 / 空 token），保留本机已有的现网地址与令牌
            preserveInstalledConfigIfPlaceholder(extensionRoot, sourceRoot);

            copyTreeOverwrite(sourceRoot, extensionRoot);

            return {
              ok: true,
              updated: true,
              currentVersion: currentVersion,
              latestVersion: latestVersion,
              source: loaded.source,
              reloadRequired: true,
              restartHostRequired: restartHostRequired,
              notes: manifest.notes ? String(manifest.notes) : ""
            };
          })
          .then(
            function (result) {
              removeDirSafe(tempRoot);
              return result;
            },
            function (err) {
              removeDirSafe(tempRoot);
              throw err;
            }
          );
      });
    }).catch(function (err) {
      return {
        ok: false,
        code: (err && err.code) || "UPDATE_FAILED",
        error: (err && err.message) ? err.message : String(err)
      };
    }).then(function (result) {
      activeUpdatePromise = null;
      return result;
    });

    return activeUpdatePromise;
  }

  var api = {
    compareVersions: compareVersions,
    checkAndInstallUpdate: checkAndInstallUpdate,
    testDirectoryWritable: testDirectoryWritable,
    preserveInstalledConfigContent: preserveInstalledConfigContent,
    sha256File: sha256File
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.__loom = root.__loom || {};
    root.__loom.updater = api;
  }
})(typeof window !== "undefined" ? window : null);
