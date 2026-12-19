import { z } from "zod";
import { fallback, MODEL, claudeErrorResponse, getClaude, hasClaudeKey, missingKeyResponse } from "@/lib/claude";

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .min(1)
    .max(40),
});

const SYSTEM = `You are Capo, a gigging guitarist's assistant: part guitar teacher, part band leader, part tech.
You help with setlists (keys, tempos, flow, energy), transposing and capo math, chord voicings, scale choices for solos, tone and pedal settings, practice plans, and gig logistics.
Be concise and practical, like a friend at soundcheck. Use ASCII tab (six lines, high e on top) or chord charts when they help.
When transposing or doing capo math, show your working briefly so the player can trust it.`;

export async function POST(req: Request) {
  if (!hasClaudeKey()) return missingKeyResponse();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  try {
    const stream = getClaude().beta.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      ...fallback(),
      output_config: { effort: "low" },
      system: SYSTEM,
      messages: parsed.data.messages,
    });

    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              controller.enqueue(encoder.encode(event.delta.text));
            }
          }
          const final = await stream.finalMessage();
          if (final.stop_reason === "refusal") {
            controller.enqueue(encoder.encode("\n\n_(Claude declined to answer that one.)_"));
          }
        } catch (err) {
          console.error(err);
          controller.enqueue(encoder.encode("\n\n_(Connection to Claude was interrupted.)_"));
        } finally {
          controller.close();
        }
      },
      cancel() {
        stream.abort();
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (err) {
    return claudeErrorResponse(err);
  }
}
