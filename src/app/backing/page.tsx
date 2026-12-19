"use client";

import { useEffect, useState } from "react";
import { AudioInput } from "@/components/AudioInput";
import { StemMixer } from "@/components/StemMixer";
import { Button, Card, ErrorNote, PageHeader, ResultSkeleton, TabBlock, inputClass } from "@/components/ui";

type Stem = { name: string; url: string };
type SoloPlan = {
  key: string;
  scales: { name: string; why: string; positions: string }[];
  target_notes: string[];
  licks: { name: string; tab: string; tip: string }[];
  structure: string;
  tone: string;
};

export default function BackingPage() {
  const [file, setFile] = useState<{ blob: Blob; name: string } | null>(null);
  const [url, setUrl] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [stems, setStems] = useState<Stem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function separate() {
    setError(null);
    setStems(null);
    const form = new FormData();
    if (file) form.append("file", file.blob, file.name);
    else form.append("url", url.trim());
    setStatus("starting");
    const res = await fetch("/api/stems", { method: "POST", body: form });
    const data = await res.json().catch(() => ({ error: "Upload failed" }));
    if (!res.ok) {
      setStatus(null);
      setError(data.error ?? "Couldn't start separation");
      return;
    }
    setJobId(data.id);
    setStatus(data.status);
  }

  useEffect(() => {
    if (!jobId) return;
    const id = setInterval(async () => {
      const res = await fetch(`/api/stems/${jobId}`);
      const data = await res.json().catch(() => null);
      if (!data) return;
      setStatus(data.status);
      if (data.status === "succeeded") {
        setStems(data.stems);
        setJobId(null);
      } else if (data.status === "failed" || data.status === "canceled" || data.error) {
        setError(data.error ?? "Separation failed");
        setJobId(null);
      }
    }, 4000);
    return () => clearInterval(id);
  }, [jobId]);

  const busy = status !== null && status !== "succeeded" && !error;

  return (
    <div className="space-y-6">
      <PageHeader title="Backing Tracks">
        Upload a song and Capo splits it into vocals, drums, bass, guitar, piano and the rest. The guitar starts muted so
        you can play the part yourself. Then ask Claude for a plan for your solo.
      </PageHeader>

      <Card className="space-y-4">
        <AudioInput allowRecord={false} onAudio={(blob, name) => setFile({ blob, name })} />
        {file && (
          <p className="text-sm">
            Selected: <span className="text-muted">{file.name}</span>{" "}
            <button className="underline text-xs" onClick={() => setFile(null)}>
              clear
            </button>
          </p>
        )}
        {!file && (
          <label className="text-sm block">
            <span className="text-muted">Or paste a public https link to an audio file</span>
            <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/song.mp3" />
          </label>
        )}
        <p className="text-xs text-muted">Uploads are limited to 4 MB, about four minutes of MP3. Only use songs you have the rights to.</p>
        <Button onClick={separate} disabled={busy || (!file && !url.trim())}>
          {busy ? `Separating (${status})…` : "Split into stems"}
        </Button>
        <ErrorNote error={error} />
      </Card>

      {busy && (
        <Card className="space-y-3" aria-busy="true">
          <p className="text-sm text-muted">Demucs is separating the stems. This usually takes one to three minutes.</p>
          {["vocals", "drums", "bass", "guitar", "piano", "other"].map((s) => (
            <div key={s} className="flex items-center gap-4">
              <span className="w-20 text-sm capitalize text-muted">{s}</span>
              <div className="skeleton h-4 flex-1" />
            </div>
          ))}
        </Card>
      )}

      {stems && (
        <Card>
          <h2 className="text-xl mb-4">Your mix</h2>
          <StemMixer stems={stems} />
        </Card>
      )}

      <SoloCoach defaultSong={file?.name.replace(/\.[^.]+$/, "") ?? ""} />
    </div>
  );
}

function SoloCoach({ defaultSong }: { defaultSong: string }) {
  const [song, setSong] = useState("");
  const [details, setDetails] = useState("");
  const [level, setLevel] = useState("intermediate");
  const [plan, setPlan] = useState<SoloPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    setLoading(true);
    setError(null);
    setPlan(null);
    try {
      const res = await fetch("/api/solo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song: song || defaultSong, details: details || undefined, level }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setPlan(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Card className="space-y-4">
        <h2 className="text-xl">Solo coach</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-sm sm:col-span-2">
            <span className="text-muted">Song</span>
            <input className={inputClass} value={song} placeholder={defaultSong || "Song and artist"} onChange={(e) => setSong(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="text-muted">Your level</span>
            <select className={inputClass} value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>
        <label className="text-sm block">
          <span className="text-muted">Key, chords or feel (optional)</span>
          <input className={inputClass} value={details} placeholder="e.g. Am - F - C - G, slow 6/8" onChange={(e) => setDetails(e.target.value)} />
        </label>
        <Button onClick={ask} disabled={loading || !(song || defaultSong)}>
          {loading ? "Claude is planning…" : "Plan my solo"}
        </Button>
        <ErrorNote error={error} />
      </Card>
      {loading && <ResultSkeleton label="Claude is picking scales and writing licks." />}
      {plan && (
        <Card className="space-y-5">
          <h2 className="text-2xl">Solo plan in {plan.key}</h2>
          <div>
            <h3 className="text-lg mb-2">Scales</h3>
            <ul className="space-y-2 text-sm">
              {plan.scales.map((s) => (
                <li key={s.name}>
                  <span className="font-medium">{s.name}</span> <span className="text-muted">({s.positions})</span>
                  <p className="text-muted">{s.why}</p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm">
            <span className="text-muted">Target notes: </span>
            {plan.target_notes.join(", ")}
          </p>
          {plan.licks.map((l) => (
            <div key={l.name}>
              <h3 className="text-lg mb-2">{l.name}</h3>
              <TabBlock tab={l.tab} />
              <p className="text-sm text-muted mt-2">{l.tip}</p>
            </div>
          ))}
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <h3 className="text-lg mb-1">Shape of the solo</h3>
              <p className="text-muted">{plan.structure}</p>
            </div>
            <div>
              <h3 className="text-lg mb-1">Tone</h3>
              <p className="text-muted">{plan.tone}</p>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
