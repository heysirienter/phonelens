// electron-builder afterSign 钩子：给主程序补全版本信息（文件属性里的“文件说明/产品名称/公司/版权/注释”等）。
//
// 注意顺序：electron-builder 会先编辑 exe 资源（图标/默认版本信息），然后把 afterSign 钩子放在这之后。
// 因此这里用 rcedit 写入的属性不会被覆盖；安装包 exe 的属性由 after-all-artifact-build.js 处理。
//
// 将来如果启用代码签名：必须在“签名之前”完成这些 exe 资源修改，否则修改会让签名失效。
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const REPO_URL = 'https://github.com/heysirienter/phonelens';

module.exports = async function afterSign(context) {
  const exe = path.join(context.appOutDir, 'PhoneLens.exe');
  if (!fs.existsSync(exe)) {
    console.warn(`[after-sign] 跳过：找不到 ${exe}`);
    return;
  }
  const rcedit = path.join(
    __dirname,
    '..',
    '..',
    '..',
    'node_modules',
    'electron-winstaller',
    'vendor',
    'rcedit.exe'
  );
  if (!fs.existsSync(rcedit)) {
    console.warn(`[after-sign] 跳过：找不到 rcedit ${rcedit}`);
    return;
  }

  const version = context.packager.appInfo.version;
  const fileVersion = version.split('.').length === 3 ? `${version}.0` : version;
  const args = [
    exe,
    '--set-file-version', fileVersion,
    '--set-product-version', version,
    '--set-version-string', 'FileDescription', '手机取景台——把手机摄像头画面投到电脑大屏',
    '--set-version-string', 'ProductName', '手机取景台',
    '--set-version-string', 'CompanyName', '手机取景台（开源项目）',
    '--set-version-string', 'LegalCopyright', 'Copyright © 2026 手机取景台（基于 MIT 许可的 OmniCam）',
    '--set-version-string', 'LegalTrademarks', 'PhoneLens',
    '--set-version-string', 'InternalName', 'PhoneLens',
    '--set-version-string', 'OriginalFilename', 'PhoneLens.exe',
    '--set-version-string', 'Comments', `开源项目：${REPO_URL}`,
  ];
  try {
    execFileSync(rcedit, args, { stdio: 'inherit' });
    console.log(`[after-sign] 已写入版本信息：${path.basename(exe)} (${version})`);
  } catch (error) {
    console.warn(`[after-sign] 写入版本信息失败（不影响构建）：${error && error.message ? error.message : error}`);
  }
};
