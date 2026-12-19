import { PageHeader } from "@/components/ui";

export const metadata = { title: "Privacy · Capo" };

export default function Privacy() {
  return (
    <article className="max-w-2xl space-y-4 text-[15px] leading-relaxed">
      <PageHeader title="Privacy" />
      <p className="text-muted text-sm">Last updated December 2026</p>
      <p>Capo has no accounts, no ads and no tracking cookies.</p>
      <h2 className="text-xl pt-2">What stays in your browser</h2>
      <p>The tuner, metronome and note detection for Audio to Tab run entirely on your device. Your microphone audio is never uploaded for these.</p>
      <h2 className="text-xl pt-2">What is sent to third parties</h2>
      <ul className="list-disc list-inside space-y-1">
        <li>Audio to Tab sends the list of detected notes (not the audio) to Anthropic&apos;s Claude API.</li>
        <li>Gig Assistant and Solo coach send your messages to the Claude API.</li>
        <li>Backing Tracks uploads your audio file to Replicate, which runs the Demucs model and hosts the resulting stems temporarily.</li>
      </ul>
      <p>Those providers process data under their own privacy policies. Capo itself does not store your audio, notes or chats.</p>
    </article>
  );
}
