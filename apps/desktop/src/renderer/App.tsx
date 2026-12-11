import { useEffect, useRef, useState } from 'react';
import { HelpCircle, Maximize2, Minimize2, RotateCcw, Settings as SettingsIcon, Smartphone, Wifi, X } from 'lucide-react';
import type { DesktopToPhone } from '@omnicam/protocol';
import type { AppSettings, ConnectionState, PairingInfo, StreamStats } from '../shared/ipc';
import { useAppState } from './useAppState';

const STATUS_TEXT: Record<ConnectionState, string> = {
  idle: '等待手机连接',
  connecting: '正在连接手机',
  connected: '正在投屏',
  stalled: '手机画面已暂停',
  disconnected: '正在重新连接',
};

interface Toast {
  id: number;
  text: string;
}

function useToasts() {
  const [items, setItems] = useState<Toast[]>([]);
  const push = (text: string) => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 10000);
  };
  return { items, push };
}

/** 设置界面里的手机画面预览：低帧率，只用来确认手机拍到的是什么。 */
function PreviewCanvas({ live }: { live: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void window.omnicam.setPreview(true);
    let ctx: CanvasRenderingContext2D | null = null;
    const off = window.omnicam.onPreviewFrame((frame) => {
      const canvas = ref.current;
      if (!canvas) return;
      if (canvas.width !== frame.width || canvas.height !== frame.height) {
        canvas.width = frame.width;
        canvas.height = frame.height;
        ctx = null;
      }
      ctx ??= canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      if (!ctx) return;
      const rgba = frame.rgba;
      ctx.putImageData(
        new ImageData(new Uint8ClampedArray(rgba.buffer as ArrayBuffer, rgba.byteOffset, rgba.byteLength), frame.width, frame.height),
        0,
        0,
      );
    });
    const onVis = () => void window.omnicam.setPreview(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => {
      off();
      document.removeEventListener('visibilitychange', onVis);
      void window.omnicam.setPreview(false);
    };
  }, []);
  return (
    <div className={'preview-box' + (live ? ' live' : '')}>
      <canvas ref={ref} />
      {!live && (
        <div className="preview-empty">
          <Smartphone size={30} strokeWidth={1.5} />
          <span>手机连接后，这里会显示画面</span>
        </div>
      )}
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="chip">
      <i>{label}</i>
      {value}
    </span>
  );
}

function StatsRow({ stats }: { stats: StreamStats }) {
  const res = stats.height >= 2160 ? '4K' : stats.height >= 1080 ? '1080p' : stats.height >= 720 ? '720p' : stats.width > 0 ? `${stats.height}p` : '—';
  const link = stats.transport === 'link' ? '手机热点' : '局域网';
  return (
    <div className="chips">
      <Chip label="清晰度" value={res} />
      <Chip label="帧率" value={stats.fps ? `${stats.fps} 帧/秒` : '—'} />
      <Chip label="网速" value={stats.bitrateKbps ? `${(stats.bitrateKbps / 1000).toFixed(1)} Mb/s` : '—'} />
      <Chip label="响应" value={stats.rttMs ? `${stats.rttMs} 毫秒` : '—'} />
      <Chip label="连接方式" value={stats.width > 0 ? link : '—'} />
    </div>
  );
}

