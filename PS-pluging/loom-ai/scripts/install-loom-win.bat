@echo off
setlocal
set "LOOM_BAT_PATH=%~f0"
set "LOOM_SOURCE_DIR=%~dp0"
chcp 65001 >nul 2>&1
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $c=[IO.File]::ReadAllText($env:LOOM_BAT_PATH,[Text.UTF8Encoding]::new($false)); $m='#==='+'PS_BEGIN==='; $i=$c.LastIndexOf($m); if($i -lt 0){throw 'Installer payload missing.'}; Invoke-Expression ($c.Substring($i + $m.Length))"
set "EXIT_CODE=%ERRORLEVEL%"
echo.
if not "%EXIT_CODE%"=="0" (
  echo [FAILED] Installation exited with error code %EXIT_CODE%.
)
pause
exit /b %EXIT_CODE%

#===PS_BEGIN===
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$BundleId = "com.loom.ai.painter"
$DefaultShareDir = "\\192.168.152.52\素材库\工具\loom"
$UserCepRoot = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$TargetDir = Join-Path $UserCepRoot $BundleId
$LegacyDirs = @(
  "C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\$BundleId",
  "C:\Program Files\Common Files\Adobe\CEP\extensions\$BundleId"
)

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "      Loom AI 一键安装程序 (Windows)      " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# 1. 开启 CSXS 11~16 PlayerDebugMode
Write-Host "[1/4] 正在开启 Photoshop CEP 扩展调试模式 (CSXS 11-16)..."
foreach ($ver in @("11", "12", "13", "14", "15", "16")) {
  $regPath = "HKCU:\Software\Adobe\CSXS.$ver"
  if (-not (Test-Path $regPath)) {
    New-Item -Path $regPath -Force | Out-Null
  }
  New-ItemProperty -Path $regPath -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
}
Write-Host "      已开启 PlayerDebugMode。" -ForegroundColor Green

