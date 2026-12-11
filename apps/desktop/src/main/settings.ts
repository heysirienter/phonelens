import { app } from 'electron';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_SETTINGS, type AppSettings } from '../shared/ipc';

/** Tiny JSON-file settings store. Deliberately dependency-free (electron-store is ESM-only). */
class SettingsStore {
  private file = join(app.getPath('userData'), 'settings.json');
  private data: AppSettings = { ...DEFAULT_SETTINGS };
  private listeners = new Set<(s: AppSettings, prev: AppSettings) => void>();
  /** No settings file yet: a fresh install, not an update. */
  fresh = false;

  load(): AppSettings {
    this.fresh = !existsSync(this.file);
    let raw: Partial<AppSettings> = {};
    try {
      raw = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<AppSettings>;
      this.data = { ...DEFAULT_SETTINGS, ...raw };
    } catch {
      this.data = { ...DEFAULT_SETTINGS };
    }
    // 课堂版默认值迁移：旧版保存的是“铺满屏幕 / 软件解码”，这两个默认值在竖屏和 1080p 下
    // 分别会造成裁切、掉帧，所以第一次加载新版本时修正一次（之后用户自己的选择会保留）。
    if (raw.classroomDefaults === undefined) {
      this.data = { ...this.data, classroomDefaults: 1, scaleMode: 'fit', hardwareDecode: true };
      try {
        mkdirSync(app.getPath('userData'), { recursive: true });
        writeFileSync(this.file, JSON.stringify(this.data, null, 2));
      } catch {
        /* 写不了就只在内存里生效 */
      }
    }
    return this.data;
  }

  get(): AppSettings {
    return this.data;
  }

  update(patch: Partial<AppSettings>): AppSettings {
    const prev = this.data;
    this.data = { ...prev, ...patch };
    try {
      mkdirSync(app.getPath('userData'), { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('settings: write failed', err);
    }
    for (const l of this.listeners) l(this.data, prev);
    return this.data;
  }

  onChange(listener: (s: AppSettings, prev: AppSettings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const settings = new SettingsStore();
