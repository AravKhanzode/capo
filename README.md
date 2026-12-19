# Capo

**The guitarist's all-in-one AI toolkit.** Capo listens to audio and gives you something you can play: tab from a recording, a backing track with the guitar taken out, a plan for your solo, and a bandmate to ask about setlists, keys and tone.

Built for the Claude Builders Club.

## What it does

| Tool | What happens | Where Claude comes in |
| --- | --- | --- |
| **Audio to Tab** | Record or upload a clip of one guitar. Spotify's Basic Pitch model detects the notes in your browser, and a quick fingering pass draws a first draft tab. | Claude gets the raw notes plus the draft and acts as a transcriber: it filters out detection noise (overtones, ghost notes), finds the key, chords and tempo, picks fingerings a real player would use, and adds technique notes and practice tips. |
| **Backing Tracks** | Upload a song. Meta's Demucs (6-stem model on Replicate) splits it into vocals, drums, bass, guitar, piano and other. A Web Audio mixer plays them in sync with the guitar muted. | The Solo coach plans your solo over that song: scales and where on the neck, target notes, original licks in tab, how to shape the solo, and tone settings. |
| **Gig Assistant** | A streaming chat for working musicians. | Setlists with keys and flow, transposing and capo math (with the working shown), voicings, tone and practice plans. |
| **Tuner & Metronome** | Chromatic tuner from your mic and a look-ahead metronome with tap tempo. | None needed. Runs offline. |

## Why Claude is central

Automatic transcription models are good at hearing pitches and bad at being guitarists. They report overtones as extra notes, can't tell which string a note was played on, and know nothing about key or style. Capo uses Claude as the musician in the loop: the model hears, Claude interprets. Every Claude call returns structured output (validated with Zod), so the UI renders tabs, chords and tips reliably instead of parsing free text.

## Stack

- Next.js 16 (App Router) with TypeScript and Tailwind CSS 4
- Claude via the official Anthropic TypeScript SDK (`claude-opus-5-5`, structured outputs, streaming, server-side refusal fallback)
- [@spotify/basic-pitch](https://github.com/spotify/basic-pitch-ts) running on TensorFlow.js in the browser
- [Demucs](https://github.com/facebookresearch/demucs) `htdemucs_6s` on [Replicate](https://replicate.com/ryan5453/demucs)
- Web Audio API for the mixer, tuner and metronome

```
src/
  app/
    tabs/        Audio to Tab page
    backing/     Stem separation, mixer and solo coach
    assistant/   Gig assistant chat
    tuner/       Tuner and metronome
    api/
      tabs/      Claude: notes -> structured tab
      solo/      Claude: song -> solo plan
      chat/      Claude: streaming chat
      stems/     Replicate: start a Demucs job, poll it
  lib/
    claude.ts      shared client, model, error handling
    transcribe.ts  Basic Pitch in the browser
    music.ts       tunings, fingering pass, ASCII tab renderer
    stems.ts       Replicate client and output parsing
```

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your keys
npm run dev
```

Open http://localhost:3000. The tuner, metronome and note detection work without any keys. Claude features need `ANTHROPIC_API_KEY`, and Backing Tracks needs `REPLICATE_API_TOKEN`.

## Deploy

Import the repo on [Vercel](https://vercel.com/new), add the two environment variables, and deploy. No other setup.

## Known limits

- Audio to Tab works best on one clean guitar part, up to 60 seconds. Dense chords and distorted tones are harder to detect.
- Backing Tracks uploads are capped at 4 MB because of serverless request limits. Paste a public audio URL for longer files.
- Separation takes one to three minutes and costs a few cents per song on Replicate.

## Privacy

Note detection, the tuner and the metronome run on your device. Audio to Tab sends only the detected note list to Claude, never the audio. See `/privacy` in the app.
