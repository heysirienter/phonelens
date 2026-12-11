<div align="center">

<img src="apps/desktop/resources/icons/icon.png" width="128" alt="手机取景台图标" />

# 手机取景台（PhoneLens Classroom）

**手机零安装，把手机摄像头画面投到 Windows 教室大屏。**

iPhone / 安卓都支持 · 局域网直连 · 不需要在手机上装 App · 适合课堂演示实验

</div>

---

## 这个项目是干什么的

手机取景台把手机的后置摄像头画面，通过教室里的局域网（或手机热点）实时投到 Windows 电脑的大屏上。
老师只需要用手机扫一下电脑上的二维码，在浏览器里点一下“开始投屏”，不需要在手机上安装任何软件。

适合：化学/物理实验演示、讲台特写、试卷讲解、需要把手机画面放大给全班看的场景。

## 功能

- 手机浏览器直接打开，零安装（iPhone Safari、安卓 Chrome/自带浏览器）
- 手机和电脑同一个网络即可；没有网络时用手机热点
- 电脑自动全屏显示手机画面，支持定格、缩放、截图
- 手机端支持：对焦、切换前后摄像头、手电筒、720p / 1080p / 480p 清晰度
- 手机横放/竖放时按钮自动换位置，中间留给画面
- 中文界面，安装包自动添加 Windows 防火墙规则
- 便携版：解压即用，数据保存在程序旁边，不写注册表

## 下载与安装

请到本仓库的 **Releases** 页面下载：

- `PhoneLens-Setup-<版本>.exe`：安装版（推荐）
- `PhoneLens-<版本>-portable.zip`：便携版（解压即用）

安装步骤：

1. 双击安装程序；
2. 如果 Windows 提示“Windows 已保护你的电脑”，点“更多信息 → 仍要运行”（本程序未购买代码签名证书，不是病毒）；
3. 按中文向导完成安装，安装程序会自动添加防火墙规则；
4. 双击桌面上的“手机取景台”启动。

> 系统要求：Windows 10 / Windows 11（64 位）。
> 如果电脑上没有管理员权限，可以使用便携版，但首次运行时需要允许防火墙访问。

## 怎么用

1. 电脑打开“手机取景台”，屏幕上会出现二维码；
2. 手机和电脑连同一个 Wi-Fi（或电脑连手机热点）；
3. 手机相机扫码，浏览器打开页面；
4. 点“开始投屏”，允许使用摄像头；
5. 第一次会提示“此连接非私人连接”，点“显示详细信息 → 访问此网站”（iPhone）或“高级 → 继续前往”（安卓），每台手机只需确认一次；
6. 电脑自动全屏显示手机画面。

手机页面上可以：停止投屏、对焦、切换前后摄像头、开手电筒、调清晰度。

电脑大屏上可以：退出大屏（右上角）、定格画面、缩小、原始大小、放大、截图。
键盘快捷键：`Esc` 退出大屏、`F` 定格、`S` 截图。截图保存在“图片\手机取景台”文件夹。

详细说明见 [`docs/使用说明.md`](docs/使用说明.md)。

## 常见问题

**手机打不开页面？**
确认手机和电脑在同一个网络；确认电脑防火墙允许了程序；学校网络如果隔离设备，改用手机热点。

**第一次打开提示“不安全/非私人连接”？**
这是局域网自签名证书的正常提示，因为本工具没有购买公网证书，而浏览器访问摄像头必须使用 HTTPS。按上面第 5 步确认一次即可。

**安装时提示“未知发布者”？**
程序没有购买代码签名证书，SmartScreen 会提示一次，点“更多信息 → 仍要运行”即可。

**画面卡顿？**
手机端清晰度改成 720p；让手机靠近电脑/路由器；单次演示建议不超过 15 分钟。

## 从源码构建

需要 Node.js 20+、npm，以及 Windows 10/11。

```bash
npm install
npm run build
# 安装 NSIS 模板补丁（安装程序的中文名称、显示详情、纯英文安装路径）
powershell -ExecutionPolicy Bypass -File scripts/patch-nsis-templates.ps1
npm run dist
```

产物在 `apps/desktop/release/`。更详细的构建/发布说明见：

- [`docs/BUILDING.md`](docs/BUILDING.md)
- [`docs/RELEASING.md`](docs/RELEASING.md)

## 版本号规则

本项目遵循 [语义化版本 2.0.0（SemVer）](https://semver.org/lang/zh-CN/)：

- 版本号：`MAJOR.MINOR.PATCH`，当前版本 `1.0.0`；
- **MAJOR**：不兼容变更（配置/数据格式不兼容、旧版无法升级、最低系统要求提高等）；
- **MINOR**：向后兼容的新功能（新增对焦、清晰度选项、安装包格式等）；
- **PATCH**：向后兼容的问题修复和体验调整（bug 修复、文案/布局、性能、图标等）；
- Git tag / GitHub Release 使用带 `v` 的写法，如 `v1.0.0`；软件版本号、文件属性、安装包文件名仍写 `1.0.0`（不加 v）；
- 内部版本号已取消；构建信息（Git 提交号、构建日期）只写进日志，不显示在界面。

完整规则见 [`docs/VERSIONING.md`](docs/VERSIONING.md)。

## 目录结构

```
apps/desktop/   电脑端（Electron 主进程、界面、大屏渲染、NSIS 安装配置）
apps/phone/     手机端网页（浏览器里运行的取景页面）
packages/protocol/  电脑和手机之间的消息协议
scripts/        构建辅助脚本（图标生成、NSIS 模板补丁）
docs/           使用说明、构建与发布文档
```

## 许可证与致谢

- 本项目基于开源项目 **[OmniCam](https://github.com/Orest-Z/OmniCam)**（MIT 许可证，作者 Orest Zogju）修改而来，保留其原始许可证，见 [`LICENSE-OmniCam-MIT.txt`](LICENSE-OmniCam-MIT.txt)；
- 本项目自身代码使用 MIT 许可证，见 [`LICENSE`](LICENSE)；
- 第三方组件（Electron、Chromium、React 等）的许可证见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)，以及安装目录里的 `LICENSE.electron.txt`、`LICENSES.chromium.html`；
- 安装包/便携版根目录也包含 `README-zh.txt`、`LICENSE.txt`、`LICENSE-OmniCam-MIT.txt`、`THIRD-PARTY-NOTICES.txt`。

本项目与 OmniCam 原作者无隶属关系；OmniCam 名称和版权归其原作者所有。

---

## English summary

**PhoneLens Classroom** projects a phone's rear camera to a Windows classroom screen over LAN, with no app to install on the phone. Built with Electron and WebRTC. Derived from [OmniCam](https://github.com/Orest-Z/OmniCam) (MIT). Windows 10/11, iPhone/Android browsers. See Releases for installers.
