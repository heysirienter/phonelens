# 对 electron-builder 自带 NSIS 模板的补丁（开源版）
# 作用：
# 1) 安装/卸载页提供“显示详情”按钮（原模板为 nevershow）
# 2) 安装时把详细日志打印到详情里（原模板为 SetDetailsPrint none）
# 3) 卸载窗口标题显示“手机取景台 卸载”
# 4) 安装目录不拼入开始菜单文件夹名（保持 C:\Program Files\PhoneLens）
#
# 每次 npm install 之后运行一次：
#   powershell -ExecutionPolicy Bypass -File scripts/patch-nsis-templates.ps1
# 脚本会保留 *.orig 备份，可重复执行。

param(
  [string]$root = ''
)

$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($root)) {
  $root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
}
$tpl = Join-Path $root 'node_modules\app-builder-lib\templates\nsis'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Save-IfChanged([string]$path, [string]$new) {
  $orig = Get-Content -LiteralPath $path -Raw -Encoding UTF8
  $backup = "$path.orig"
  if (-not (Test-Path $backup)) { [System.IO.File]::WriteAllText($backup, $orig, $utf8) }
  if ($new -ne $orig) {
    [System.IO.File]::WriteAllText($path, $new, $utf8)
    Write-Host "patched: $path"
  } else {
    Write-Host "already patched: $path"
  }
}

# --- common.nsh ---
$common = Join-Path $tpl 'common.nsh'
$c = Get-Content -LiteralPath $common -Raw -Encoding UTF8
$c = $c.Replace('ShowInstDetails nevershow', 'ShowInstDetails hide')
$c = $c.Replace('ShowUninstDetails nevershow', 'ShowUninstDetails hide')
$oldName = 'Name "${PRODUCT_NAME}" "${DoubleAmpersand}"'
$newName = @'
!ifdef BUILD_UNINSTALLER
  Name "${PRODUCT_NAME} 卸载"
!else
  Name "${PRODUCT_NAME}" "${DoubleAmpersand}"
!endif
'@
if ($c -notmatch 'Name "\$\{PRODUCT_NAME\} 卸载"') {
  $c = $c.Replace($oldName, $newName)
}
Save-IfChanged $common $c

# --- installSection.nsh ---
$section = Join-Path $tpl 'installSection.nsh'
$c = Get-Content -LiteralPath $section -Raw -Encoding UTF8
$c = $c.Replace('SetDetailsPrint none', 'SetDetailsPrint both')
Save-IfChanged $section $c

# --- multiUser.nsh ---
# 去掉把 MENU_FILENAME 拼进安装根目录的三行；开始菜单分组仍由 MENU_FILENAME 控制。
$multiPath = Join-Path $tpl 'multiUser.nsh'
$c = Get-Content -LiteralPath $multiPath -Raw -Encoding UTF8
$block = @'
      !ifdef MENU_FILENAME
        StrCpy $0 "$0\${MENU_FILENAME}"
      !endif
'@
if ($c.Contains($block)) {
  $c = $c.Replace($block, '')
}
Save-IfChanged $multiPath $c

Write-Host 'NSIS template patch done.'
