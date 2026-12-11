import { app, Menu, Tray, nativeImage } from 'electron';
import type { StreamStats } from '../shared/ipc';
import { engine } from './engine-bridge';
import { createOrShowUiWindow, iconPath, markQuitting } from './ui-window';
import { disconnectPhone } from './actions';

let tray: Tray | null = null;
let liveIcon = false;

const STATE_LABEL: Record<StreamStats['state'], string> = {
  idle: '等待手机连接',
  connecting: '正在连接手机…',
  connected: '正在投屏',
  stalled: '手机画面已暂停',
  disconnected: '手机连接已断开',
};

function icon(live: boolean) {
  // Windows: multi-size .ico so the glyph is crisp at every DPI. Elsewhere: png + @2x.
  const file = process.platform === 'win32' ? (live ? 'tray-live.ico' : 'tray.ico') : live ? 'tray-live.png' : 'tray.png';
  const img = nativeImage.createFromPath(iconPath(file));
  if (process.platform === 'darwin') img.setTemplateImage(!live);
  return img;
}

export function createTray(): Tray {
  if (tray) return tray;
  tray = new Tray(icon(false));
  tray.setToolTip('手机取景台');
  tray.on('click', () => createOrShowUiWindow());
  updateTray();
  return tray;
}

const isLive = (state: StreamStats['state']) => state === 'connected' || state === 'stalled';

/** Live when any camera is; the label and the menu are about the camera the window shows. */
export function updateTray(): void {
  if (!tray) return;
  const stats = engine.statsOf(engine.shown);
  const liveCameras = engine.states().filter(isLive).length;
  const live = liveCameras > 0;
  if (live !== liveIcon) {
    tray.setImage(icon(live));
    liveIcon = live;
  }
  const phone = stats.device?.platform;
  const label =
    engine.count > 1 && live
      ? `${liveCameras} 路正在投屏`
      : STATE_LABEL[stats.state] + (live && phone ? ` · ${phone}` : '');
  tray.setToolTip(`手机取景台 — ${label}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label, enabled: false },
      { type: 'separator' },
      { label: '打开主界面', click: () => createOrShowUiWindow() },
      {
        label: '切换前置/后置摄像头',
        enabled: isLive(stats.state) && stats.sources?.camera !== false,
        click: () => engine.control(engine.shown, { type: 'switchCamera' }),
      },
      {
        label: '停止投屏',
        enabled: stats.state !== 'idle',
        click: () => void disconnectPhone(),
      },
      { type: 'separator' },
      {
        label: '退出手机取景台',
        click: () => {
          markQuitting();
          app.quit();
        },
      },
    ]),
  );
}
