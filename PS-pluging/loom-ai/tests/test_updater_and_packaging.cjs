"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const cp = require("node:child_process");

const PLUGIN_ROOT = path.resolve(__dirname, "..");
const updater = require(path.join(PLUGIN_ROOT, "client", "updater.js"));
const builder = require(path.join(PLUGIN_ROOT, "scripts", "build-update-package.js"));

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

function createTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix || "loom-test-"));
}

function makeMockInstalledExtension(dir, options) {
  const opts = options || {};
  copyTree(path.join(PLUGIN_ROOT, "CSXS"), path.join(dir, "CSXS"));
  copyTree(path.join(PLUGIN_ROOT, "client"), path.join(dir, "client"));
  const xmlPath = path.join(dir, "CSXS", "manifest.xml");
  const version = opts.version || "2.0.0";
  let xml = fs.readFileSync(xmlPath, "utf8")
    .replace(/ExtensionBundleVersion="[^"]+"/, `ExtensionBundleVersion="${version}"`)
    .replace(/Version="[^"]+"/, `Version="${version}"`);
  if (opts.extraManifestComment) {
    xml = xml + "\n<!-- " + opts.extraManifestComment + " -->\n";
  }
  fs.writeFileSync(xmlPath, xml, "utf8");

  if (opts.serverUrl || opts.authToken) {
    const cfgPath = path.join(dir, "client", "config.js");
    const patched = builder.patchStageConfigContent(fs.readFileSync(cfgPath, "utf8"), {
      expandServerUrl: opts.serverUrl,
      expandAuthToken: opts.authToken
    });
    fs.writeFileSync(cfgPath, patched, "utf8");
  }
}

function runBuildPackage(args) {
  return cp.spawnSync(
    process.execPath,
    [path.join(PLUGIN_ROOT, "scripts", "build-update-package.js")].concat(args || []),
    { encoding: "utf8" }
  );
}

test("compareVersions compares semantic versions accurately", () => {
  assert.equal(updater.compareVersions("2.1.0", "2.1.0"), 0);
  assert.equal(updater.compareVersions("2.1.1", "2.1.0") > 0, true);
  assert.equal(updater.compareVersions("2.10.0", "2.2.9") > 0, true);
  assert.equal(updater.compareVersions("2.0.0", "2.1.0") < 0, true);
  assert.equal(updater.compareVersions("2.1", "2.1.0"), 0);
});

