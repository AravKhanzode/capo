"use client";

import { useRef, useState } from "react";
import { Button } from "./ui";

/** Pick a file or record from the mic. Calls onAudio with the resulting Blob. */
export function AudioInput({ onAudio, accept = "audio/*", allowRecord = true }: {
  onAudio: (blob: Blob, name: string) => void;
  accept?: string;
  allowRecord?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        onAudio(new Blob(chunks, { type: rec.mimeType }), "Recording");
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setSeconds(0);
      const started = Date.now();
      const timer = setInterval(() => {
        if (rec.state !== "recording") return clearInterval(timer);
        setSeconds(Math.floor((Date.now() - started) / 1000));
      }, 250);
    } catch {
      setError("Couldn't access the microphone. Check your browser permissions.");
    }
  }

  function stopRecording() {
    recRef.current?.stop();
    setRecording(false);
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) onAudio(f, f.name);
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center ${
          dragging ? "border-accent bg-tabbg" : "border-line"
        }`}
      >
        <p className="text-muted text-sm mb-4">Drop an audio file here, or</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={recording}>
            Choose file
          </Button>
          {allowRecord &&
            (recording ? (
              <Button onClick={stopRecording}>■ Stop ({seconds}s)</Button>
            ) : (
              <Button onClick={startRecording}>● Record</Button>
            ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onAudio(f, f.name);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="text-sm text-red-400 mt-2">{error}</p>}
    </div>
  );
}
