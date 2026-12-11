# 从源码构建

## 环境要求

- Windows 10 / Windows 11（64 位）
- Node.js 20 或更高版本，npm（随 Node 一起安装）
- 构建安装包需要网络下载 Electron / NSIS 组件

## 步骤

在仓库根目录执行：

```bash
npm install
npm run build
```

`npm run build` 会依次构建手机页面和电脑端；手机页面构建到
`apps/desktop/resources/phone/`（这个目录是构建产物，不提交到 git）。

### 打安装包前：给 NSIS 模板打补丁

安装程序的中文名称、“显示详情”按钮、纯英文安装路径，依赖对
`node_modules/app-builder-lib/templates/nsis/` 里模板的少量补丁。
**每次 `npm install` 之后**都要运行一次：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/patch-nsis-templates.ps1
```

脚本会先备份 `.orig`，可重复执行；如果重装依赖后安装包界面变回英文或安装路径又出现中文，重新运行它即可。

### 生成安装包（NSIS）

```bash
npm run dist
```

产物在 `apps/desktop/release/`，文件名类似：

- `PhoneLens-Setup-<公开版本>.exe`（安装包）
- `win-unpacked/`（免安装的完整程序目录）

如果在中国大陆访问 GitHub 下载 Electron/NSIS 很慢，可以在运行前设置镜像：

```powershell
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'
```

### 生成便携版

便携版就是 `win-unpacked` 目录 + 一个 `portable.txt` 标记文件：

```powershell
Copy-Item apps/desktop/release/win-unpacked dist/PhoneLens-<公开版本> -Recurse
Set-Content dist/PhoneLens-<公开版本>/portable.txt '手机取景台便携版'
Compress-Archive dist/PhoneLens-<公开版本> dist/PhoneLens-<公开版本>-portable.zip
```

有 `portable.txt` 时，程序会把设置、日志和证书保存在 exe 旁边的 `data/` 文件夹；
没有这个文件时使用 `%APPDATA%\PhoneLens`（安装版）。

## 代码结构

- `apps/desktop/src/main/`：Electron 主进程（本地 HTTPS 服务、二维码、托盘、大屏窗口）
- `apps/desktop/src/engine/`：大屏画面渲染（WebRTC 接收、定格、缩放、截图）
- `apps/desktop/src/renderer/`：电脑端主界面
- `apps/phone/src/`：手机浏览器页面（摄像头采集、WebRTC 推流）
- `packages/protocol/`：电脑和手机之间的消息类型
- `apps/desktop/build/installer.nsh`：安装程序的自定义（欢迎页、防火墙规则、卸载清理）
- `apps/desktop/electron-builder.yml`：打包配置

## 常见构建问题

- **安装包界面又变回英文**：忘记运行 `scripts/patch-nsis-templates.ps1`；
- **安装后路径又带中文**：同上，模板补丁被 `npm install` 覆盖；
- **Electron 下载失败**：设置上面的镜像环境变量后重试；
- **没有代码签名证书**：构建会正常完成，但安装包是未签名的，首次运行会有 SmartScreen 提示。

## 安装目录中的文档与版本信息

- 安装目录根目录会包含 README-zh.txt、LICENSE.txt、LICENSE-OmniCam-MIT.txt、THIRD-PARTY-NOTICES.txt（由 extraFiles 复制）；README-zh.txt 里的许可证说明与此对应；
- 主程序的文件属性由 uild/after-pack.js 在打包后调用 cedit 写入（文件说明、产品名称、公司、版权、商标、注释、原始文件名）；修改这些字段后重新运行 
pm run dist 即可；
- 注意：cedit.exe 来自开发依赖 electron-winstaller，执行 
pm install 后即可使用。

> 将来启用代码签名时：exe 资源补丁（afterSign / afterAllArtifactBuild）必须在签名之前完成，否则修改会让签名失效；届时需要调整构建顺序。
