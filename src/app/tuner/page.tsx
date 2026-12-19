"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card, PageHeader } from "@/components/ui";
import { TUNINGS, freqToMidi, midiToFreq, midiToName } from "@/lib/music";

/** Autocorrelation pitch detection, good enough for a single guitar string. */
function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.01) return null;
  const minLag = Math.floor(sampleRate / 1000); // 1000 Hz max
  const maxLag = Math.floor(sampleRate / 60); // 60 Hz min
  let bestLag = -1;
  let best = 0;
  const corr = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < buf.length - lag; i++) sum += buf[i] * buf[i + lag];
    corr[lag] = sum;
  }
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (corr[lag] > corr[lag - 1] && corr[lag] >= corr[lag + 1] && corr[lag] > best) {
      best = corr[lag];
      bestLag = lag;
    }
  }
  if (bestLag < 0) return null;
  // parabolic interpolation for sub-sample accuracy
  const a = corr[bestLag - 1], b = corr[bestLag], c = corr[bestLag + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (bestLag + shift);
}

export default function TunerPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Tuner & Metronome">Everything here runs in your browser. Nothing is uploaded.</PageHeader>
      <div className="grid md:grid-cols-2 gap-6">
        <Tuner />
        <Metronome />
      </div>
    </div>
  );
}

function Tuner() {
  const [on, setOn] = useState(false);
  const [reading, setReading] = useState<{ note: string; cents: number; freq: number } | null>(null);
  const cleanup = useRef<() => void>(() => {});

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let raf = 0;
    let smooth = 0;
    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      if (f) {
        smooth = smooth && Math.abs(f - smooth) / smooth < 0.05 ? smooth * 0.8 + f * 0.2 : f;
        const midi = Math.round(freqToMidi(smooth));
        const cents = Math.round(1200 * Math.log2(smooth / midiToFreq(midi)));
        setReading({ note: midiToName(midi), cents, freq: smooth });
      }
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
    setOn(false);
    setReading(null);
  }

  useEffect(() => () => cleanup.current(), []);

  const inTune = reading && Math.abs(reading.cents) <= 5;
  return (
    <Card className="space-y-5">
      <h2 className="text-xl">Tuner</h2>
      <div className="text-center py-4">
        <p className={`text-7xl font-display ${inTune ? "text-accent" : ""}`}>{reading?.note ?? "--"}</p>
        <p className="font-mono text-sm text-muted mt-2">
          {reading ? `${reading.freq.toFixed(1)} Hz · ${reading.cents > 0 ? "+" : ""}${reading.cents} cents` : "Play a single string"}
        </p>
        <div className="relative h-2 bg-tabbg rounded-sm mt-5">
          <div className="absolute left-1/2 top-[-4px] w-px h-4 bg-foreground/50" />
          {reading && (
            <div
              className={`absolute top-[-3px] w-2 h-3.5 rounded-sm ${inTune ? "bg-accent" : "bg-foreground"}`}
              style={{ left: `calc(${50 + Math.max(-50, Math.min(50, reading.cents))}% - 4px)` }}
            />
          )}
        </div>
      </div>
      <p className="text-xs text-muted">Standard: {TUNINGS[0].strings.map(midiToName).join("  ")}</p>
      <Button onClick={on ? stop : start}>{on ? "Stop tuner" : "Start tuner"}</Button>
    </Card>
  );
}

function Metronome() {
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState(4);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const ctxRef = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beats);
  const taps = useRef<number[]>([]);

  useEffect(() => {
    bpmRef.current = bpm;
    beatsRef.current = beats;
  }, [bpm, beats]);

  function start() {
    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;
    ctx.resume();
    let next = ctx.currentTime + 0.05;
    let count = 0;
    // look-ahead scheduler: precise clicks even if the main thread stutters
    timer.current = setInterval(() => {
      while (next < ctx.currentTime + 0.1) {
        const accent = count % beatsRef.current === 0;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = accent ? 1500 : 1000;
        gain.gain.setValueAtTime(0.5, next);
        gain.gain.exponentialRampToValueAtTime(0.001, next + 0.05);
        osc.connect(gain).connect(ctx.destination);
        osc.start(next);
        osc.stop(next + 0.06);
        const b = count % beatsRef.current;
        setTimeout(() => setBeat(b), Math.max(0, (next - ctx.currentTime) * 1000));
        next += 60 / bpmRef.current;
        count++;
      }
    }, 25);
    setRunning(true);
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    setRunning(false);
    setBeat(-1);
  }

  function tap() {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 2) {
      const gaps = taps.current.slice(1).map((t, i) => t - taps.current[i]);
      setBpm(Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)));
    }
  }

  useEffect(() => () => stop(), []);

  return (
    <Card className="space-y-5">
      <h2 className="text-xl">Metronome</h2>
      <div className="text-center py-4">
        <p className="text-7xl font-display">{bpm}</p>
        <p className="font-mono text-sm text-muted mt-2">BPM</p>
        <div className="flex justify-center gap-2 mt-5">
          {Array.from({ length: beats }, (_, i) => (
            <div key={i} className={`w-4 h-4 rounded-sm border border-foreground/40 ${beat === i ? "bg-accent border-accent" : ""}`} />
          ))}
        </div>
      </div>
      <input type="range" min={40} max={240} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-full accent-accent" />
      <div className="flex gap-2 flex-wrap">
        <Button onClick={running ? stop : start}>{running ? "Stop" : "Start"}</Button>
        <Button variant="ghost" onClick={tap}>
          Tap tempo
        </Button>
        <select
          className="bg-field border border-line rounded-md px-2 text-sm"
          value={beats}
          onChange={(e) => setBeats(Number(e.target.value))}
        >
          {[2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n}/4
            </option>
          ))}
        </select>
      </div>
    </Card>
  );
}
