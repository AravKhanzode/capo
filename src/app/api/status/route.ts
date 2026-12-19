import { connection } from "next/server";
import { hasClaudeKey } from "@/lib/claude";

export async function GET() {
  await connection(); // read env at request time, not build time
  return Response.json({ claude: hasClaudeKey(), stems: Boolean(process.env.REPLICATE_API_TOKEN) });
}
