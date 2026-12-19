import type { Metadata } from "next";
import { DM_Serif_Display, Source_Sans_3, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import "./globals.css";

const display = DM_Serif_Display({ variable: "--font-display", subsets: ["latin"], weight: "400" });
const body = Source_Sans_3({ variable: "--font-body", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Capo · the guitarist's AI toolkit",
  description: "Turn recordings into tabs, strip guitar out of songs to solo over, and get a Claude-powered gig assistant.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}>
      <head>
        {/* Apply the saved or system theme before first paint, so there is no flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("capo-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col wood">
        <Nav />
        <main className="flex-1 w-full max-w-5xl mx-auto px-5 py-8">{children}</main>
        <footer className="text-center text-xs text-muted py-6 border-t-[3px] border-fret/60">
          Capo, built with Claude, Spotify Basic Pitch and Meta Demucs. <Link href="/terms" className="underline">Terms</Link> · <Link href="/privacy" className="underline">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
