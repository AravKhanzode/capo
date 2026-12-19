"use client";

import { useEffect, useRef, useState } from "react";
import { Button, PageHeader, inputClass } from "@/components/ui";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = [
  "Build a 45 minute bar setlist from: Wonderwall, Sweet Child O' Mine, Valerie, Mr. Brightside, Hotel California, Zombie, Hey Ya, Superstition",
  "Our singer wants Wonderwall a whole step lower. Where do I put the capo and what shapes do I play?",
  "Amp settings for a crunchy 70s rock tone on a Fender Blues Junior",
  "What scales work over a ii V I in Bb for a jazz gig?",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;
    const history: Msg[] = [...messages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-20) }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Claude is unavailable right now.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: acc }]);
      }
    } catch (e) {
      setMessages([...history, { role: "assistant", content: `_${e instanceof Error ? e.message : "Something went wrong."}_` }]);
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex flex-col min-h-[70vh]">
      <PageHeader title="Gig Assistant">
        Setlists, transposing, capo math, voicings and tone. Ask like you would ask the bandmate who knows everything.
      </PageHeader>

      <div className="flex-1 space-y-5 mb-6">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted">Try one of these:</p>
            {STARTERS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="block text-left text-sm w-full border border-line bg-card rounded-md px-4 py-3 hover:border-accent"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
            <div
              className={
                m.role === "user"
                  ? "bg-foreground text-background rounded-md px-4 py-2 max-w-[80%] text-sm"
                  : "border-l-0 max-w-full text-[15px]"
              }
            >
              {m.role === "assistant" && m.content === "" ? (
                <div className="space-y-2 w-72" aria-busy="true">
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-2/3" />
                </div>
              ) : (
                <RichText text={m.content} />
              )}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 sticky bottom-4"
      >
        <input
          className={`${inputClass} py-3`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a song, a key change, a tone…"
        />
        <Button type="submit" disabled={streaming || !input.trim()}>
          Send
        </Button>
        {messages.length > 0 && (
          <Button type="button" variant="ghost" onClick={() => setMessages([])} disabled={streaming}>
            Clear
          </Button>
        )}
      </form>
    </div>
  );
}

/** Minimal renderer: fenced code blocks as tab/mono, **bold**, line breaks. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/```[a-z]*\n?/);
  return (
    <div className="space-y-3">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="tab-block text-sm bg-tabbg border border-line rounded-md p-3">
            {part.replace(/\n$/, "")}
          </pre>
        ) : (
          <div key={i} className="whitespace-pre-wrap leading-relaxed">
            {part.split(/(\*\*[^*]+\*\*)/).map((seg, j) =>
              seg.startsWith("**") && seg.endsWith("**") ? <strong key={j}>{seg.slice(2, -2)}</strong> : seg,
            )}
          </div>
        ),
      )}
    </div>
  );
}
