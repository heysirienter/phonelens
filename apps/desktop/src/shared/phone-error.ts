import type { PhoneToDesktop } from '@omnicam/protocol';

type PhoneError = Extract<PhoneToDesktop, { type: 'error' }>;

/**
 * 手机报告问题时的提示：说明发生了什么，以及在手机上怎么处理。
 * 手机上也会显示自己的提示，但这个按钮是在电脑上点的，所以电脑上也要给出答案。
 */
export function phoneErrorText(err: PhoneError, platform?: string): string {
  const phone = platform === 'iPhone' || platform === 'iPad' ? 'iPhone' : platform === 'Android' ? '安卓手机' : '手机';
  // 手机自己发来的文字：截断，避免一段很长的文字把窗口占满。
  if (!err.source) return `${phone}报告了一个问题：${String(err.message).slice(0, 200)}`;
  const what = err.source === 'mic' ? '麦克风' : '摄像头';
  switch (err.reason) {
    case 'NotAllowedError':
      return `${phone}没有允许使用${what}。请在手机浏览器的网站设置里允许${what}，然后刷新取景页面，再试一次。`;
    case 'NotReadableError':
    case 'AbortError':
      return `${phone}的${what}正被其他应用占用（例如正在通话）。请先关闭其他应用，再试一次。`;
    case 'no-encoder':
      return `${phone}的浏览器在当前网络下无法发送画面。请更新浏览器，或让手机和电脑连接普通的 Wi-Fi。`;
    case 'mic-needs-tap':
      return `${phone}需要在屏幕上点一下，才能打开麦克风。`;
    case 'NotFoundError':
      return `${phone}上没有浏览器能用的${what}。`;
    default:
      return `${phone}无法打开${what}（错误代码：${err.reason ?? '未知'}）。请再试一次；日志里有详细信息。`;
  }
}
