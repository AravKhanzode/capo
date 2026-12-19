export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToName(midi: number) {
  const m = Math.round(midi);
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

export function freqToMidi(freq: number) {
  return 69 + 12 * Math.log2(freq / 440);
}

export function midiToFreq(midi: number) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export type Tuning = { id: string; label: string; strings: number[] }; // low to high, MIDI

export const TUNINGS: Tuning[] = [
  { id: "standard", label: "Standard (E A D G B E)", strings: [40, 45, 50, 55, 59, 64] },
  { id: "dropd", label: "Drop D (D A D G B E)", strings: [38, 45, 50, 55, 59, 64] },
  { id: "halfdown", label: "Half step down (Eb Ab Db Gb Bb Eb)", strings: [39, 44, 49, 54, 58, 63] },
  { id: "fulldown", label: "Full step down (D G C F A D)", strings: [38, 43, 48, 53, 57, 62] },
  { id: "dropc", label: "Drop C (C G C F A D)", strings: [36, 43, 48, 53, 57, 62] },
  { id: "opend", label: "Open D (D A D F# A D)", strings: [38, 45, 50, 54, 57, 62] },
  { id: "dadgad", label: "DADGAD", strings: [38, 45, 50, 55, 57, 62] },
  { id: "openg", label: "Open G (D G D G B D)", strings: [38, 43, 50, 55, 59, 62] },
];

export function tuningLabels(t: Tuning) {
  return t.strings.map((m) => NOTE_NAMES[m % 12]);
}

export type DetectedNote = {
  start: number; // seconds
  duration: number; // seconds
  midi: number;
  amplitude: number;
};

export type FrettedNote = DetectedNote & { string: number; fret: number }; // string 0 = low E

const MAX_FRET = 22;

/**
 * Greedy fingering: for each note choose the string/fret that keeps the hand
 * closest to where it was, preferring lower positions. Not perfect, but a
 * fast, deterministic first pass that works without AI.
 */
export function assignFrets(notes: DetectedNote[], tuning: Tuning, capo = 0): FrettedNote[] {
  let handPos = 3;
  const out: FrettedNote[] = [];
  const sorted = dropHarmonics(notes).sort((a, b) => a.start - b.start || a.midi - b.midi);
  let lastStart = -1;
  let usedStrings = new Set<number>();
  for (const n of sorted) {
    if (Math.abs(n.start - lastStart) > 0.03) usedStrings = new Set();
    lastStart = n.start;
    let best: { string: number; fret: number; cost: number } | null = null;
    tuning.strings.forEach((open, s) => {
      const fret = Math.round(n.midi) - (open + capo);
      if (fret < 0 || fret > MAX_FRET - capo || usedStrings.has(s)) return;
      const cost = (fret === 0 ? 0 : Math.abs(fret - handPos)) + fret * 0.15;
      if (!best || cost < best.cost) best = { string: s, fret, cost };
    });
    if (!best) continue;
    const b = best as { string: number; fret: number; cost: number };
    usedStrings.add(b.string);
    if (b.fret > 0 && Math.abs(b.fret - handPos) <= 7) handPos = handPos * 0.6 + b.fret * 0.4;
    else if (b.fret > 0) handPos = b.fret;
    out.push({ ...n, string: b.string, fret: b.fret });
  }
  return out;
}

const HARMONIC_INTERVALS = new Set([12, 19, 24, 28, 31, 36]);

/**
 * Transcription models often report overtones of a plucked string as extra,
 * quieter notes. Drop a note when a louder note starting at the same moment
 * sits a harmonic interval below it.
 */
export function dropHarmonics(notes: DetectedNote[], window = 0.06): DetectedNote[] {
  return notes.filter(
    (n) =>
      !notes.some(
        (o) =>
          o !== n &&
          Math.abs(o.start - n.start) < window &&
          HARMONIC_INTERVALS.has(Math.round(n.midi) - Math.round(o.midi)) &&
          o.amplitude >= n.amplitude * 1.1,
      ),
  );
}

/** Render fretted notes as ASCII tab lines, split into rows of `width` columns. */
export function renderAsciiTab(notes: FrettedNote[], tuning: Tuning, width = 64): string {
  if (notes.length === 0) return "";
  const step = 0.125; // seconds per column
  const cols: Map<number, Map<number, number>> = new Map();
  for (const n of notes) {
    let c = Math.round(n.start / step);
    // avoid collisions on the same string
    while (cols.get(c)?.has(n.string)) c++;
    if (!cols.has(c)) cols.set(c, new Map());
    cols.get(c)!.set(n.string, n.fret);
  }
  // compress silent gaps longer than 4 columns
  const keys = [...cols.keys()].sort((a, b) => a - b);
  const columns: (Map<number, number> | null)[] = [];
  let prev = keys[0];
  for (const k of keys) {
    const gap = Math.min(k - prev, 4);
    for (let i = 1; i < gap; i++) columns.push(null);
    columns.push(cols.get(k)!);
    prev = k;
  }
  const labels = tuningLabels(tuning);
  const rows: string[] = [];
  for (let i = 0; i < columns.length; i += width) {
    const chunk = columns.slice(i, i + width);
    const lines: string[] = [];
    for (let s = 5; s >= 0; s--) {
      let line = (s === 5 ? labels[s].toLowerCase() : labels[s]).padEnd(2) + "|";
      for (const col of chunk) {
        const f = col?.get(s);
        const cell = f === undefined ? "-" : String(f);
        line += cell + (cell.length === 1 ? "-" : "");
      }
      lines.push(line + "|");
    }
    rows.push(lines.join("\n"));
  }
  return rows.join("\n\n");
}

/** Compact text summary of notes for Claude: "t=0.00 E4 0.25s" per line. */
export function notesForPrompt(notes: DetectedNote[], max = 400) {
  const trimmed = [...notes].sort((a, b) => a.start - b.start).slice(0, max);
  return trimmed
    .map((n) => `${n.start.toFixed(2)}\t${midiToName(n.midi)}\t${n.duration.toFixed(2)}`)
    .join("\n");
}
