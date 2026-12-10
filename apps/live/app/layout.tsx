import { Geist, Geist_Mono, Oswald } from "next/font/google";
import "@workspace/ui/globals.css";
import "@cubing/icons";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "sonner";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

const description =
  "Resultados en tiempo casi real de competencias WCA en México, con contexto estatal.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_LIVE_URL || "https://live.cubingmexico.net",
  ),
  title: "En vivo | Cubing México",
  applicationName: "Cubing México En vivo",
  description,
  appleWebApp: {
    capable: true,
    title: "Cubing México En vivo",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "En vivo | Cubing México",
    description,
    siteName: "Cubing México",
    locale: "es_MX",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "En vivo | Cubing México",
    description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#9a002b" },
    { media: "(prefers-color-scheme: dark)", color: "#14080a" },
  ],
};

const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const fontDisplay = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${fontSans.variable} ${fontMono.variable} ${fontDisplay.variable} font-sans antialiased`}
      >
        <Providers>
          <div className="flex min-h-screen flex-col bg-background text-foreground">
            <Header />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {children}
            </div>
            <Footer />
          </div>
        </Providers>
        <Analytics />
        <Toaster />
      </body>
    </html>
  );
}
