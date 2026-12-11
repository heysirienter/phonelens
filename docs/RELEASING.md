# 发布新版本

## 版本号规则

遵循 [语义化版本 2.0.0（SemVer）](https://semver.org/lang/zh-CN/)：`MAJOR.MINOR.PATCH`。

- MAJOR：不兼容变更；
- MINOR：向后兼容的新功能；
- PATCH：向后兼容的修复和体验调整。

详细规则见 [`VERSIONING.md`](VERSIONING.md)。

- Git tag / GitHub Release：`v1.0.0`（带 v）；
- 软件版本号、文件属性、安装包文件名：`1.0.0`（不带 v）；
- 内部版本号已取消，构建信息写日志。

## 发布步骤

1. 更新版本：`apps/desktop/package.json` 的 `version`，以及手机页/HUD/`README-zh.txt` 中的版本文字，保持一致；
2. 重新构建并打包（见 `docs/BUILDING.md`）；
3. 在 GitHub 仓库页面进入 **Releases → Draft a new release**；
4. Tag 填带 v 的版本号（如 `v1.0.0`），标题写 `手机取景台 v1.0.0`；
5. 上传两个文件（**不要提交进 git**）：
   - `PhoneLens-Setup-<版本>.exe`
   - `PhoneLens-<版本>-portable.zip`
6. 写更新说明（新增 / 修复 / 体验调整），发布。

> GitHub 仓库对单个文件有 100MB 限制，但 **Releases 的附件支持大文件**，安装包（一百多 MB）放在 Releases 即可。

## 发布检查清单

- [ ] 安装包界面应用名称为中文“手机取景台”
- [ ] 默认安装路径是纯英文 `C:\Program Files\PhoneLens`
- [ ] 安装时自动添加防火墙规则，卸载时删除
- [ ] 桌面/开始菜单快捷方式为“手机取景台”`n- [ ] 安装目录根目录有 README-zh.txt 和三个许可证文件；开始菜单“使用说明”能打开
- [ ] 卸载时询问是否删除设置和日志
- [ ] 便携版数据保存在程序旁边的 `data/`
- [ ] 手机端能扫码打开并投屏
- [ ] LICENSE / LICENSE-OmniCam-MIT.txt / THIRD-PARTY-NOTICES.md 都在仓库里

## 关于签名

当前安装包**未签名**：首次运行会出现 SmartScreen“未知发布者”，属于预期现象。
如果以后获得代码签名证书（或通过 SignPath 等开源项目签名服务），可以消除该提示。
