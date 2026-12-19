"use client";

/**
 * Tiny plucked-string synth (Karplus-Strong) for UI sounds.
 * Every button press plucks the next note of an E minor pentatonic riff,
 * so clicking around the app plays a little melody.
 */

let ctx: AudioContext | null = null;
const cache = new Map<number, AudioBuffer>();
const listeners = new Set<() => void>();

const RIFF = [52, 55, 57, 59, 62, 64, 62, 59, 57, 55]; // E3 G3 A3 B3 D4 E4 ...
let step = 0;

export function soundOn() {
  try {
    return localStorage.getItem("capo-sound") !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem("capo-sound", on ? "on" : "off");
  } catch {}
  listeners.forEach((l) => l());
}

export function subscribeSound(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function buffer(audio: AudioContext, midi: number) {
  const hit = cache.get(midi);
  if (hit) return hit;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  const sr = audio.sampleRate;
  const len = Math.floor(sr * 0.9);
  const buf = audio.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  for (let i = 0; i < len; i++) {
    const j = i % period;
    const next = ring[(j + 1) % period];
    out[i] = ring[j];
    ring[j] = 0.497 * (ring[j] + next); // slight damping, like a bronze string
  }
  cache.set(midi, buf);
  return buf;
}

/** Pluck one note. `volume` is kept low so UI sounds stay in the background. */
export function pluck(midi: number, volume = 0.12) {
  if (typeof window === "undefined" || !soundOn()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = buffer(ctx, midi);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.85);
    src.connect(gain).connect(ctx.destination);
    src.start();
  } catch {}
}

/** Pluck the next note of the riff. */
export function pluckNext(octaveShift = 0) {
  pluck(RIFF[step++ % RIFF.length] + octaveShift * 12);
}

/** Standard tuning, low to high: handy for six-item menus. */
export const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];
