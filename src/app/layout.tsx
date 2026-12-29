import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Satu Persen Blog Automation (Demo)",
  description:
    "Demo mini app automasi pembuatan artikel blog harian berbasis SEO, AEO, dan GEO untuk Satu Persen.",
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
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
