"use client";

import { useSyncExternalStore } from "react";
import type { PlayerRef } from "@remotion/player";
import type { Edl } from "@/lib/engine/edl-types";

export const totalFrames = (edl: Pick<Edl, "seconds" | "fps">) => Math.max(1, Math.round(edl.seconds * (edl.fps || 30)));

/**
 * The one playhead the preview, the timeline and the panels share (E3). It
 * lives outside React state so a playing video doesn't re-render the editor
 * 30 times a second: only what reads the frame subscribes to it.
 */
export type PlayheadState = { frame: number; playing: boolean };

export class Playhead {
  private state: PlayheadState = { frame: 0, playing: false };
  private listeners = new Set<() => void>();
  private player: PlayerRef | null = null;
  constructor(public fps: number) {}

  get = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  set(patch: Partial<PlayheadState>) {
    const next = { ...this.state, ...patch };
    if (next.frame === this.state.frame && next.playing === this.state.playing) return;
    this.state = next;
    for (const fn of this.listeners) fn();
  }
  attach(player: PlayerRef | null) {
    this.player = player;
  }
  seconds() {
    return this.state.frame / this.fps;
  }
  seek(frame: number, last?: number) {
    const f = Math.max(0, Math.round(last === undefined ? frame : Math.min(frame, last)));
    this.player?.seekTo(f);
    this.set({ frame: f });
  }
  seekSeconds(s: number, lastFrame?: number) {
    this.seek(s * this.fps, lastFrame);
  }
  toggle() {
    this.player?.toggle();
  }
  pause() {
    this.player?.pause();
  }
}

export function usePlayhead(p: Playhead): PlayheadState {
  return useSyncExternalStore(p.subscribe, p.get, p.get);
}

/** 75.4 s → "1:15.4" */
export function clock(seconds: number, tenths = true): string {
  const s = tenths ? Math.round(Math.max(0, seconds) * 10) / 10 : Math.floor(Math.max(0, seconds));
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const sec = tenths ? rest.toFixed(1).padStart(4, "0") : String(Math.floor(rest)).padStart(2, "0");
  return `${m}:${sec}`;
}
