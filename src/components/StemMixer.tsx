"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

type Stem = { name: string; url: string };
type Track = { name: string; url: string; buffer: AudioBuffer | null; gain: number; muted: boolean };

/**
 * Plays all stems in sync through Web Audio, with per-stem volume and mute.
 * The guitar stem starts muted, which gives you the backing track.
 */
export function StemMixer({ stems }: { stems: Stem[] }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{ src: AudioBufferSourceNode; gain: GainNode }[]>([]);
  const startedAt = useRef(0);
  const offset = useRef(0);
  const [tracks, setTracks] = useState<Track[]>(() =>
    stems.map((s) => ({ ...s, buffer: null, gain: 1, muted: /guitar/i.test(s.name) })),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);

  const duration = Math.max(0, ...tracks.map((t) => t.buffer?.duration ?? 0));

  useEffect(() => {
    let cancelled = false;
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    Promise.all(
      stems.map(async (s) => {
        const res = await fetch(s.url);
        if (!res.ok) throw new Error("fetch failed");
        return ctx.decodeAudioData(await res.arrayBuffer());
      }),
    )
      .then((buffers) => {
        if (cancelled) return;
        setTracks((prev) => prev.map((t, i) => ({ ...t, buffer: buffers[i] })));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
      nodesRef.current.forEach((n) => n.src.stop());
      ctx.close();
    };
  }, [stems]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const pos = offset.current + ctx.currentTime - startedAt.current;
      if (pos >= duration) stop(0);
      else setPosition(pos);
    }, 200);
    return () => clearInterval(id);
  }, [playing, duration]);

  function play(from = offset.current) {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.resume();
    nodesRef.current = tracks.map((t) => {
      const src = ctx.createBufferSource();
      src.buffer = t.buffer;
      const gain = ctx.createGain();
      gain.gain.value = t.muted ? 0 : t.gain;
      src.connect(gain).connect(ctx.destination);
      src.start(0, from);
      return { src, gain };
    });
    offset.current = from;
    startedAt.current = ctx.currentTime;
    setPlaying(true);
  }

  function stop(resetTo?: number) {
    const ctx = ctxRef.current;
    nodesRef.current.forEach((n) => n.src.stop());
    nodesRef.current = [];
    if (ctx) offset.current = resetTo ?? offset.current + ctx.currentTime - startedAt.current;
    setPosition(offset.current);
    setPlaying(false);
  }

  function seek(to: number) {
    if (playing) {
      stop(to);
      play(to);
    } else {
      offset.current = to;
      setPosition(to);
    }
  }

  function update(i: number, patch: Partial<Track>) {
    setTracks((prev) => {
      const next = prev.map((t, j) => (j === i ? { ...t, ...patch } : t));
      const node = nodesRef.current[i];
      if (node) node.gain.gain.value = next[i].muted ? 0 : next[i].gain;
      return next;
    });
  }

  if (loadError) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">Couldn&apos;t load the stems into the mixer. You can still play or download each one:</p>
        {stems.map((s) => (
          <div key={s.name} className="flex items-center gap-3">
            <span className="w-20 capitalize text-sm">{s.name}</span>
            <audio src={s.url} controls className="h-9" />
            <a href={s.url} className="text-sm underline" download>
              Download
            </a>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button onClick={() => (playing ? stop() : play())} disabled={loading}>
          {loading ? "Loading stems…" : playing ? "Pause" : "Play"}
        </Button>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={position}
          onChange={(e) => seek(Number(e.target.value))}
          className="flex-1 accent-accent"
          disabled={loading}
        />
        <span className="font-mono text-xs text-muted w-24 text-right">
          {fmt(position)} / {fmt(duration)}
        </span>
      </div>
      <div className="divide-y divide-line border-y border-line">
        {tracks.map((t, i) => (
          <div key={t.name} className="flex items-center gap-4 py-2">
            <span className="w-20 capitalize text-sm">{t.name}</span>
            <button
              onClick={() => update(i, { muted: !t.muted })}
              className={`text-xs px-2 py-1 rounded-sm border ${t.muted ? "border-accent text-accent" : "border-line text-muted"}`}
            >
              {t.muted ? "Muted" : "Mute"}
            </button>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.01}
              value={t.gain}
              onChange={(e) => update(i, { gain: Number(e.target.value) })}
              className="flex-1 accent-accent"
            />
            <a href={t.url} download className="text-xs underline text-muted">
              Download
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

function fmt(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}
