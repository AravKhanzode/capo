"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card, inputClass } from "./ui";
import { NOTE_NAMES, TUNINGS, freqToMidi, midiToFreq, midiToName } from "@/lib/music";

const IN_TUNE_CENTS = 4;
const HOLD_MS = 800; // how long a string must stay in tune to count as tuned

/** Autocorrelation pitch detection, good enough for a single guitar string. */
function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.008) return null;
  const minLag = Math.floor(sampleRate / 1100);
  const maxLag = Math.floor(sampleRate / 60);
  const corr = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < buf.length - lag; i++) sum += buf[i] * buf[i + lag];
    corr[lag] = sum;
  }
  // first peak that reaches 90% of the strongest one avoids octave-down errors
  let max = 0;
  for (let lag = minLag + 1; lag <= maxLag; lag++) max = Math.max(max, corr[lag]);
  let bestLag = -1;
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (corr[lag] > corr[lag - 1] && corr[lag] >= corr[lag + 1] && corr[lag] > 0.9 * max) {
      bestLag = lag;
      break;
    }
  }
  if (bestLag < 0) return null;
  const a = corr[bestLag - 1], b = corr[bestLag], c = corr[bestLag + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (bestLag + shift);
}

const cents = (freq: number, targetMidi: number) => 1200 * Math.log2(freq / midiToFreq(targetMidi));

type Reading = { freq: number; target: number; cents: number; stringIndex: number | null };

