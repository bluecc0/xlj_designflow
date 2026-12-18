#!/usr/bin/env node
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const cp = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "CSXS", "manifest.xml");
const INCLUDE_PATHS = [
  "assets",
  "client",
  "CSXS",
  "host",
  "scripts",
  "README.md"
];
const EXCLUDE_NAMES = new Set([
  ".debug",
  "test",
  "tests",
  "node_modules",
  ".git",
  ".gitattributes",
  ".DS_Store",
  "Thumbs.db"
]);
const INSTALLER_EXPORTS = [
  {
    src: path.join(ROOT, "scripts", "install-loom-win.bat"),
    destName: "一键安装 Loom AI (Windows).bat"
  },
  {
    src: path.join(ROOT, "scripts", "install-loom-mac.command"),
    destName: "一键安装 Loom AI (macOS).command"
  }
];

function parseArgs(argv) {
  const result = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("-")) {
      continue;
    }
    const key = token.replace(/^-+/, "");
    const next = argv[i + 1];
    if (next && !next.startsWith("-")) {
      result[key] = next;
      i += 1;
    } else {
      result[key] = true;
    }
  }
  return result;
}

function readManifestInfo() {
  const xml = fs.readFileSync(MANIFEST_PATH, "utf8");
  const versionMatch = xml.match(/ExtensionBundleVersion="([^"]+)"/);
  const bundleMatch = xml.match(/ExtensionBundleId="([^"]+)"/);
  if (!versionMatch || !bundleMatch) {
    throw new Error("Unable to parse manifest version or bundle id.");
  }
  return {
    version: versionMatch[1],
    bundleId: bundleMatch[1]
  };
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyRecursive(sourcePath, targetPath) {
  const stat = fs.statSync(sourcePath);
  if (stat.isDirectory()) {
    ensureDir(targetPath);
    for (const entry of fs.readdirSync(sourcePath)) {
      if (EXCLUDE_NAMES.has(entry)) {
        continue;
      }
      copyRecursive(path.join(sourcePath, entry), path.join(targetPath, entry));
    }
    return;
  }
  ensureDir(path.dirname(targetPath));
  fs.copyFileSync(sourcePath, targetPath);
}

