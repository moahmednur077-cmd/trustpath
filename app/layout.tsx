import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/components/tp/providers";

// Inter (variable). Bundled locally through next/font so it also loads on a venue network with no internet.
const inter = localFont({
  src: "./fonts/Inter-latin.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "TrustPath: Verify before you trust. Both sides.",
  description: "Students and consultants prove who they are, and share only what they choose to.",
};

export const viewport: Viewport = { themeColor: "#0B1F4B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
