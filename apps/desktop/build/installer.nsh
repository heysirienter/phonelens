; 安装向导里显示的应用名称统一为“手机取景台”；
; 安装路径、主程序名、安装包文件名仍是 PhoneLens（英文，界面外使用）。
!define /redef PRODUCT_NAME "手机取景台"

; 手机取景台 · NSIS 安装程序自定义
; 1) 中文欢迎页
; 2) 安装时自动添加 Windows 防火墙入站规则（手机才能连进来）
; 3) 卸载时删除防火墙规则，并询问是否同时删除设置和日志
; 本版不使用虚拟摄像头，不注册任何驱动。

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "欢迎安装 手机取景台"
  !define MUI_WELCOMEPAGE_TEXT "手机取景台可以把手机摄像头画面无线投到教室大屏，手机不需要安装任何软件。$\r$\n$\r$\n安装过程中会为程序添加一条 Windows 防火墙规则，让手机能够连接这台电脑；卸载时会自动删除这条规则。$\r$\n$\r$\n点击“下一步”继续。"
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customInstall
  SetDetailsPrint both
  DetailPrint "正在添加 Windows 防火墙规则..."
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="手机取景台"'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="手机取景台" dir=in action=allow program="$INSTDIR\PhoneLens.exe" enable=yes profile=private description="允许手机连接本机上的手机取景台"'
  Pop $0
  ${If} $0 != 0
    MessageBox MB_ICONEXCLAMATION "防火墙规则添加失败（代码 $0）。手机可能无法连接；请在 Windows 防火墙中手动允许 PhoneLens.exe。"
  ${EndIf}
  DetailPrint "正在创建使用说明快捷方式..."
  !ifdef MENU_FILENAME
    CreateDirectory "$SMPROGRAMS\${MENU_FILENAME}"
    CreateShortCut "$SMPROGRAMS\${MENU_FILENAME}\手机取景台 使用说明.lnk" "$INSTDIR\README-zh.txt"
  !else
    CreateShortCut "$SMPROGRAMS\手机取景台 使用说明.lnk" "$INSTDIR\README-zh.txt"
  !endif
!macroend

!macro customUnInstall
  SetDetailsPrint both
  DetailPrint "正在删除 Windows 防火墙规则..."
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="手机取景台"'
  !ifdef MENU_FILENAME
    Delete "$SMPROGRAMS\${MENU_FILENAME}\手机取景台 使用说明.lnk"
  !else
    Delete "$SMPROGRAMS\手机取景台 使用说明.lnk"
  !endif
  ; 默认保留设置和日志；选择“是”则一起删除。
  MessageBox MB_YESNO|MB_ICONQUESTION "是否同时删除设置和日志？$\r$\n$\r$\n选择“是”会删除 $APPDATA\PhoneLens（包括取景页面证书和日志）；选择“否”则保留，方便以后重装继续使用。" IDNO +2
  RMDir /r "$APPDATA\PhoneLens"
!macroend
