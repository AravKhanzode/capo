import { demucsVersion, getReplicate } from "@/lib/stems";

const MAX_BYTES = 4 * 1024 * 1024; // serverless request bodies are capped around 4.5 MB

export async function POST(req: Request) {
  if (!process.env.REPLICATE_API_TOKEN) {
    return Response.json({ error: "This deployment has no REPLICATE_API_TOKEN configured, so stem separation is off." }, { status: 503 });
  }
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "Expected form data" }, { status: 400 });

  const file = form.get("file");
  const url = form.get("url");
  let audio: Blob | string;
  if (file instanceof Blob && file.size > 0) {
    if (file.size > MAX_BYTES) {
      return Response.json({ error: "File is over 4 MB. Use a shorter clip, an MP3, or paste a public audio URL." }, { status: 413 });
    }
    audio = file;
  } else if (typeof url === "string" && /^https:\/\/\S+$/.test(url)) {
    audio = url;
  } else {
    return Response.json({ error: "Upload an audio file or paste an https audio URL." }, { status: 400 });
  }

  try {
    const prediction = await getReplicate().predictions.create({
      version: await demucsVersion(),
      input: { audio, model: "htdemucs_6s", output_format: "mp3" },
    });
    return Response.json({ id: prediction.id, status: prediction.status });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Couldn't start stem separation." }, { status: 502 });
  }
}
