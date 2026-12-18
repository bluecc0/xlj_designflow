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
  "node_modules",
  ".git",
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

function writeFileAtomic(targetPath, content) {
  const tempPath = targetPath + ".tmp-" + process.pid + "-" + Date.now();
  fs.writeFileSync(tempPath, content, "utf8");
  fs.renameSync(tempPath, targetPath);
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

    const tempZipPath = path.join(stageRoot, packageName);
    await createZip(stageDir, tempZipPath);

    const sha256 = computeFileSha256(tempZipPath);
    const size = fs.statSync(tempZipPath).size;

    const finalTempZip = packagePath + ".tmp-" + Date.now();
    fs.copyFileSync(tempZipPath, finalTempZip);
    if (fs.existsSync(packagePath)) {
      fs.unlinkSync(packagePath);
    }
    fs.renameSync(finalTempZip, packagePath);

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

main().catch((error) => {
  process.stdout.write(JSON.stringify({ ok: false, error: error.message || String(error) }));
  process.exitCode = 1;
});
