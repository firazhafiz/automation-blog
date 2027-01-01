import { Suspense } from "react";
import type { Metadata } from "next";
import { Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { DemoBanner } from "@/components/layout/DemoBanner";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TopProgressBar } from "@/components/layout/TopProgressBar";
import { PipelineRunnerProvider } from "@/components/dashboard/PipelineRunnerProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Satu Blog | Demo Automasi Blog Satu Persen",
    template: "%s | Satu Blog (Demo)",
  },
  description:
    "Mini app demo automasi pembuatan artikel blog harian berbasis SEO, AEO, dan GEO untuk Satu Persen. Tidak diterbitkan ke satupersen.net.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${newsreader.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#f7f8fa] font-sans text-[#111318] antialiased selection:bg-[#fef08a] selection:text-[#111318]">
        <PipelineRunnerProvider>
          <Suspense fallback={null}>
            <TopProgressBar />
          </Suspense>
          <DemoBanner />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </PipelineRunnerProvider>
      </body>
    </html>
  );
}