test("build-update-package blocks placeholder dev config by default", () => {
  const work = createTempDir("loom-block-dev-");
  try {
    const outDir = path.join(work, "out");
    const proc = runBuildPackage(["-OutputDir", outDir]);
    assert.notEqual(proc.status, 0);
    const parsed = JSON.parse(String(proc.stdout || "{}").trim());
    assert.equal(parsed.ok, false);
    assert.match(parsed.error, /拒绝打包开发占位配置/);
    assert.match(parsed.error, /expandServerUrl/);
    assert.match(parsed.error, /expandAuthToken/);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("build-update-package injects release config into staging zip without mutating repo config.js", async () => {
  const work = createTempDir("loom-inject-cfg-中文-");
  const repoConfigBefore = fs.readFileSync(path.join(PLUGIN_ROOT, "client", "config.js"), "utf8");
  try {
    const outDir = path.join(work, "发布目录");
    const releaseCfgPath = path.join(work, "expand.json");
    fs.writeFileSync(releaseCfgPath, JSON.stringify({
      expandServerUrl: "http://192.168.152.193:8035/",
      expandAuthToken: "prod-secret-token-xyz",
      updateManifestUrl: "http://192.168.152.193:8035/loom/latest.json"
    }), "utf8");

    const proc = runBuildPackage(["-OutputDir", outDir, "--release-config", releaseCfgPath, "-Notes", "测试发版"]);
    assert.equal(proc.status, 0, proc.stdout + proc.stderr);
    const built = JSON.parse(proc.stdout.trim());
    assert.equal(built.ok, true);
    assert.ok(fs.existsSync(built.packagePath));
    assert.ok(fs.existsSync(built.latestJsonPath));

    // Repo client/config.js MUST remain completely untouched
    const repoConfigAfter = fs.readFileSync(path.join(PLUGIN_ROOT, "client", "config.js"), "utf8");
    assert.equal(repoConfigAfter, repoConfigBefore);
    assert.equal(builder.extractConfigStringField(repoConfigAfter, "expandAuthToken"), "");

    // Re-running build into the same outputDir overwrites existing latest.json & zip cleanly
    const proc2 = runBuildPackage(["-OutputDir", outDir, "--release-config", releaseCfgPath]);
    assert.equal(proc2.status, 0, proc2.stdout + proc2.stderr);
    assert.equal(JSON.parse(proc2.stdout.trim()).ok, true);

    // Installed extension receiving this package gets the injected prod config
    const extDir = path.join(work, "ext");
    makeMockInstalledExtension(extDir, { version: "2.0.0" });
    const res = await updater.checkAndInstallUpdate({
      extensionRoot: extDir,
      sources: [built.latestJsonPath]
    });
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.equal(res.updated, true);
    const installedCfg = fs.readFileSync(path.join(extDir, "client", "config.js"), "utf8");
    assert.equal(builder.extractConfigStringField(installedCfg, "expandServerUrl"), "http://192.168.152.193:8035");
    assert.equal(builder.extractConfigStringField(installedCfg, "expandAuthToken"), "prod-secret-token-xyz");
    assert.equal(builder.extractConfigStringField(installedCfg, "updateManifestUrl"), "http://192.168.152.193:8035/loom/latest.json");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("replaceFileSafe falls back cleanly when renameSync throws EPERM/EEXIST on Windows SMB", () => {
  const work = createTempDir("loom-smb-replace-");
  try {
    const target = path.join(work, "latest.json");
    const tmp = path.join(work, "latest.json.tmp");
    fs.writeFileSync(target, '{"version":"2.0.0"}', "utf8");
    fs.writeFileSync(tmp, '{"version":"2.1.0"}', "utf8");

    let renameCalls = 0;
    const mockFs = Object.assign({}, fs, {
      renameSync: () => {
        renameCalls += 1;
        const err = new Error("EPERM: operation not permitted");
        err.code = "EPERM";
        throw err;
      }
    });

    builder.replaceFileSafe(tmp, target, mockFs);
    assert.equal(renameCalls, 1);
    assert.equal(fs.readFileSync(target, "utf8"), '{"version":"2.1.0"}');
    assert.equal(fs.existsSync(tmp), false);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("updater handles NO_WRITE_PERMISSION, SHA-256 mismatch, restartHostRequired, HTTP fallback, and config preservation", async () => {
  const work = createTempDir("loom-updater-cases-");
  try {
    // Build a dev-placeholder package explicitly with --allow-dev-config to test client-side preservation guard
    const distDir = path.join(work, "dist");
    const proc = runBuildPackage(["-OutputDir", distDir, "--allow-dev-config"]);
    assert.equal(proc.status, 0, proc.stdout + proc.stderr);
    const built = JSON.parse(proc.stdout.trim());

    // Case 1: Read-only directory returns NO_WRITE_PERMISSION and does not modify files
    const roExt = path.join(work, "ro-ext");
    makeMockInstalledExtension(roExt, { version: "2.0.0" });
    const roRes = await updater.checkAndInstallUpdate({
      extensionRoot: roExt,
      sources: [built.latestJsonPath],
      isWritable: () => false
    });
    assert.equal(roRes.ok, false);
    assert.equal(roRes.code, "NO_WRITE_PERMISSION");
    assert.match(roRes.error, /只读\/系统目录/);
    assert.match(fs.readFileSync(path.join(roExt, "CSXS", "manifest.xml"), "utf8"), /ExtensionBundleVersion="2\.0\.0"/);

    // Case 2: Tampered SHA-256 aborts update and leaves extension intact
    const badExt = path.join(work, "bad-sha-ext");
    makeMockInstalledExtension(badExt, { version: "2.0.0" });
    const badManifestPath = path.join(distDir, "bad-latest.json");
    const manifestObj = JSON.parse(fs.readFileSync(built.latestJsonPath, "utf8"));
    manifestObj.sha256 = "f".repeat(64);
    fs.writeFileSync(badManifestPath, JSON.stringify(manifestObj), "utf8");
    const badRes = await updater.checkAndInstallUpdate({
      extensionRoot: badExt,
      sources: [badManifestPath]
    });
    assert.equal(badRes.ok, false);
    assert.match(badRes.error, /SHA-256/);
    assert.match(fs.readFileSync(path.join(badExt, "CSXS", "manifest.xml"), "utf8"), /ExtensionBundleVersion="2\.0\.0"/);

    // Case 3: Client-side guard preserves installed prod serverUrl/token when incoming package has dev placeholder
    const preserveExt = path.join(work, "preserve-ext");
    makeMockInstalledExtension(preserveExt, {
      version: "2.0.0",
      serverUrl: "http://192.168.152.193:8035",
      authToken: "designer-existing-token-123"
    });
    const preserveRes = await updater.checkAndInstallUpdate({
      extensionRoot: preserveExt,
      sources: [built.latestJsonPath]
    });
    assert.equal(preserveRes.ok, true, JSON.stringify(preserveRes));
    assert.equal(preserveRes.updated, true);
    assert.equal(preserveRes.restartHostRequired, false);
    const preservedCfg = fs.readFileSync(path.join(preserveExt, "client", "config.js"), "utf8");
    assert.equal(builder.extractConfigStringField(preservedCfg, "expandServerUrl"), "http://192.168.152.193:8035");
    assert.equal(builder.extractConfigStringField(preservedCfg, "expandAuthToken"), "designer-existing-token-123");

    // Case 4: Manifest structural change sets restartHostRequired = true
    const structExt = path.join(work, "struct-ext");
    makeMockInstalledExtension(structExt, { version: "2.0.0", extraManifestComment: "legacy-geometry" });
    const structRes = await updater.checkAndInstallUpdate({
      extensionRoot: structExt,
      sources: [built.latestJsonPath]
    });
    assert.equal(structRes.ok, true);
    assert.equal(structRes.updated, true);
    assert.equal(structRes.restartHostRequired, true);

    // Case 5: HTTP source + multi-source fallback
    const server = http.createServer((req, res) => {
      const fp = path.join(distDir, path.basename(req.url));
      if (fs.existsSync(fp)) {
        res.writeHead(200);
        fs.createReadStream(fp).pipe(res);
      } else {
        res.writeHead(404);
        res.end("missing");
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    try {
      const httpExt = path.join(work, "http-ext");
      makeMockInstalledExtension(httpExt, { version: "2.0.0" });
      const httpRes = await updater.checkAndInstallUpdate({
        extensionRoot: httpExt,
        sources: [
          `http://127.0.0.1:${port}/404.json`,
          `http://127.0.0.1:${port}/latest.json`
        ]
      });
      assert.equal(httpRes.ok, true, JSON.stringify(httpRes));
      assert.equal(httpRes.updated, true);
    } finally {
      server.close();
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("installer scripts keep required platform line endings and payload markers", () => {
  const macBuf = fs.readFileSync(path.join(PLUGIN_ROOT, "scripts", "install-loom-mac.command"));
  assert.equal(macBuf.includes(13), false, "install-loom-mac.command must use strict LF");
  assert.ok(macBuf.toString("utf8").startsWith("#!/bin/bash\n"));

  const winText = fs.readFileSync(path.join(PLUGIN_ROOT, "scripts", "install-loom-win.bat"), "utf8");
  assert.ok(winText.includes("\r\n"), "install-loom-win.bat must use CRLF");
  assert.ok(winText.includes("#===PS_BEGIN==="));
});

test("install-update.ps1 upgrades extension and rejects tampered SHA-256 on Windows", { skip: process.platform !== "win32" }, () => {
  const work = createTempDir("loom-ps1-");
  try {
    const distDir = path.join(work, "dist");
    const proc = runBuildPackage(["-OutputDir", distDir, "--allow-dev-config"]);
    assert.equal(proc.status, 0, proc.stdout + proc.stderr);
    const built = JSON.parse(proc.stdout.trim());

    const extOk = path.join(work, "ext-ok");
    makeMockInstalledExtension(extOk, { version: "2.0.0" });
    const okOut = cp.execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(PLUGIN_ROOT, "scripts", "install-update.ps1"), "-ManifestPath", built.latestJsonPath, "-ExtensionRoot", extOk],
      { encoding: "utf8" }
    );
    const okRes = JSON.parse(okOut.trim());
    assert.equal(okRes.ok, true);
    assert.equal(okRes.updated, true);

    const extBad = path.join(work, "ext-bad");
    makeMockInstalledExtension(extBad, { version: "2.0.0" });
    const badManifest = path.join(distDir, "bad.json");
    const m = JSON.parse(fs.readFileSync(built.latestJsonPath, "utf8"));
    m.sha256 = "0".repeat(64);
    fs.writeFileSync(badManifest, JSON.stringify(m), "utf8");
    const badOut = cp.execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(PLUGIN_ROOT, "scripts", "install-update.ps1"), "-ManifestPath", badManifest, "-ExtensionRoot", extBad],
      { encoding: "utf8" }
    );
    const badRes = JSON.parse(badOut.trim());
    assert.equal(badRes.ok, false);
    assert.match(badRes.error, /SHA-256/);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});
