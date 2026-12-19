import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { fallback, MODEL, claudeErrorResponse, getClaude, hasClaudeKey, missingKeyResponse } from "@/lib/claude";

const TabResult = z.object({
  key: z.string().describe("Most likely key, e.g. 'A minor'"),
  tempo_bpm: z.number().describe("Estimated tempo in BPM, 0 if unclear"),
  time_signature: z.string(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  chords: z.array(z.string()).describe("Chord progression implied by the notes, in order"),
  scale_for_soloing: z.string().describe("Best scale/mode to improvise over this"),
  sections: z.array(
    z.object({
      name: z.string(),
      tab: z.string().describe("Six-line ASCII guitar tab, high e on top, using the given tuning and capo"),
      explanation: z.string(),
    }),
  ),
  techniques: z.array(z.string()).describe("Techniques heard or implied: bends, slides, hammer-ons, palm mutes..."),
  practice_tips: z.array(z.string()),
  summary: z.string().describe("Two or three friendly sentences about what this passage is"),
});

const Body = z.object({
  notes: z.string().max(40_000),
  noteCount: z.number(),
  duration: z.number(),
  tuning: z.string(),
  capo: z.number().int().min(0).max(12),
  draftTab: z.string().max(20_000).optional(),
  context: z.string().max(500).optional(),
});

const SYSTEM = `You are Capo, an expert guitarist, transcriber and teacher.
You receive raw note events detected by an automatic transcription model (Spotify Basic Pitch) from a guitar recording.
The detection is noisy: expect spurious short notes, octave errors, and doubled notes from string resonance. Use musical judgement to clean them up.
Produce a playable, idiomatic guitar arrangement: choose fingerings a real player would use (sensible positions, open strings where natural, chord shapes when notes stack).
Tab rules: exactly six lines per block, high e first, low E last, each line starting with the string name and '|'. Use '-' for spacing, h/p for hammer-ons and pull-offs, b for bends, / and \\ for slides, x for muted notes. Keep each block at most 64 characters wide; split long passages into several sections.
Be honest when the input is ambiguous, and say so in the explanation instead of inventing detail.`;

export async function POST(req: Request) {
  if (!hasClaudeKey()) return missingKeyResponse();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const b = parsed.data;

  const prompt = `Tuning: ${b.tuning}. Capo: ${b.capo === 0 ? "none" : `fret ${b.capo}`}.
Clip length: ${b.duration.toFixed(1)}s, ${b.noteCount} notes detected${b.noteCount > 400 ? " (first 400 shown)" : ""}.
${b.context ? `Player's note: ${b.context}\n` : ""}
Detected notes (start seconds, pitch, duration seconds):
${b.notes}
${b.draftTab ? `\nAn automatic greedy fingering produced this draft tab (columns ≈ 1/8 s). Improve on it:\n${b.draftTab}` : ""}`;

  try {
    const msg = await getClaude().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      ...fallback(),
      output_config: { effort: "medium", format: betaZodOutputFormat(TabResult) },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });
    if (msg.stop_reason === "refusal" || !msg.parsed_output) {
      return Response.json({ error: "Claude couldn't produce a tab for this clip. Try a shorter or cleaner recording." }, { status: 422 });
    }
    return Response.json(msg.parsed_output);
  } catch (err) {
    return claudeErrorResponse(err);
  }
}
