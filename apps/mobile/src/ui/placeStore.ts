/**
 * Where the visitor stands in the hall (问事香案 / 藏经阁 / 问事录), outside React state so that
 * switching places re-renders only what shows the place (tabs, panels) — never the whole app or
 * the 3D tree. The camera reads the same value every frame through sceneInsets.
 */
import { useSyncExternalStore } from 'react';
import { sceneInsets } from '../scene/insets';
import type { Place } from '../scene/placeLayout';

const listeners = new Set<() => void>();
// Opened from 我的 (问卦记录, 收藏, 卦册): ← goes back to 我的, not to 首页 (2026-12-03, the user's report).
let fromMe = false;

export const placeStore = {
  get: (): Place => sceneInsets.place,
  set(p: Place) {
    fromMe = false;
    if (sceneInsets.place === p) return;
    sceneInsets.place = p;
    listeners.forEach((l) => l());
  },
  /** The page just opened was opened from 我的. */
  markFromMe() {
    fromMe = true;
  },
  /** ← on 藏经阁 / 问事录: back to 我的 when it was opened from there, else to 首页. */
  back() {
    const me = fromMe;
    placeStore.set('altar');
    if (me) window.setTimeout(() => window.dispatchEvent(new Event('wengua:me')), 0);
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const usePlace = () => useSyncExternalStore(placeStore.subscribe, placeStore.get, placeStore.get);
