#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "CSXS", "manifest.xml");
const INDEX_PATH = path.join(ROOT, "client", "index.html");
const CONFIG_PATH = path.join(ROOT, "client", "config.js");

function readFile(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function writeFile(filePath, content) {
  fs.writeFileSync(filePath, content, "utf8");
}

function getManifestVersion(xml) {
  const match = xml.match(/ExtensionBundleVersion="([^"]+)"/);
  if (!match) {
    throw new Error("Unable to parse ExtensionBundleVersion from manifest.xml");
  }
  return match[1];
}

function parseVersion(version) {
  const parts = String(version || "0.0.0").split(".").map((value) => parseInt(value, 10) || 0);
  while (parts.length < 3) {
    parts.push(0);
  }
  return parts.slice(0, 3);
}

function computeNextVersion(currentVersion, argv) {
  const setIdx = argv.indexOf("--set");
  if (setIdx !== -1 && argv[setIdx + 1]) {
    const target = String(argv[setIdx + 1]).trim();
    if (!/^\d+\.\d+\.\d+$/.test(target)) {
      throw new Error("Invalid version format (expected X.Y.Z): " + target);
    }
    return target;
  }

  const parts = parseVersion(currentVersion);
  if (argv.includes("--major")) {
    return `${parts[0] + 1}.0.0`;
  }
  if (argv.includes("--minor")) {
    return `${parts[0]}.${parts[1] + 1}.0`;
  }
  parts[2] += 1;
  return parts.join(".");
}

function replaceVersionInManifest(xml, nextVersion) {
  let output = xml.replace(/ExtensionBundleVersion="([^"]+)"/, `ExtensionBundleVersion="${nextVersion}"`);
  output = output.replace(
    /<Extension Id="com\.loom\.ai\.painter\.panel" Version="([^"]+)" \/>/,
    `<Extension Id="com.loom.ai.painter.panel" Version="${nextVersion}" />`
  );
  return output;
}

function replaceVersionInIndex(html, nextVersion) {
  return html.replace(
    /(<span[^>]*class="version-tag"[^>]*>)v[^<]+(<\/span>)/,
    `$1v${nextVersion}$2`
  );
}

function replaceVersionInConfig(js, nextVersion) {
  return js.replace(
    /(\bversion\s*:\s*")([^"]+)(")/,
    `$1${nextVersion}$3`
  );
}

function main() {
  const manifestXml = readFile(MANIFEST_PATH);
  const currentVersion = getManifestVersion(manifestXml);
  const nextVersion = computeNextVersion(currentVersion, process.argv.slice(2));

  writeFile(MANIFEST_PATH, replaceVersionInManifest(manifestXml, nextVersion));
  writeFile(INDEX_PATH, replaceVersionInIndex(readFile(INDEX_PATH), nextVersion));
  if (fs.existsSync(CONFIG_PATH)) {
    writeFile(CONFIG_PATH, replaceVersionInConfig(readFile(CONFIG_PATH), nextVersion));
  }

  process.stdout.write(JSON.stringify({
    ok: true,
    previousVersion: currentVersion,
    version: nextVersion
  }));
}

try {
  main();
} catch (error) {
  process.stdout.write(JSON.stringify({
    ok: false,
    error: error.message || String(error)
  }));
  process.exitCode = 1;
}