function PairPanel({
  pairing,
  settings,
  onOpenSettings,
}: {
  pairing: PairingInfo | null;
  settings: AppSettings;
  onOpenSettings: () => void;
}) {
  return (
    <div className="pair">
      <div className="pair-head">
        <h1>手机扫码，开始投屏</h1>
        <p>手机不用安装任何软件：用手机相机扫描下面的二维码，在网页里点“开始投屏”即可。</p>
      </div>
      <div className="pair-body">
        <div className="qr-wrap">
          {pairing ? <img src={pairing.qrDataUrl} alt="配对二维码" /> : <div className="qr-placeholder">正在生成二维码，请稍等…</div>}
          <div className="qr-hint">
            <Wifi size={15} />
            {pairing ? `手机和电脑要连在同一个网络：${pairing.ip}` : '正在检查网络地址…'}
          </div>
        </div>
        <ol className="steps">
          <li>
            <b>连接同一个网络</b>
            <span>手机和这台电脑连在同一个网络里。教室没有网络时，可以让手机开热点，再用电脑连接这个热点。</span>
          </li>
          <li>
            <b>扫描二维码</b>
            <span>iPhone 用系统相机扫描；安卓用相机或浏览器扫描，然后在浏览器里打开。</span>
          </li>
          <li>
            <b>点“开始投屏”</b>
            <span>在手机上点“开始投屏”，并按提示允许使用摄像头。</span>
          </li>
          <li>
            <b>处理第一次的安全提示</b>
            <span>
              第一次打开时，浏览器会提示“此连接非私人连接”或“不安全”。这是教室局域网直连的正常提示，不是故障。iPhone 点“显示详细信息 →
              访问此网站”；安卓点“高级 → 继续前往”。
            </span>
          </li>
        </ol>
      </div>
      <div className="pair-foot">
        <button className="btn" onClick={() => void window.omnicam.rotateToken()}>
          <RotateCcw size={16} /> 换一个二维码
        </button>
        <button className="btn ghost" onClick={onOpenSettings}>
          <SettingsIcon size={16} /> 画面设置（清晰度、方向）
        </button>
        <span className="muted">视频只在教室里传输，不上传互联网。</span>
      </div>
    </div>
  );
}

