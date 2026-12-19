"use client";

import type { DetectedNote } from "./music";

const MODEL_URL = "/models/basic-pitch/model.json";
const SAMPLE_RATE = 22050; // Basic Pitch expects 22.05 kHz mono

/** Decode any browser-supported audio file and resample to 22.05 kHz mono. */
export async function decodeTo22k(blob: Blob, maxSeconds = 60): Promise<AudioBuffer> {
  const arrayBuf = await blob.arrayBuffer();
  const tmpCtx = new AudioContext();
  const decoded = await tmpCtx.decodeAudioData(arrayBuf);
  await tmpCtx.close();
  const seconds = Math.min(decoded.duration, maxSeconds);
  const offline = new OfflineAudioContext(1, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0, 0, seconds);
  return offline.startRendering();
}

/**
 * Run Spotify's Basic Pitch model in the browser (TensorFlow.js) and return
 * detected note events. Nothing is uploaded for this step.
 */
export async function transcribe(
  blob: Blob,
  onProgress: (pct: number) => void,
  opts: { onsetThreshold?: number; frameThreshold?: number; minNoteMs?: number } = {},
): Promise<{ notes: DetectedNote[]; duration: number }> {
  const { BasicPitch, outputToNotesPoly, addPitchBendsToNoteEvents, noteFramesToTime } = await import(
    "@spotify/basic-pitch"
  );
  const audio = await decodeTo22k(blob);
  const basicPitch = new BasicPitch(MODEL_URL);
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const contours: number[][] = [];
  await basicPitch.evaluateModel(
    audio,
    (f, o, c) => {
      frames.push(...f);
      onsets.push(...o);
      contours.push(...c);
    },
    (p) => onProgress(p),
  );
  // minNoteLen is in frames (~11.6 ms each)
  const minFrames = Math.max(3, Math.round((opts.minNoteMs ?? 100) / 11.6));
  const events = noteFramesToTime(
    addPitchBendsToNoteEvents(
      contours,
      outputToNotesPoly(frames, onsets, opts.onsetThreshold ?? 0.5, opts.frameThreshold ?? 0.3, minFrames),
    ),
  );
  const notes: DetectedNote[] = events
    // guitar range: low D2 (38) to ~E6 (88)
    .filter((n) => n.pitchMidi >= 36 && n.pitchMidi <= 90)
    .map((n) => ({
      start: n.startTimeSeconds,
      duration: n.durationSeconds,
      midi: n.pitchMidi,
      amplitude: n.amplitude,
    }))
    .sort((a, b) => a.start - b.start);
  return { notes, duration: audio.duration };
}
