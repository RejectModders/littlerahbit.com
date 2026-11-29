import { Caveat, Inter } from "next/font/google";
import { ThemeProvider } from "next-themes";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import "./globals.css";

import type { Metadata } from "next";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const siteName = process.env.NEXT_PUBLIC_SITE_NAME ?? "littlerahbit.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} — amanda's personal site`,
    template: `%s — ${siteName}`,
  },
  description:
    "littlerahbit — poems, photos, pets, and pretty things from amanda's life.",
  applicationName: siteName,
  authors: [{ name: "Amanda" }],
  creator: "Amanda",
  keywords: [
    "littlerahbit",
    "Amanda",
    "poems",
    "gallery",
    "personal site",
    "lavender",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName,
    title: `littlerahbit — amanda's personal site`,
    description:
      "poems, photos, pets, and pretty things from amanda's life.",
  },
  twitter: {
    card: "summary_large_image",
    title: `littlerahbit — amanda's personal site`,
    description:
      "poems, photos, pets, and pretty things from amanda's life.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, caveat.variable, "h-full")}
    >
      <body className="bg-background text-foreground min-h-full font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider delay={150}>{children}</TooltipProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              classNames: {
                toast:
                  "bg-popover text-popover-foreground border border-border shadow-lg",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
