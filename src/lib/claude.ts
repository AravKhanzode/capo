import Anthropic from "@anthropic-ai/sdk";

/**
 * Shared Claude client for all server routes.
 * The SDK reads ANTHROPIC_API_KEY from the environment.
 */
export const MODEL = "claude-opus-5-5";

// Server-side refusal fallback: if a request is declined, the API re-runs it on
// a suitable fallback model inside the same call.
export function fallback() {
  return {
    betas: ["server-side-fallback-2026-07-01" as const],
    fallbacks: "default" as const,
  };
}

let client: Anthropic | null = null;

export function hasClaudeKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function getClaude() {
  if (!client) client = new Anthropic();
  return client;
}

export function claudeErrorResponse(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError) {
    return Response.json({ error: "Claude API key is missing or invalid. Set ANTHROPIC_API_KEY." }, { status: 401 });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return Response.json({ error: "Claude is rate limited right now. Try again in a moment." }, { status: 429 });
  }
  if (err instanceof Anthropic.APIError) {
    return Response.json({ error: `Claude API error: ${err.message}` }, { status: err.status ?? 500 });
  }
  console.error(err);
  return Response.json({ error: "Something went wrong talking to Claude." }, { status: 500 });
}

export function missingKeyResponse() {
  return Response.json(
    { error: "This deployment has no ANTHROPIC_API_KEY configured, so Claude features are off." },
    { status: 503 },
  );
}
