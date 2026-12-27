import type { Metadata, Viewport } from "next";
import { Baloo_Thambi_2, Fredoka, Space_Mono, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageContext";
import { AuthProvider } from "@/components/AuthProvider";
import { ToastProvider } from "@/components/ToastContext";
import { Preloader } from "@/components/Preloader";
import { AppTour } from "@/components/AppTour";
import { PwaRegister } from "@/components/PwaRegister";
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
  title: "SHUTTERLOG — Story Camp",
  description:
    "Snap photos of your books to ask questions, chat with a friend, play fun quizzes, and listen to Story Radio.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SHUTTERLOG",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#121212",
  width: "device-width",
  initialScale: 1,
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
        <AuthProvider>
          <LanguageProvider>
            <ToastProvider>
              <Preloader />
              <Navbar />
              <ApiKeyBanner />
              <VoiceLangModal />
              <AppTour />
              <PwaRegister />
              <main className="mx-auto max-w-[1100px] px-3 pb-24 pt-4 sm:px-4 sm:pt-6">{children}</main>
            </ToastProvider>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
