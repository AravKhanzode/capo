"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card, PageHeader } from "@/components/ui";
import { Tuner } from "@/components/Tuner";

export default function TunerPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Tuner & Metronome">Everything here runs in your browser. Nothing is uploaded.</PageHeader>
      <div className="grid lg:grid-cols-[3fr_2fr] gap-6 items-start">
        <Tuner />
        <Metronome />
      </div>
    </div>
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
