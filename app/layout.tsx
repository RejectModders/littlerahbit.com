import { Caveat, Quicksand } from "next/font/google";
import { headers } from "next/headers";

import { ThemeProvider } from "@/components/theme-provider";
import { cn, siteName, siteUrl } from "@/lib/utils";
import "./globals.css";

import type { Metadata, Viewport } from "next";

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} | amanda's personal site`,
    template: `%s | ${siteName}`,
  },
  description:
    "littlerahbit: photos, a diary, pets, and pretty things from amanda's life.",
  applicationName: siteName,
  authors: [{ name: "amanda" }],
  creator: "amanda",
  keywords: [
    "littlerahbit",
    "amanda",
    "diary",
    "gallery",
    "personal site",
    "lavender",
  ],
  // Each page's own title and description fill in the share card.
  openGraph: { type: "website", locale: "en_GB", siteName },
  twitter: { card: "summary_large_image" },
};

// Discord colours its link preview with this; phones tint the browser bar.
export const viewport: Viewport = { themeColor: "#b39ddb" };

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(quicksand.variable, caveat.variable, "h-full")}
    >
      <body className="bg-background text-foreground min-h-full font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
