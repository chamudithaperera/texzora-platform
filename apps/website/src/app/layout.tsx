import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteConfig } from "@/lib/config";
import "./globals.css";
import "./hero.css";
import "./hero-modules.css";
import "./solutions-gallery.css";
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});
const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "TexZora Cloud — Software for What’s Next",
    template: "%s | TexZora Cloud",
  },
  description: siteConfig.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: "TexZora Cloud — Software for What’s Next",
    description: siteConfig.description,
    url: "/",
    siteName: "TexZora Cloud",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TexZora Cloud — Software for What’s Next",
    description: siteConfig.description,
  },
};
export const viewport: Viewport = { themeColor: "#2563eb" };
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geist.variable} ${mono.variable}`}>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