function LivePanel({
  stats,
  presenting,
  onPresent,
  onDisconnect,
  onOpenSettings,
  onControl,
}: {
  stats: StreamStats;
  presenting: boolean;
  onPresent: (on: boolean) => void;
  onDisconnect: () => void;
  onOpenSettings: () => void;
  onControl: (msg: DesktopToPhone) => void;
}) {
  const facing = stats.trackInfo?.facing;
  return (
    <div className="live">
      {presenting ? (
        <div className="present-banner">
          <div>
            <b>正在大屏演示</b>
            <span>手机画面正在教室大屏上全屏显示。要退出大屏，点下面的按钮，或在电脑上按 Esc 键。</span>
          </div>
          <button className="btn light" onClick={() => onPresent(false)}>
            <Minimize2 size={17} /> 退出大屏
          </button>
        </div>
      ) : (
        <div className="present-banner idle">
          <div>
            <b>手机已连接</b>
            <span>点下面的按钮，把手机画面全屏显示到教室大屏上。</span>
          </div>
          <button className="btn primary big" onClick={() => onPresent(true)}>
            <Maximize2 size={19} /> 开始大屏演示
          </button>
        </div>
      )}

      {stats.state === 'stalled' && (
        <div className="notice warn">
          手机画面已暂停。请点亮手机屏幕，并让取景页面保持在前台；同时确认没有来电，低电量模式已关闭。
        </div>
      )}
      {stats.state === 'disconnected' && <div className="notice warn">连接已断开，电脑正在自动重新连接。请确认手机上的取景页面还开着。</div>}

      <StatsRow stats={stats} />
      <div className="live-actions">
        <button className="btn ghost" onClick={onOpenSettings}>
          <SettingsIcon size={16} /> 画面设置
        </button>
        <button
          className="btn ghost"
          onClick={() => onControl({ type: 'switchCamera', facing: facing === 'environment' ? 'user' : 'environment' })}
        >
          <Smartphone size={16} /> {facing === 'environment' ? '切换到前置摄像头' : '切换到后置摄像头'}
        </button>
        <button className="btn ghost danger" onClick={onDisconnect}>
          <X size={16} /> 停止投屏
        </button>
        <span className="muted">投屏期间请让手机保持亮屏、接电源，建议横放手机。</span>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={'toggle' + (checked ? ' on' : '')} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function SettingsDialog({
  settings,
  stats,
  onPatch,
  onControl,
  onClose,
}: {
  settings: AppSettings;
  stats: StreamStats;
  onPatch: (patch: Partial<AppSettings>) => void;
  onControl: (msg: DesktopToPhone) => void;
  onClose: () => void;
}) {
  const [preset, setPreset] = useState<'720p' | '1080p'>('720p');
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>画面设置</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label>手机清晰度</label>
            <div className="seg">
              <button
                className={preset === '720p' ? 'on' : ''}
                onClick={() => {
                  setPreset('720p');
                  onControl({ type: 'setResolution', preset: '720p' });
                }}
              >
                720p（更稳定）
              </button>
              <button
                className={preset === '1080p' ? 'on' : ''}
                onClick={() => {
                  setPreset('1080p');
                  onControl({ type: 'setResolution', preset: '1080p' });
                }}
              >
                1080p（更清晰）
              </button>
            </div>
            <span className="hint">
              当前手机正在发送：{stats.width > 0 ? `${stats.width}×${stats.height}` : '等待画面'}。如果画面卡，先用 720p。
            </span>
          </div>

          <div className="field">
            <label>画面旋转</label>
            <div className="seg">
              {([0, 90, 180, 270] as const).map((r) => (
                <button key={r} className={settings.rotation === r ? 'on' : ''} onClick={() => onPatch({ rotation: r })}>
                  {r}°
                </button>
              ))}
            </div>
            <span className="hint">手机横放时一般选 0°。如果画面倒着或侧着，用这里纠正。</span>
          </div>

          <div className="field row">
            <div>
              <label>画面镜像</label>
              <span className="hint">左右翻转画面，像照镜子一样</span>
            </div>
            <Toggle checked={settings.mirror} onChange={(v) => onPatch({ mirror: v })} />
          </div>

          <div className="field">
            <label>显示方式</label>
            <div className="seg">
              <button className={settings.scaleMode === 'fill' ? 'on' : ''} onClick={() => onPatch({ scaleMode: 'fill' })}>
                铺满屏幕
              </button>
              <button className={settings.scaleMode === 'fit' ? 'on' : ''} onClick={() => onPatch({ scaleMode: 'fit' })}>
                完整显示（留黑边）
              </button>
            </div>
            <span className="hint">手机竖着拍时用“完整显示”，画面不会被裁掉。</span>
          </div>

          <div className="field row">
            <div>
              <label>连接后自动全屏</label>
              <span className="hint">手机一连接，自动在教室大屏上全屏显示</span>
            </div>
            <Toggle checked={settings.autoPresent} onChange={(v) => onPatch({ autoPresent: v })} />
          </div>

          <div className="field row">
            <div>
              <label>大屏窗口置顶</label>
              <span className="hint">让大屏画面盖在其他窗口最上面（一般不需要）</span>
            </div>
            <Toggle checked={settings.presentAlwaysOnTop} onChange={(v) => onPatch({ presentAlwaysOnTop: v })} />
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
}

function HelpDialog({ onClose, version }: { onClose: () => void; version: string }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>使用说明</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body help">
          <h3>第一次打开时的安全提示</h3>
          <p>
            手机第一次打开取景页面时，浏览器可能提示“此连接非私人连接”或“不安全”。这是因为画面只在教室的局域网里传输、不经过任何网站，属于正常提示，不是故障，也不是病毒。iPhone
            点“显示详细信息 → 访问此网站”；安卓点“高级 → 继续前往”。每台手机在同一个网络只需要确认一次。
          </p>
          <h3>手机要保持亮屏</h3>
          <p>
            投屏期间请让取景页面保持在前台、手机屏幕常亮。锁屏、切到其他应用或来电话都会暂停画面。演示前请关闭低电量模式，并把手机接上电源；iPhone
            还可以打开“引导式访问”，避免误触退出。
          </p>
          <h3>连不上电脑</h3>
          <p>
            先确认手机和电脑在同一个网络。教室没有网络时，用手机开热点，让电脑连接这个热点即可，不需要流量。学校网络如果隔离设备，也请改用手机热点。
          </p>
          <h3>画面卡顿</h3>
          <p>
            先在“画面设置”里把清晰度切成 720p；让手机靠近路由器或电脑；单次演示尽量不超过 15 分钟。手机发热时先暂停一会儿。
          </p>
          <h3>画面模糊</h3>
          <p>
            在手机上点“对焦”按钮，让它重新对焦；也可以把手机拿近一点，或点“切换前置/后置”换到后置摄像头。尽量不要用数码放大。
          </p>
          <h3>大屏上的按钮</h3>
          <p>
            右上角“退出大屏”可以直接回到电脑主界面。底部工具栏有：退出、定格画面/恢复画面、缩小、原始大小、放大、截图。接键盘时也可以用 Esc
            退出、F 定格、S 截图。
          </p>
          <h3>手机页面上的按钮</h3>
          <p>停止投屏、对焦、切换前置/后置、手电筒、清晰度。手机横放时按钮在左侧，竖放时按钮在顶部，中间留给画面。</p>
          <h3>截图保存位置</h3>
          <p>截图保存在电脑“图片”文件夹下的“手机取景台”文件夹里。</p>
          <h3>关于</h3>
          <p>手机取景台 {version} · 开源项目，基于 MIT 许可的 OmniCam 修改。</p>
          <p>
            项目主页与问题反馈：
            <a
              className="help-link"
              href="https://github.com/heysirienter/phonelens"
              onClick={(e) => {
                e.preventDefault();
                void window.omnicam.openExternal('https://github.com/heysirienter/phonelens');
              }}
            >
              github.com/heysirienter/phonelens
            </a>
          </p>
          <p>许可证：MIT；安装目录中的 LICENSE.txt、LICENSE-OmniCam-MIT.txt、THIRD-PARTY-NOTICES.txt。</p>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const { state, setSettings, control } = useAppState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const { items, push } = useToasts();

  useEffect(() => window.omnicam.onPhoneError((text) => push(text)), [push]);

  if (!state) return <div className="app" />;
  const { pairing, settings, stats, presenting } = state;
  const live = stats.state !== 'idle';
  const present = (on: boolean) => void window.omnicam.setPresent(on);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          手机取景台
          <span className="brand-sub">教室大屏 · 手机不用安装软件</span>
        </div>
        <div className="spacer" />
        <span className={`status-pill ${stats.state}${presenting ? ' presenting' : ''}`}>
          <i />
          {presenting ? '正在大屏演示' : STATUS_TEXT[stats.state]}
          {stats.device ? ` · ${stats.device.platform}` : ''}
        </span>
        <button className="icon-btn" title="使用说明" onClick={() => setHelpOpen(true)}>
          <HelpCircle size={18} />
        </button>
        <button className="icon-btn" title="画面设置" onClick={() => setSettingsOpen(true)}>
          <SettingsIcon size={18} />
        </button>
      </header>

      <main className="main">
        <section className="stage">
          {live ? (
            <LivePanel
              stats={stats}
              presenting={presenting}
              onPresent={present}
              onDisconnect={() => void window.omnicam.disconnect()}
              onOpenSettings={() => setSettingsOpen(true)}
              onControl={(m) => void control(m)}
            />
          ) : (
            <PairPanel pairing={pairing} settings={settings} onOpenSettings={() => setSettingsOpen(true)} />
          )}
        </section>

        <aside className="side">
          <div className="side-card">
            <div className="side-title">手机画面预览</div>
            <PreviewCanvas live={live} />
            <div className="side-note">
              {live ? '这里显示的是低帧率预览；教室大屏上显示的是清晰画面。' : '手机扫码连接后，这里会显示手机拍到的画面。'}
            </div>
          </div>
          <div className="side-card tips">
            <div className="side-title">课堂提示</div>
            <ul>
              <li>手机横放，用后置摄像头，用支架从上方拍摄实验台。</li>
              <li>手机保持亮屏并接电源；演示前请关闭低电量模式。</li>
              <li>单次演示建议不超过 15 分钟；手机发热时先暂停。</li>
            </ul>
          </div>
          <div className="side-card meta">
            <span>版本 {state.version}</span>
            <span>视频只在教室内传输</span>
          </div>
        </aside>
      </main>

      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          stats={stats}
          onPatch={(p) => void setSettings(p)}
          onControl={(m) => void control(m)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {helpOpen && <HelpDialog version={state.version} onClose={() => setHelpOpen(false)} />}

      <div className="toasts">
        {items.map((t) => (
          <div className="toast" key={t.id}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
