"use client";

/**
 * Doork — in-page alert primitives for the READY state (A3 §5): chime synthesised with the Web Audio API
 * (no mp3 asset), vibration, flashing `document.title`, and a local `Notification` when the page is visible.
 */
import { READY_VIBRATION } from "./ticketHelpers";

type AudioCtor = typeof AudioContext;

function audioCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** One shared context; created and resumed on the first user gesture ("🔔 فعّل الصوت"). */
export class ReadyChime {
  private ctx: AudioContext | null = null;

  get supported(): boolean {
    return audioCtor() !== null;
  }

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === "running";
  }

  /** Call inside a user gesture. Resolves true when the context is running. */
  async unlock(): Promise<boolean> {
    const Ctor = audioCtor();
    if (!Ctor) return false;
    try {
      if (!this.ctx) this.ctx = new Ctor();
      if (this.ctx.state !== "running") await this.ctx.resume();
      // A silent tick keeps iOS Safari happy about "a sound was started by a gesture".
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      g.gain.value = 0.0001;
      osc.connect(g).connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.01);
      return this.ctx.state === "running";
    } catch {
      return false;
    }
  }

  /** Two-tone "ding-dong" repeated `times`. No-op until unlocked. */
  play(times = 2): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const t0 = ctx.currentTime;
    const notes: [number, number][] = [
      [880, 0],
      [1174.66, 0.18],
    ];
    for (let r = 0; r < times; r++) {
      for (const [freq, off] of notes) {
        const start = t0 + r * 0.6 + off;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.42);
      }
    }
  }
}

export function vibrateReady(): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(READY_VIBRATION);
    }
  } catch {
    /* ignore */
  }
}

/** Alternate the tab title with `flash` every 900 ms; returns a stop function that restores the title. */
export function startTitleFlash(flash: string): () => void {
  if (typeof document === "undefined") return () => {};
  const original = document.title;
  let on = false;
  const id = setInterval(() => {
    on = !on;
    document.title = on ? flash : original;
  }, 900);
  return () => {
    clearInterval(id);
    document.title = original;
  };
}

/** Local (page-side) notification — only when permission is granted; never throws. */
export function showLocalNotification(title: string, body: string, tag: string): void {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const n = new Notification(title, { body, tag, icon: "/icons/icon-192x192.png" });
    n.onclick = () => {
      try {
        window.focus();
        n.close();
      } catch {
        /* ignore */
      }
    };
  } catch {
    /* ignore — some browsers throw when constructed outside a SW */
  }
}
