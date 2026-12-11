/**
 * 大屏演示渲染（课堂模式）。
 *
 * 手机的视频帧由 WebRTC（或热点兜底链路）送到隐藏的引擎窗口；不做虚拟摄像头，直接把
 * VideoFrame 画到引擎窗口的全屏画布上。这样：
 *  - 不需要安装 DirectShow 驱动 / 不需要管理员权限；
 *  - 画面是全分辨率、全帧率的，不受 640px/10fps 预览限制；
 *  - 支持触摸操作（希沃一体机没有键盘）：屏幕上有“退出/冻结/放大/缩小/截图”按钮；
 *  - 键盘快捷键仍然可用：Esc 退出、F 冻结、R 复位、S 截图。
 */
import type { EngineSettings, StreamStats } from '../shared/ipc';

const { app, ipcRenderer } = window.require('electron') as {
  app: { getPath(name: string): string };
  ipcRenderer: { send(channel: string, ...args: unknown[]): void };
};
const { mkdirSync, writeFileSync } = window.require('node:fs') as {
  mkdirSync(path: string, opts?: { recursive?: boolean }): void;
  writeFileSync(path: string, data: Uint8Array): void;
};

// 画布内部最多按 1080p 渲染：4K 大屏上也够清楚，却能少一半以上的填充/缩放开销。
const MAX_RENDER_W = 1920;
const MAX_RENDER_H = 1080;
const HUD_MIN_INTERVAL_MS = 250;

