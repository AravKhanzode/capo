import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { fallback, MODEL, claudeErrorResponse, getClaude, hasClaudeKey, missingKeyResponse } from "@/lib/claude";

const SoloPlan = z.object({
  key: z.string(),
  scales: z.array(z.object({ name: z.string(), why: z.string(), positions: z.string().describe("Where on the neck, e.g. 'box 1 at fret 5'") })),
  target_notes: z.array(z.string()).describe("Chord tones to land on over each chord"),
  licks: z.array(z.object({ name: z.string(), tab: z.string().describe("Six-line ASCII tab, high e on top"), tip: z.string() })),
  structure: z.string().describe("How to build the solo across the song: dynamics, phrasing, where to climax"),
  tone: z.string().describe("Suggested amp/pedal settings for this style"),
});

const Body = z.object({
  song: z.string().max(300),
  details: z.string().max(1000).optional(),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
});

export async function POST(req: Request) {
  if (!hasClaudeKey()) return missingKeyResponse();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { song, details, level } = parsed.data;
  try {
    const msg = await getClaude().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      ...fallback(),
      output_config: { effort: "medium", format: betaZodOutputFormat(SoloPlan) },
      system:
        "You are Capo, a guitar teacher helping a player improvise a solo over a backing track. Give practical, playable advice. Write original licks in the style; never reproduce copyrighted transcriptions note for note. If you don't know the song, say so in `structure` and work from the details given.",
      messages: [
        {
          role: "user",
          content: `Song: ${song}\nPlayer level: ${level}\n${details ? `Extra details (key, chords, feel): ${details}` : ""}\nPlan my solo.`,
        },
      ],
    });
    if (msg.stop_reason === "refusal" || !msg.parsed_output) {
      return Response.json({ error: "Claude couldn't build a solo plan for that." }, { status: 422 });
    }
    return Response.json(msg.parsed_output);
  } catch (err) {
    return claudeErrorResponse(err);
  }
}
