import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Air Chess",
  description: "Play chess with hand gestures vs Grok AI",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-black text-white">{children}</body>
    </html>
  );
}