function quotePsSingle(value) {
  return "'" + String(value || "").replace(/'/g, "''") + "'";
}

function runFile(command, args) {
  return new Promise((resolve, reject) => {
    cp.execFile(command, args, { windowsHide: true, timeout: 120000, maxBuffer: 20 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || stdout || error.message));
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

async function createZip(sourceDir, zipPath) {
  if (process.platform === "win32") {
    await runFile("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy", "Bypass",
      "-Command",
      `Compress-Archive -LiteralPath ${quotePsSingle(sourceDir)} -DestinationPath ${quotePsSingle(zipPath)} -Force`
    ]);
    return;
  }

  if (process.platform === "darwin") {
    await runFile("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", sourceDir, zipPath]);
    return;
  }

  throw new Error("Unsupported platform for package build: " + process.platform);
}

function computeFileSha256(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex").toLowerCase();
}

function replaceFileSafe(tempPath, targetPath, fsImpl) {
  const f = fsImpl || fs;
  try {
    f.renameSync(tempPath, targetPath);
    return;
  } catch (renameErr) {
    const code = renameErr && renameErr.code;
    if (code !== "EPERM" && code !== "EEXIST" && code !== "EACCES" && code !== "EXDEV") {
      try { if (f.existsSync(tempPath)) f.unlinkSync(tempPath); } catch (_e) {}
      throw renameErr;
    }
    try {
      f.copyFileSync(tempPath, targetPath);
      try { f.unlinkSync(tempPath); } catch (_e) {}
      return;
    } catch (_copyErr) {
      try {
        if (f.existsSync(targetPath)) f.unlinkSync(targetPath);
        f.renameSync(tempPath, targetPath);
        return;
      } catch (finalErr) {
        try { if (f.existsSync(tempPath)) f.unlinkSync(tempPath); } catch (_e) {}
        throw finalErr;
      }
    }
  }
}

function writeFileAtomic(targetPath, content, fsImpl) {
  const f = fsImpl || fs;
  const tempPath = targetPath + ".tmp-" + process.pid + "-" + Date.now() + "-" + Math.random().toString(16).slice(2, 8);
  f.writeFileSync(tempPath, content, "utf8");
  replaceFileSafe(tempPath, targetPath, f);
}

function isLocalhostUrl(urlText) {
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(\/|$)/i.test(String(urlText || "").trim());
}

function extractConfigStringField(jsText, fieldName) {
  const re = new RegExp(
    "\\b" + fieldName + "\\s*:\\s*String\\(\\s*localOverride\\." + fieldName + "\\s*\\|\\|\\s*\"([^\"]*)\"\\s*\\)"
  );
  const m = String(jsText || "").match(re);
  return m ? m[1] : null;
}

function replaceConfigStringField(jsText, fieldName, nextValue) {
  const re = new RegExp(
    "(\\b" + fieldName + "\\s*:\\s*String\\(\\s*localOverride\\." + fieldName + "\\s*\\|\\|\\s*)\"([^\"]*)\"(\\s*\\))"
  );
  if (!re.test(jsText)) {
    throw new Error("Unable to locate " + fieldName + " field in client/config.js");
  }
  const encoded = JSON.stringify(String(nextValue));
  return jsText.replace(re, "$1" + encoded + "$3");
}

function patchStageConfigContent(jsText, overrides) {
  let next = String(jsText || "");
  const opts = overrides || {};
  if (opts.expandServerUrl) {
    next = replaceConfigStringField(next, "expandServerUrl", String(opts.expandServerUrl).trim().replace(/\/+$/, ""));
  }
  if (opts.expandAuthToken !== undefined && opts.expandAuthToken !== null && String(opts.expandAuthToken).trim() !== "") {
    next = replaceConfigStringField(next, "expandAuthToken", String(opts.expandAuthToken).trim());
  }
  if (opts.updateManifestUrl !== undefined && opts.updateManifestUrl !== null && String(opts.updateManifestUrl).trim() !== "") {
    next = replaceConfigStringField(next, "updateManifestUrl", String(opts.updateManifestUrl).trim());
  }
  return next;
}

function validateStageConfigContent(jsText) {
  const serverUrl = extractConfigStringField(jsText, "expandServerUrl");
  const authToken = extractConfigStringField(jsText, "expandAuthToken");
  const problems = [];
  if (!serverUrl || isLocalhostUrl(serverUrl)) {
    problems.push(`expandServerUrl 仍为本地开发占位地址 (${serverUrl || "空"})`);
  }
  if (!authToken || !authToken.trim()) {
    problems.push("expandAuthToken 为空");
  }
  return {
    ok: problems.length === 0,
    expandServerUrl: serverUrl || "",
    hasAuthToken: Boolean(authToken && authToken.trim()),
    problems
  };
}

function loadReleaseConfigOverrides(args) {
  const overrides = {};
  const releaseConfigPath = args["release-config"] || args.ReleaseConfig || process.env.LOOM_RELEASE_CONFIG || "";
  if (releaseConfigPath) {
    const resolved = path.resolve(String(releaseConfigPath));
    if (!fs.existsSync(resolved)) {
      throw new Error("Release config file not found: " + resolved);
    }
    const parsed = JSON.parse(fs.readFileSync(resolved, "utf8").replace(/^\uFEFF/, ""));
    if (parsed && typeof parsed === "object") {
      if (parsed.expandServerUrl) overrides.expandServerUrl = String(parsed.expandServerUrl).trim();
      if (parsed.expandAuthToken) overrides.expandAuthToken = String(parsed.expandAuthToken).trim();
      if (parsed.updateManifestUrl) overrides.updateManifestUrl = String(parsed.updateManifestUrl).trim();
    }
  }
  if (process.env.LOOM_EXPAND_SERVER_URL) overrides.expandServerUrl = process.env.LOOM_EXPAND_SERVER_URL.trim();
  if (process.env.LOOM_EXPAND_AUTH_TOKEN) overrides.expandAuthToken = process.env.LOOM_EXPAND_AUTH_TOKEN.trim();
  if (process.env.LOOM_UPDATE_MANIFEST_URL) overrides.updateManifestUrl = process.env.LOOM_UPDATE_MANIFEST_URL.trim();

  if (args["server-url"] || args.ServerUrl) overrides.expandServerUrl = String(args["server-url"] || args.ServerUrl).trim();
  if (args["auth-token"] || args.AuthToken) overrides.expandAuthToken = String(args["auth-token"] || args.AuthToken).trim();
  if (args["manifest-url"] || args.ManifestUrl) overrides.updateManifestUrl = String(args["manifest-url"] || args.ManifestUrl).trim();
  return overrides;
}

function copyInstallersToOutput(outputDir) {
  const copied = [];
  for (const item of INSTALLER_EXPORTS) {
    if (!fs.existsSync(item.src)) continue;
    const dest = path.join(outputDir, item.destName);
    fs.copyFileSync(item.src, dest);
    if (process.platform !== "win32" && dest.endsWith(".command")) {
      try { fs.chmodSync(dest, 0o755); } catch (_e) {}
    }
    copied.push(dest);
  }
  return copied;
}

function pruneOldPackages(outputDir, keepCount) {
  try {
    const zips = fs.readdirSync(outputDir)
      .filter((name) => /^loom-ai-\d+\.\d+\.\d+\.zip$/i.test(name))
      .map((name) => {
        const full = path.join(outputDir, name);
        return { name, full, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (let i = keepCount; i < zips.length; i += 1) {
      try { fs.unlinkSync(zips[i].full); } catch (_e) {}
    }
  } catch (_e) {}
}

async function main() {
  const args = parseArgs(process.argv);
  let outputDir = args.OutputDir || args.output || path.join(ROOT, "dist", "updates");
  if (/^[\\\/]/.test(outputDir) && !/^[A-Za-z]:/.test(outputDir)) {
    outputDir = "\\\\" + outputDir.replace(/^[\\\/]+/, "");
  } else {
    outputDir = path.resolve(outputDir);
  }
  ensureDir(outputDir);

  const manifestInfo = readManifestInfo();
  const packageName = `loom-ai-${manifestInfo.version}.zip`;
  const packagePath = path.join(outputDir, packageName);
  const latestJsonPath = path.join(outputDir, "latest.json");
  const stageRoot = path.join(os.tmpdir(), `loom-build-${Date.now()}`);
  const stageDir = path.join(stageRoot, manifestInfo.bundleId);

  try {
    ensureDir(stageDir);

    for (const relativePath of INCLUDE_PATHS) {
      const sourcePath = path.join(ROOT, relativePath);
      if (!fs.existsSync(sourcePath)) {
        continue;
      }
      copyRecursive(sourcePath, path.join(stageDir, relativePath));
    }

    const stageConfigPath = path.join(stageDir, "client", "config.js");
    if (fs.existsSync(stageConfigPath)) {
      const overrides = loadReleaseConfigOverrides(args);
      const originalStageConfig = fs.readFileSync(stageConfigPath, "utf8");
      const patchedStageConfig = patchStageConfigContent(originalStageConfig, overrides);
      if (patchedStageConfig !== originalStageConfig) {
        fs.writeFileSync(stageConfigPath, patchedStageConfig, "utf8");
      }
      const allowDevConfig = Boolean(args["allow-dev-config"] || args.AllowDevConfig);
      if (!allowDevConfig) {
        const check = validateStageConfigContent(patchedStageConfig);
        if (!check.ok) {
          throw new Error(
            "拒绝打包开发占位配置（" + check.problems.join("；") +
            "）：自动更新会覆盖设计师本机 client/config.js。请通过 --release-config <expand.json>、" +
            "--server-url / --auth-token 或环境变量 LOOM_EXPAND_SERVER_URL / LOOM_EXPAND_AUTH_TOKEN 注入现网配置（仅写入临时打包目录，不改动仓库）；如确认仅做开发测试请加 --allow-dev-config。"
          );
        }
      }
    }

    const tempZipPath = path.join(stageRoot, packageName);
    await createZip(stageDir, tempZipPath);

    const sha256 = computeFileSha256(tempZipPath);
    const size = fs.statSync(tempZipPath).size;

    const finalTempZip = packagePath + ".tmp-" + process.pid + "-" + Date.now();
    fs.copyFileSync(tempZipPath, finalTempZip);
    replaceFileSafe(finalTempZip, packagePath);

    const manifest = {
      version: manifestInfo.version,
      bundleId: manifestInfo.bundleId,
      packageFile: packageName,
      sha256,
      size,
      publishedAt: new Date().toISOString()
    };
    if (args.Notes || args.notes) {
      manifest.notes = String(args.Notes || args.notes);
    }
    writeFileAtomic(latestJsonPath, JSON.stringify(manifest, null, 2));

    const installers = copyInstallersToOutput(outputDir);
    pruneOldPackages(outputDir, 5);

    process.stdout.write(JSON.stringify({
      ok: true,
      version: manifestInfo.version,
      sha256,
      size,
      packagePath,
      latestJsonPath,
      installers
    }));
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main().catch((error) => {
    process.stdout.write(JSON.stringify({ ok: false, error: error.message || String(error) }));
    process.exitCode = 1;
  });
} else {
  module.exports = {
    replaceFileSafe,
    writeFileAtomic,
    patchStageConfigContent,
    validateStageConfigContent,
    extractConfigStringField,
    isLocalhostUrl
  };
}