const STATE_TEXT: Record<StreamStats['state'], string> = {
  idle: '等待手机画面。请用手机扫描电脑上的二维码。',
  connecting: '正在连接手机…',
  connected: '正在投屏',
  stalled: '手机画面已暂停。请点亮手机屏幕，并让取景页面保持在前台。',
  disconnected: '连接已断开，正在自动重新连接…',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export class Display {
  private readonly canvas = document.getElementById('stage') as HTMLCanvasElement;
  private readonly hud = document.getElementById('hud') as HTMLDivElement;
  private readonly overlay = document.getElementById('overlay') as HTMLDivElement;
  private readonly overlayTitle = document.getElementById('ov-title') as HTMLDivElement;
  private readonly overlayHint = document.getElementById('ov-hint') as HTMLDivElement;
  private readonly btnFreeze = document.getElementById('btn-freeze') as HTMLButtonElement;
  private readonly btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
  private readonly exitCorner = document.getElementById('exit-corner') as HTMLButtonElement | null;
  private readonly onExit: () => void;
  private readonly log: (...args: unknown[]) => void;

  private ctx: CanvasRenderingContext2D | null = null;
  private on = false;
  private camera = 0;
  private w = 1;
  private h = 1;
  /** 画布内部坐标 → CSS 像素的比例（限制到 1080p 用）。 */
  private scale = 1;
  private freeze = false;
  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private lastStats: StreamStats | null = null;
  private hasFrame = false;
  private lastHudAt = 0;
  private lastHudText = '';
  private toastUntil = 0;
  private loggedFirstFrame = false;

  constructor(opts: { onExit: () => void; log?: (...args: unknown[]) => void }) {
    this.onExit = opts.onExit;
    this.log = opts.log ?? (() => undefined);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', () => this.onUp());
    window.addEventListener('pointercancel', () => this.onUp());
    window.addEventListener('dblclick', () => this.resetView());
    this.exitCorner?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onExit();
    });
    document.getElementById('btn-exit')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onExit();
    });
    this.btnFreeze?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFreeze();
    });
    document.getElementById('btn-zoom-in')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.zoomBy(1.25);
    });
    document.getElementById('btn-zoom-out')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.zoomBy(1 / 1.25);
    });
    this.btnReset?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.resetView();
    });
    document.getElementById('btn-shot')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.saveScreenshot();
    });
    this.resize();
  }

  /** 引擎里这个相机的画面是否正被大屏使用（用于让手机不要进入省电降频）。 */
  isActive(camera?: number): boolean {
    return this.on && (camera === undefined || camera === this.camera);
  }

  setPresent(on: boolean, camera: number): void {
    // 如果之前在省电状态，恢复时立即让手机全速（不等下一次轮询）。
    this.on = on;
    this.camera = camera;
    this.log('[display] setPresent', on, 'camera', camera);
    if (on) {
      this.freeze = false;
      this.updateFreezeButton();
      this.resetView();
      this.hasFrame = false;
      this.loggedFirstFrame = false;
      this.lastStats = null;
      this.resize();
      this.overlay.classList.add('show');
      this.overlayTitle.textContent = '手机取景台';
      this.overlayHint.textContent = '请稍等，正在等待手机画面…';
      this.setHud('等待手机画面…', true);
    } else {
      this.overlay.classList.remove('show');
      this.hud.classList.remove('show');
    }
  }

  /** 每来一帧：画到大屏上（只有演示窗口打开且未冻结时）。 */
  drawFrame(frame: VideoFrame, camera: number, stats: StreamStats, settings: EngineSettings): void {
    this.lastStats = stats;
    this.camera = camera;
    if (!this.on || this.freeze) return;
    const ctx = this.ctx;
    if (!ctx) return;

    const sw = frame.displayWidth || frame.codedWidth;
    const sh = frame.displayHeight || frame.codedHeight;
    if (!sw || !sh) return;

    const rot = settings.rotations[camera] ?? 0;
    const swap = rot === 90 || rot === 270;
    const dw = swap ? sh : sw;
    const dh = swap ? sw : sh;
    const cw = this.w;
    const ch = this.h;
    const fit = settings.scaleMode === 'fill' ? Math.max(cw / dw, ch / dh) : Math.min(cw / dw, ch / dh);
    const drawScale = fit * this.zoom;

    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(cw / 2 + this.panX, ch / 2 + this.panY);
    ctx.scale(settings.mirror ? -drawScale : drawScale, drawScale);
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    try {
      ctx.drawImage(frame, -sw / 2, -sh / 2, sw, sh);
      this.hasFrame = true;
    } catch {
      // 帧已被回收：跳过这一张
    }
    ctx.restore();

    if (this.hasFrame) this.overlay.classList.remove('show');
    if (!this.loggedFirstFrame) {
      this.loggedFirstFrame = true;
      this.log('[display] first frame', sw, 'x', sh);
    }
    this.updateHud();
  }

  /** 统计信息到达（1 Hz），只刷新 HUD。 */
  setStats(camera: number, stats: StreamStats): void {
    this.lastStats = stats;
    this.camera = camera;
    if (this.on) this.updateHud(true);
  }

  private resize(): void {
    this.w = Math.max(1, Math.floor(window.innerWidth));
    this.h = Math.max(1, Math.floor(window.innerHeight));
    this.scale = Math.min(1, MAX_RENDER_W / this.w, MAX_RENDER_H / this.h);
    this.canvas.width = Math.max(1, Math.floor(this.w * this.scale));
    this.canvas.height = Math.max(1, Math.floor(this.h * this.scale));
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    if (this.ctx) {
      this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      this.ctx.fillStyle = '#000';
      this.ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  private hudText(): string {
    const s = this.lastStats;
    if (!s || s.state === 'idle') return '手机取景台 1.0.0 · 等待手机画面。请用手机扫描电脑上的二维码。';
    const parts: string[] = ['手机取景台 1.0.0', STATE_TEXT[s.state] ?? s.state];
    if (s.state === 'connected' || s.state === 'stalled') {
      if (s.width > 0) {
        const res = s.height >= 2160 ? '4K' : s.height >= 1080 ? '1080p' : s.height >= 720 ? '720p' : `${s.height}p`;
        parts.push(`清晰度 ${res}`);
        parts.push(`${s.fps} 帧/秒`);
        parts.push(`连接方式：${s.transport === 'link' ? '手机热点' : '局域网'}`);
      }
    }
    if (this.freeze) parts.push('画面已定格');
    if (this.zoom > 1.001) parts.push(`已放大 ${this.zoom.toFixed(1)} 倍`);
    return parts.join(' · ');
  }

  /** HUD 最多每 250ms 更新一次，且内容不变就不写 DOM（大屏时省 CPU）。 */
  private updateHud(force = false): void {
    if (!this.on) return;
    const now = performance.now();
    if (!force && now - this.lastHudAt < HUD_MIN_INTERVAL_MS) return;
    this.lastHudAt = now;
    if (now < this.toastUntil) return;
    const text = this.hudText();
    if (text !== this.lastHudText) {
      this.lastHudText = text;
      this.hud.textContent = text;
    }
    this.hud.classList.add('show');
  }

  private setHud(text: string, force = true): void {
    this.lastHudText = text;
    this.hud.textContent = text;
    this.hud.classList.add('show');
    if (force) this.lastHudAt = performance.now();
  }

  private toast(text: string): void {
    this.toastUntil = performance.now() + 2200;
    this.setHud(text);
  }

  private toggleFreeze(): void {
    if (!this.on) return;
    this.freeze = !this.freeze;
    this.updateFreezeButton();
    this.toast(this.freeze ? '画面已定格。点“恢复画面”继续。' : '画面已恢复。');
  }

  private updateFreezeButton(): void {
    const span = this.btnFreeze?.querySelector('span');
    if (span) span.textContent = this.freeze ? '恢复画面' : '定格画面';
    this.btnFreeze?.classList.toggle('on', this.freeze);
  }

  private resetView(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.updateHud(true);
  }

  private zoomBy(factor: number): void {
    this.zoom = Math.min(8, Math.max(1, this.zoom * factor));
    if (this.zoom <= 1.001) {
      this.panX = 0;
      this.panY = 0;
    }
    this.updateHud(true);
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.on) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.onExit();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      this.toggleFreeze();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      this.resetView();
      this.toast('已恢复原始大小。');
      return;
    }
    if (e.key === 's' || e.key === 'S') this.saveScreenshot();
  }

  private onWheel(e: WheelEvent): void {
    if (!this.on) return;
    e.preventDefault();
    this.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
  }

  private onDown(e: PointerEvent): void {
    if (!this.on) return;
    if ((e.target as HTMLElement)?.closest('#toolbar')) return;
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  private onMove(e: PointerEvent): void {
    if (!this.on || !this.dragging) return;
    this.panX += e.clientX - this.lastX;
    this.panY += e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  private onUp(): void {
    this.dragging = false;
  }

  private saveScreenshot(): void {
    if (!this.on || !this.hasFrame) return;
    try {
      const data = this.canvas.toDataURL('image/png');
      const base64 = data.slice(data.indexOf(',') + 1);
      const dir = `${app.getPath('pictures')}\\手机取景台`;
      mkdirSync(dir, { recursive: true });
      const now = new Date();
      const name = `取景_${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}.png`;
      const file = `${dir}\\${name}`;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      writeFileSync(file, bytes);
      this.toast('截图已保存到“图片\\手机取景台”文件夹。');
    } catch (err) {
      this.toast('截图没有保存成功，请再试一次。');
    }
  }
}
