#!/usr/bin/env node
"use strict";

const path = require("path");
const cp = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_OUTPUT_DIR = "\\\\192.168.152.52\\素材库\\工具\\loom";

function runNodeScript(scriptName, args = []) {
  return new Promise((resolve, reject) => {
    cp.execFile(
      process.execPath,
      [path.join(ROOT, "scripts", scriptName)].concat(args),
      {
        windowsHide: false,
        timeout: 120000,
        maxBuffer: 20 * 1024 * 1024
      },
      (error, stdout, stderr) => {
        if (stderr) {
          process.stderr.write(String(stderr).trim() + "\n");
        }

        const output = String(stdout || "").trim();
        if (error) {
          reject(new Error(output || error.message));
          return;
        }

        try {
          resolve(JSON.parse(output || "{}"));
        } catch (_parseError) {
          reject(new Error(output || "Script returned non-JSON output."));
        }
      }
    );
  });
}

function getArgValue(argv, flag) {
  const idx = argv.indexOf(flag);
  if (idx !== -1 && argv[idx + 1]) return argv[idx + 1];
  return null;
}

(async function main() {
  const argv = process.argv.slice(2);
  const noBump = argv.includes("--no-bump");
  const outputDir = getArgValue(argv, "--output") || getArgValue(argv, "-OutputDir") || DEFAULT_OUTPUT_DIR;
  const notes = getArgValue(argv, "--notes");

  if (!noBump) {
    const bumpArgs = [];
    const explicitVer = getArgValue(argv, "--set");
    if (explicitVer) bumpArgs.push("--set", explicitVer);
    else if (argv.includes("--major")) bumpArgs.push("--major");
    else if (argv.includes("--minor")) bumpArgs.push("--minor");

    const bumped = await runNodeScript("bump-version.js", bumpArgs);
    if (!bumped.ok) {
      throw new Error(bumped.error || "Version bump failed.");
    }
    process.stdout.write("Version bumped: " + bumped.previousVersion + " -> " + bumped.version + "\n");
  } else {
    process.stdout.write("Skipping version bump (--no-bump).\n");
  }

  const buildArgs = ["-OutputDir", outputDir];
  if (notes) buildArgs.push("-Notes", notes);
  const releaseConfig = getArgValue(argv, "--release-config") || getArgValue(argv, "-ReleaseConfig");
  const serverUrl = getArgValue(argv, "--server-url") || getArgValue(argv, "-ServerUrl");
  const authToken = getArgValue(argv, "--auth-token") || getArgValue(argv, "-AuthToken");
  const manifestUrl = getArgValue(argv, "--manifest-url") || getArgValue(argv, "-ManifestUrl");
  if (releaseConfig) buildArgs.push("-ReleaseConfig", releaseConfig);
  if (serverUrl) buildArgs.push("-ServerUrl", serverUrl);
  if (authToken) buildArgs.push("-AuthToken", authToken);
  if (manifestUrl) buildArgs.push("-ManifestUrl", manifestUrl);
  if (argv.includes("--allow-dev-config") || argv.includes("-AllowDevConfig")) {
    buildArgs.push("-AllowDevConfig");
  }

  const published = await runNodeScript("build-update-package.js", buildArgs);
  if (!published.ok) {
    throw new Error(published.error || "Package build failed.");
  }

  process.stdout.write("Published:  " + published.packagePath + "\n");
  process.stdout.write("Manifest:   " + published.latestJsonPath + "\n");
  process.stdout.write("SHA-256:    " + published.sha256 + "\n");
  if (published.installers && published.installers.length) {
    process.stdout.write("Installers: " + published.installers.join(", ") + "\n");
  }
})().catch((error) => {
  process.stderr.write((error.message || String(error)) + "\n");
  process.exit(1);
});
