import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { themeBootScript } from "@/lib/theme";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Tapy – Der smarte Notepad-Rechner",
  description:
    "Text und Zahlen fließend berechnen. Smart, zeilensynchron und intuitiv.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        inter.variable
      )}
    >
      {/* Kein `bg-shell-canvas` am Body: sonst malt der Browser vor dem
          Theme-Skript eine helle Flaeche. Die Flaeche kommt jetzt vom
          <html>-Hintergrund, den das Skript unten setzt. */}
      <body className="min-h-full flex flex-col text-foreground antialiased selection:bg-primary/20 selection:text-foreground">
        {/* Setzt Theme, `color-scheme` und Flaechenfarbe vor dem ersten Paint —
            ohne das malt der dunkle Modus bei jedem Reload kurz hell. */}
        <script
          id="tapy-theme-boot"
          dangerouslySetInnerHTML={{ __html: themeBootScript() }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider delay={150}>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
