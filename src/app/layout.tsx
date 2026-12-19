import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MCU Tracker",
  description:
    "Track the MCU watch-through, rank a Top 10, and fill out a bracket.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="border-b border-black/10 dark:border-white/15">
          <div className="mx-auto max-w-5xl px-4 py-3">
            <Link href="/" className="font-bold tracking-tight text-red-600">
              MCU Tracker
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          {/* Every page reads the DB at request time; this boundary is what
              Cache Components needs for that (see docs/messages/blocking-route.md). */}
          <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
            {children}
          </Suspense>
        </main>
      </body>
    </html>
  );
}
