import { connection } from "next/server";
import { getReplicate, normalizeStems } from "@/lib/stems";

export async function GET(_req: Request, ctx: RouteContext<"/api/stems/[id]">) {
  await connection();
  if (!process.env.REPLICATE_API_TOKEN) return Response.json({ error: "Stem separation is off." }, { status: 503 });
  const { id } = await ctx.params;
  if (!/^[a-z0-9]+$/i.test(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  try {
    const p = await getReplicate().predictions.get(id);
    return Response.json({
      status: p.status,
      stems: p.status === "succeeded" ? normalizeStems(p.output) : [],
      error: p.status === "failed" ? String(p.error ?? "Separation failed") : undefined,
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Couldn't check separation status." }, { status: 502 });
  }
}