# 2. 定位安装包（优先脚本同目录，其次局域网共享目录）
Write-Host "[2/4] 正在查找最新插件安装包..."
$candidateDirs = @()
if ($env:LOOM_SOURCE_DIR) {
  $candidateDirs += $env:LOOM_SOURCE_DIR.TrimEnd('\', '/')
}
if ($candidateDirs -notcontains $DefaultShareDir) {
  $candidateDirs += $DefaultShareDir
}

$packagePath = $null
$expectedSha256 = $null
$packageVersion = $null
$resolvedBundleId = $BundleId

foreach ($dir in $candidateDirs) {
  if (-not $dir) { continue }
  try {
    if (-not (Test-Path -LiteralPath $dir)) { continue }
  } catch { continue }

  $manifestPath = Join-Path $dir "latest.json"
  if (Test-Path -LiteralPath $manifestPath) {
    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($manifest.packageFile) {
      $candidateZip = Join-Path $dir ([string]$manifest.packageFile)
      if (Test-Path -LiteralPath $candidateZip) {
        $packagePath = $candidateZip
        $packageVersion = [string]$manifest.version
        if ($manifest.sha256) { $expectedSha256 = ([string]$manifest.sha256).Trim().ToLowerInvariant() }
        if ($manifest.bundleId) { $resolvedBundleId = [string]$manifest.bundleId }
        break
      }
    }
  }

  $zips = Get-ChildItem -LiteralPath $dir -Filter "loom-ai-*.zip" -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending
  if ($zips -and $zips.Count -gt 0) {
    $packagePath = $zips[0].FullName
    break
  }

  $fallbackZip = Join-Path $dir "$BundleId.zip"
  if (Test-Path -LiteralPath $fallbackZip) {
    $packagePath = $fallbackZip
    break
  }
}

if (-not $packagePath) {
  throw "未找到插件安装包。请确认已连接局域网共享目录：$DefaultShareDir"
}
Write-Host "      找到安装包：$packagePath" -ForegroundColor Green

# 3. 拷贝、校验并解压到用户级 CEP 目录
Write-Host "[3/4] 正在安装到用户目录（免管理员权限，支持后续自动更新）..."
if (-not (Test-Path -LiteralPath $UserCepRoot)) {
  New-Item -ItemType Directory -Path $UserCepRoot -Force | Out-Null
}

if (Test-Path -LiteralPath $TargetDir) {
  $existingItem = Get-Item -LiteralPath $TargetDir -Force
  $isReparse = ($existingItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0
  if ($isReparse) {
    throw "目标路径是开发软连接，已中止安装以避免覆盖开发目录：$TargetDir"
  }
}

$tempRoot = Join-Path $env:TEMP ("loom-install-" + [System.Guid]::NewGuid().ToString("N"))
$tempZip = Join-Path $tempRoot ([System.IO.Path]::GetFileName($packagePath))
$extractDir = Join-Path $tempRoot "extract"

try {
  New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
  Copy-Item -LiteralPath $packagePath -Destination $tempZip -Force

  if ($expectedSha256) {
    $actualSha256 = (Get-FileHash -LiteralPath $tempZip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualSha256 -ne $expectedSha256) {
      throw "安装包 SHA-256 校验失败，请重试或联系管理员重新发布。"
    }
  }

  Expand-Archive -LiteralPath $tempZip -DestinationPath $extractDir -Force

  $sourceRoot = $null
  $bundleSub = Join-Path $extractDir $resolvedBundleId
  if (Test-Path -LiteralPath (Join-Path $bundleSub "CSXS\manifest.xml")) {
    $sourceRoot = $bundleSub
  } elseif (Test-Path -LiteralPath (Join-Path $extractDir "CSXS\manifest.xml")) {
    $sourceRoot = $extractDir
  } else {
    $firstSub = Get-ChildItem -LiteralPath $extractDir -Directory | Where-Object {
      Test-Path -LiteralPath (Join-Path $_.FullName "CSXS\manifest.xml")
    } | Select-Object -First 1
    if ($firstSub) { $sourceRoot = $firstSub.FullName }
  }

  if (-not $sourceRoot) {
    throw "安装包结构异常：未找到 CSXS\manifest.xml。"
  }

  if (-not $packageVersion) {
    $xml = Get-Content -LiteralPath (Join-Path $sourceRoot "CSXS\manifest.xml") -Raw -Encoding UTF8
    $m = [regex]::Match($xml, 'ExtensionBundleVersion="([^"]+)"')
    if ($m.Success) { $packageVersion = $m.Groups[1].Value }
  }

  if (Test-Path -LiteralPath $TargetDir) {
    Remove-Item -LiteralPath $TargetDir -Recurse -Force
  }
  New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null

  Get-ChildItem -LiteralPath $sourceRoot -Force | Where-Object {
    $_.Name -ne "__MACOSX" -and $_.Name -ne ".DS_Store"
  } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $TargetDir -Recurse -Force
  }

  Write-Host "      安装成功 -> $TargetDir" -ForegroundColor Green
} finally {
  if (Test-Path -LiteralPath $tempRoot) {
    Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# 4. 检查并清理旧的系统目录副本（避免双份冲突及无权限自更新）
Write-Host "[4/4] 正在检查是否存在旧版系统目录残留..."
$foundLegacy = @()
foreach ($ld in $LegacyDirs) {
  if (Test-Path -LiteralPath $ld) {
    $foundLegacy += $ld
  }
}

if ($foundLegacy.Count -gt 0) {
  Write-Host "      检测到旧版系统目录残留：" -ForegroundColor Yellow
  foreach ($ld in $foundLegacy) { Write-Host "        - $ld" -ForegroundColor Yellow }
  Write-Host "      旧版在系统目录会拦截新版且无法自动更新，即将请求管理员权限自动清理..." -ForegroundColor Yellow

  $removeCmds = ($foundLegacy | ForEach-Object {
    "if (Test-Path -LiteralPath '$($_ -replace "'", "''")') { Remove-Item -LiteralPath '$($_ -replace "'", "''")' -Recurse -Force }"
  }) -join "; "

  try {
    Start-Process -FilePath "powershell.exe" -Verb RunAs -Wait -ArgumentList @(
      "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $removeCmds
    )
    $remaining = $foundLegacy | Where-Object { Test-Path -LiteralPath $_ }
    if ($remaining.Count -eq 0) {
      Write-Host "      旧版系统目录残留已清理完毕。" -ForegroundColor Green
    } else {
      Write-Host "      [提示] 仍有旧目录未删除，请手动删除后重启 Photoshop：" -ForegroundColor Yellow
      foreach ($r in $remaining) { Write-Host "        - $r" -ForegroundColor Yellow }
    }
  } catch {
    Write-Host "      [提示] 已跳过提权清理，请手动删除以下旧目录，否则 PS 可能继续加载旧版：" -ForegroundColor Yellow
    foreach ($ld in $foundLegacy) { Write-Host "        - $ld" -ForegroundColor Yellow }
  }
} else {
  Write-Host "      未发现旧版冲突目录。" -ForegroundColor Green
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
if ($packageVersion) {
  Write-Host "  Loom AI v$packageVersion 安装完成！" -ForegroundColor Green
} else {
  Write-Host "  Loom AI 安装完成！" -ForegroundColor Green
}
Write-Host "  1. 请重启 Photoshop（仅首次安装需要）" -ForegroundColor White
Write-Host "  2. 菜单打开：窗口 > 扩展（旧版） > Loom AI" -ForegroundColor White
Write-Host "  3. 后续发版将在打开面板时自动在线更新" -ForegroundColor White
Write-Host "==========================================" -ForegroundColor Green
