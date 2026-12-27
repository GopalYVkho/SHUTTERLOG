import type { Metadata } from "next";
import { Baloo_Thambi_2, Fredoka, Space_Mono, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageContext";
import { ToastProvider } from "@/components/ToastContext";
import { Navbar } from "@/components/Navbar";
import { ApiKeyBanner } from "@/components/ApiKeyBanner";
import { VoiceLangModal } from "@/components/VoiceLangModal";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-toem-display",
});

const balooThambi = Baloo_Thambi_2({
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-toem-tamil",
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-toem-body",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-toem-mono",
});

export const metadata: Metadata = {
  title: "SHUTTERLOG — A Reading Adventure",
  description:
    "TOEM-inspired monochrome Tamil-first reading companion powered by Sarvam AI (Document AI, Sarvam 105B, Saaras, Bulbul, Sarvam Prism).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${balooThambi.variable} ${notoTamil.variable} ${spaceMono.variable}`}
    >
      <body className="min-h-screen antialiased">
        <LanguageProvider>
          <ToastProvider>
            <Navbar />
            <ApiKeyBanner />
            <VoiceLangModal />
            <main className="mx-auto max-w-[1100px] px-4 pb-20 pt-6">{children}</main>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