export function Tuner() {
  const [tuningId, setTuningId] = useState("standard");
  const [mode, setMode] = useState<"auto" | "chromatic" | number>("auto"); // number = locked string
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [tuned, setTuned] = useState<Set<number>>(new Set());
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const needleRef = useRef<SVGGElement>(null);
  const cleanup = useRef<() => void>(() => {});
  const settings = useRef({ tuningId, mode });
  const inTuneSince = useRef<number | null>(null);

  const tuning = TUNINGS.find((t) => t.id === tuningId)!;

  useEffect(() => {
    settings.current = { tuningId, mode };
  }, [tuningId, mode]);

  function changeTuning(id: string) {
    setTuningId(id);
    setTuned(new Set());
  }

  useEffect(() => () => cleanup.current(), []);

  async function listInputs() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setInputs(all.filter((d) => d.kind === "audioinput"));
    } catch {}
  }

  async function start(id = deviceId) {
    setError(null);
    cleanup.current();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: id ? { exact: id } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      setError("Couldn't open that input. Check your browser's microphone permission.");
      return;
    }
    listInputs();
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const recent: number[] = [];
    let needle = 0;
    let target = 0;
    let lastHeard = 0;
    let raf = 0;

    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      const now = performance.now();
      if (f) {
        recent.push(f);
        if (recent.length > 5) recent.shift();
        const freq = [...recent].sort((x, y) => x - y)[Math.floor(recent.length / 2)];
        const { tuningId: tid, mode: m } = settings.current;
        const strings = TUNINGS.find((t) => t.id === tid)!.strings;
        let targetMidi: number;
        let stringIndex: number | null = null;
        if (m === "chromatic") {
          targetMidi = Math.round(freqToMidi(freq));
        } else if (typeof m === "number") {
          stringIndex = m;
          targetMidi = strings[m];
        } else {
          stringIndex = strings.reduce(
            (best, midi, i) => (Math.abs(cents(freq, midi)) < Math.abs(cents(freq, strings[best])) ? i : best),
            0,
          );
          targetMidi = strings[stringIndex];
        }
        const c = cents(freq, targetMidi);
        target = Math.max(-50, Math.min(50, c));
        lastHeard = now;
        setReading({ freq, target: targetMidi, cents: c, stringIndex });

        if (Math.abs(c) <= IN_TUNE_CENTS && stringIndex !== null) {
          inTuneSince.current ??= now;
          if (now - inTuneSince.current > HOLD_MS) {
            const si = stringIndex;
            setTuned((prev) => (prev.has(si) ? prev : new Set(prev).add(si)));
          }
        } else {
          inTuneSince.current = null;
        }
      } else if (now - lastHeard > 1500) {
        target = 0;
        recent.length = 0;
        inTuneSince.current = null;
        setReading(null);
      }
      // ease the needle toward its target like a damped analog meter
      needle += (target - needle) * 0.18;
      needleRef.current?.setAttribute("transform", `rotate(${needle * 1.1} 150 160)`);
      raf = requestAnimationFrame(loop);
    };
    loop();
    cleanup.current = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    };
    setOn(true);
  }

  function stop() {
    cleanup.current();
    cleanup.current = () => {};
    setOn(false);
    setReading(null);
    needleRef.current?.setAttribute("transform", "rotate(0 150 160)");
  }

  function playReference(midi: number) {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = midiToFreq(midi);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 2.1);
    osc.onended = () => ctx.close();
  }

  const c = reading?.cents ?? 0;
  const inTune = reading !== null && Math.abs(c) <= IN_TUNE_CENTS;
  const status = !reading
    ? on
      ? "Pluck a string"
      : "Tuner is off"
    : inTune
      ? "In tune"
      : c < 0
        ? `Flat: tune up ${Math.abs(c) > 50 ? "a lot" : ""}`
        : `Sharp: tune down ${Math.abs(c) > 50 ? "a lot" : ""}`;
  const noteLetter = reading ? NOTE_NAMES[reading.target % 12] : "–";
  const octave = reading ? Math.floor(reading.target / 12) - 1 : "";

  return (
    <Card className="space-y-6">
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm flex-1 min-w-48">
          <span className="text-muted">Tuning</span>
          <select className={inputClass} value={tuningId} onChange={(e) => changeTuning(e.target.value)}>
            {TUNINGS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex border border-line rounded-md overflow-hidden text-sm">
          {(["auto", "chromatic"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-2 capitalize ${mode === m ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`}
            >
              {m === "auto" ? "Auto string" : "Chromatic"}
            </button>
          ))}
        </div>
      </div>

      {/* The meter: a damped needle over a ±50 cent scale, like a pedal tuner. */}
      <div className="rounded-lg border border-line bg-tabbg px-4 pt-6 pb-4">
        <svg viewBox="0 0 300 180" className="w-full max-w-md mx-auto block" role="img" aria-label={`${status}, ${Math.round(c)} cents`}>
          {Array.from({ length: 21 }, (_, i) => {
            const v = (i - 10) * 5;
            const angle = ((v * 1.1 - 90) * Math.PI) / 180;
            const major = v % 25 === 0;
            const r1 = major ? 112 : 120;
            return (
              <line
                key={i}
                x1={150 + r1 * Math.cos(angle)}
                y1={160 + r1 * Math.sin(angle)}
                x2={150 + 130 * Math.cos(angle)}
                y2={160 + 130 * Math.sin(angle)}
                stroke={Math.abs(v) <= 5 ? "var(--ok)" : "var(--muted)"}
                strokeWidth={major ? 2.5 : 1.2}
              />
            );
          })}
          <path
            d={arcPath(150, 160, 138, -IN_TUNE_CENTS * 1.1, IN_TUNE_CENTS * 1.1)}
            stroke="var(--ok)"
            strokeWidth="6"
            fill="none"
          />
          <text x="40" y="150" fontSize="12" fill="var(--muted)" textAnchor="middle">flat</text>
          <text x="260" y="150" fontSize="12" fill="var(--muted)" textAnchor="middle">sharp</text>
          <g ref={needleRef} transform="rotate(0 150 160)">
            <line x1="150" y1="160" x2="150" y2="38" stroke={inTune ? "var(--ok)" : "var(--accent)"} strokeWidth="3" strokeLinecap="round" />
          </g>
          <circle cx="150" cy="160" r="7" fill="var(--fg)" />
        </svg>
        <div className="text-center -mt-2">
          <p className={`font-display text-7xl leading-none ${inTune ? "text-ok" : ""}`}>
            {noteLetter}
            <span className="text-2xl text-muted align-top ml-1">{octave}</span>
          </p>
          <p className={`mt-3 text-sm font-medium ${inTune ? "text-ok" : "text-foreground"}`}>{status}</p>
          <p className="font-mono text-xs text-muted mt-1">
            {reading
              ? `${reading.freq.toFixed(1)} Hz · target ${midiToFreq(reading.target).toFixed(1)} Hz · ${c > 0 ? "+" : ""}${Math.round(c)} cents`
              : "\u00a0"}
          </p>
        </div>
      </div>

      {/* Strings, low to high. Tap one to lock the tuner to it, or play its reference pitch. */}
      {mode !== "chromatic" && (
        <div>
          <div className="flex justify-between items-baseline mb-2">
            <p className="text-sm text-muted">
              {typeof mode === "number" ? "Locked to one string. Tap it again to go back to auto." : "Tap a string to lock onto it."}
            </p>
            <p className="text-xs text-muted">{tuned.size}/6 tuned</p>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {tuning.strings.map((midi, i) => {
              const active = reading?.stringIndex === i;
              const locked = mode === i;
              const done = tuned.has(i);
              return (
                <div key={i} className="flex flex-col gap-1">
                  <button
                    onClick={() => setMode(locked ? "auto" : i)}
                    className={`rounded-md border py-3 text-center ${
                      active
                        ? inTune
                          ? "border-ok bg-ok text-background"
                          : "border-accent bg-accent text-on-accent"
                        : locked
                          ? "border-foreground"
                          : done
                            ? "border-ok"
                            : "border-line"
                    }`}
                  >
                    <span className="block font-display text-2xl leading-none">{NOTE_NAMES[midi % 12]}</span>
                    <span className={`block text-[11px] mt-1 ${active ? "" : done ? "text-ok" : "text-muted"}`}>
                      {done ? "tuned" : midiToName(midi)}
                    </span>
                  </button>
                  <button
                    onClick={() => playReference(midi)}
                    className="text-[11px] text-muted hover:text-foreground"
                    aria-label={`Play reference ${midiToName(midi)}`}
                  >
                    play
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <Button onClick={() => (on ? stop() : start())}>{on ? "Stop tuner" : "Start tuner"}</Button>
        {inputs.length > 1 && (
          <select
            className="bg-field border border-line rounded-md px-2 py-2 text-sm max-w-64"
            value={deviceId}
            onChange={(e) => {
              setDeviceId(e.target.value);
              if (on) start(e.target.value);
            }}
            aria-label="Audio input"
          >
            <option value="">Default input</option>
            {inputs.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Input ${i + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <p className="text-xs text-muted">
        Works with your laptop mic, or plug in through an audio interface and pick it from the input list once the tuner is on.
      </p>
    </Card>
  );
}

function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number) {
  const p = (d: number) => {
    const a = ((d - 90) * Math.PI) / 180;
    return `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
  };
  return `M ${p(fromDeg)} A ${r} ${r} 0 0 1 ${p(toDeg)}`;
}
