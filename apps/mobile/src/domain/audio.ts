/**
 * 声音：一律不出（2026-12-04 用户：不要弄任何音乐在网页跟 App 里）。原来的磬、钵、铃与背景乐都已去掉，
 * 这里只留同样的接口，调用的地方不用改；什么都不播放，也不建 AudioContext。震动反馈（haptic）照旧。
 */
export class TempleAudio {
  prepare() {}
  unlock() {}
  setEnabled(_on: boolean) {}
  bowl(_strength = 1) {}
  qing(_pitch = 1, _strength = 1) {}
  knock() {}
  chime(_step: number) {}
  startMusic() {}
  stopMusic() {}
  handbell(_times = 3) {}
  suspend() {}
  resume() {}
}

export const templeAudio = new TempleAudio();

export function haptic(enabled: boolean, ms: number | number[] = 12) {
  if (!enabled) return;
  try {
    globalThis.navigator?.vibrate?.(ms);
  } catch {
    /* optional */
  }
}
