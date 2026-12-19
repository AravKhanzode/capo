import Replicate from "replicate";

// Demucs (Meta's music source separation) hosted on Replicate.
// htdemucs_6s separates vocals, drums, bass, guitar, piano and other.
export const DEMUCS_OWNER = "ryan5453";
export const DEMUCS_NAME = "demucs";
const PINNED_VERSION = "b26a4313b4d75983d60657f80dfa93b9beb354f6e4fa29ecd27ffe14d60117f6";

let replicate: Replicate | null = null;
export function getReplicate() {
  if (!replicate) replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });
  return replicate;
}

let cachedVersion: string | null = null;
export async function demucsVersion() {
  if (cachedVersion) return cachedVersion;
  try {
    const model = await getReplicate().models.get(DEMUCS_OWNER, DEMUCS_NAME);
    cachedVersion = model.latest_version?.id ?? PINNED_VERSION;
  } catch {
    cachedVersion = PINNED_VERSION;
  }
  return cachedVersion;
}

export type Stem = { name: string; url: string };

/** Demucs versions have returned both `{stems:[{name,audio}]}` and `{vocals: url, ...}`. Accept either. */
export function normalizeStems(output: unknown): Stem[] {
  if (!output || typeof output !== "object") return [];
  const o = output as Record<string, unknown>;
  if (Array.isArray(o.stems)) {
    return o.stems
      .map((s) => s as { name?: unknown; audio?: unknown })
      .filter((s) => typeof s.name === "string" && typeof s.audio === "string")
      .map((s) => ({ name: s.name as string, url: s.audio as string }));
  }
  return Object.entries(o)
    .filter(([, v]) => typeof v === "string" && /^https?:\/\//.test(v as string))
    .map(([name, v]) => ({ name, url: v as string }));
}
