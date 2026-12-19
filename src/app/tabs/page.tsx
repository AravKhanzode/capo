"use client";

import { useMemo, useState } from "react";
import { AudioInput } from "@/components/AudioInput";
import { Button, Card, ErrorNote, PageHeader, ResultSkeleton, TabBlock, inputClass } from "@/components/ui";
import { TUNINGS, assignFrets, midiToName, notesForPrompt, renderAsciiTab, type DetectedNote } from "@/lib/music";
import { transcribe } from "@/lib/transcribe";

type TabResult = {
  key: string;
  tempo_bpm: number;
  time_signature: string;
  difficulty: string;
  chords: string[];
  scale_for_soloing: string;
  sections: { name: string; tab: string; explanation: string }[];
  techniques: string[];
  practice_tips: string[];
  summary: string;
};

export default function TabsPage() {
  const [audio, setAudio] = useState<{ blob: Blob; name: string; url: string } | null>(null);
  const [tuningId, setTuningId] = useState("standard");
  const [capo, setCapo] = useState(0);
  const [context, setContext] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [detected, setDetected] = useState<{ notes: DetectedNote[]; duration: number } | null>(null);
  const [result, setResult] = useState<TabResult | null>(null);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tuning = TUNINGS.find((t) => t.id === tuningId)!;
  const draftTab = useMemo(
    () => (detected ? renderAsciiTab(assignFrets(detected.notes, tuning, capo), tuning) : ""),
    [detected, tuning, capo],
  );

  function onAudio(blob: Blob, name: string) {
    if (audio) URL.revokeObjectURL(audio.url);
    setAudio({ blob, name, url: URL.createObjectURL(blob) });
    setDetected(null);
    setResult(null);
    setError(null);
  }

  async function detect() {
    if (!audio) return;
    setError(null);
    setResult(null);
    setProgress(0);
    try {
      const out = await transcribe(audio.blob, (p) => setProgress(p));
      if (out.notes.length === 0) throw new Error("No notes detected. Try a cleaner, louder recording of one guitar.");
      setDetected(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't analyse that audio file.");
    } finally {
      setProgress(null);
    }
  }

  async function askClaude() {
    if (!detected) return;
    setThinking(true);
    setError(null);
    try {
      const res = await fetch("/api/tabs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notesForPrompt(detected.notes),
          noteCount: detected.notes.length,
          duration: detected.duration,
          tuning: tuning.label,
          capo,
          draftTab: draftTab.slice(0, 20000),
          context: context || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Claude request failed");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Claude request failed");
    } finally {
      setThinking(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Audio to Tab">
        Record a riff or upload a clip of a single guitar (up to 60 seconds). Notes are detected in your browser, then
        Claude turns them into tab a real player would use.
      </PageHeader>

      <Card className="space-y-4">
        <AudioInput onAudio={onAudio} />
        {audio && (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-muted truncate max-w-xs">{audio.name}</span>
            <audio src={audio.url} controls className="h-9" />
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-sm">
            <span className="text-muted">Tuning</span>
            <select className={inputClass} value={tuningId} onChange={(e) => setTuningId(e.target.value)}>
              {TUNINGS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="text-muted">Capo</span>
            <select className={inputClass} value={capo} onChange={(e) => setCapo(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? "None" : `Fret ${i}`}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="text-muted">Anything Claude should know?</span>
            <input
              className={inputClass}
              placeholder="e.g. blues lick, lots of bends"
              value={context}
              onChange={(e) => setContext(e.target.value)}
            />
          </label>
        </div>
        <div className="flex gap-3 items-center">
          <Button onClick={detect} disabled={!audio || progress !== null}>
            {progress !== null ? `Detecting notes… ${Math.round(progress * 100)}%` : "1. Detect notes"}
          </Button>
          <Button onClick={askClaude} disabled={!detected || thinking}>
            {thinking ? "Claude is transcribing…" : "2. Write tab with Claude"}
          </Button>
        </div>
        <ErrorNote error={error} />
      </Card>

      {detected && (
        <Card>
          <div className="flex justify-between items-baseline mb-3">
            <h2 className="text-xl">Raw detection</h2>
            <span className="text-xs text-muted">
              {detected.notes.length} notes · {detected.duration.toFixed(1)}s
            </span>
          </div>
          <NoteRoll notes={detected.notes} duration={detected.duration} />
          <p className="text-xs text-muted mt-4 mb-2">Automatic fingering (no AI yet):</p>
          <TabBlock tab={draftTab} />
        </Card>
      )}

      {thinking && <ResultSkeleton label="Claude is reading the notes and working out fingerings. This usually takes 20 to 60 seconds." />}
      {result && <TabResultView r={result} />}
    </div>
  );
}

function NoteRoll({ notes, duration }: { notes: DetectedNote[]; duration: number }) {
  const lo = Math.min(...notes.map((n) => n.midi));
  const hi = Math.max(...notes.map((n) => n.midi));
  const range = Math.max(hi - lo, 12);
  return (
    <div className="relative h-40 bg-tabbg rounded-lg border border-line overflow-hidden">
      {notes.map((n, i) => (
        <div
          key={i}
          title={`${midiToName(n.midi)} @ ${n.start.toFixed(2)}s`}
          className="absolute bg-accent rounded-sm"
          style={{
            left: `${(n.start / duration) * 100}%`,
            width: `${Math.max((n.duration / duration) * 100, 0.3)}%`,
            bottom: `${((n.midi - lo) / range) * 92 + 2}%`,
            height: "4px",
            opacity: 0.35 + n.amplitude * 0.65,
          }}
        />
      ))}
      <span className="absolute left-2 top-1 text-[10px] text-muted">{midiToName(hi)}</span>
      <span className="absolute left-2 bottom-1 text-[10px] text-muted">{midiToName(lo)}</span>
    </div>
  );
}

function TabResultView({ r }: { r: TabResult }) {
  return (
    <Card className="space-y-5">
      <div>
        <h2 className="text-2xl">Claude&apos;s transcription</h2>
        <p className="text-muted text-sm mt-1">{r.summary}</p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          `Key: ${r.key}`,
          r.tempo_bpm ? `~${Math.round(r.tempo_bpm)} BPM` : null,
          r.time_signature,
          r.difficulty,
          `Solo in: ${r.scale_for_soloing}`,
        ]
          .filter(Boolean)
          .map((t) => (
            <span key={t} className="px-2 py-1 rounded-full border border-line">
              {t}
            </span>
          ))}
      </div>
      {r.chords.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">Chords: </span>
          <span className="font-mono">{r.chords.join("  ")}</span>
        </p>
      )}
      {r.sections.map((s, i) => (
        <div key={i}>
          <h3 className="text-lg mb-2">{s.name}</h3>
          <TabBlock tab={s.tab} />
          <p className="text-sm text-muted mt-2">{s.explanation}</p>
        </div>
      ))}
      <div className="grid sm:grid-cols-2 gap-4 text-sm">
        <div>
          <h3 className="text-lg mb-1">Techniques</h3>
          <ul className="list-disc list-inside text-muted space-y-1">
            {r.techniques.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-lg mb-1">Practice tips</h3>
          <ul className="list-disc list-inside text-muted space-y-1">
            {r.practice_tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
