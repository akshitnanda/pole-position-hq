import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
  : process.env.VERCEL_URL
    ? new URL(`https://${process.env.VERCEL_URL}`)
    : new URL("https://polehq.vercel.app");

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "Pole Position HQ",
    template: "%s | Pole Position HQ",
  },
  description:
    "Read F1 session timing, explore driver comparisons and save source-linked race briefings, with explicit snapshot dates and feed limitations.",
  applicationName: "Pole Position HQ",
  keywords: [
    "Formula 1",
    "F1 dashboard",
    "OpenF1",
    "F1 news",
    "race intelligence",
    "telemetry",
    "Next.js",
    "portfolio",
  ],
  openGraph: {
    title: "Pole Position HQ",
    description:
      "Read the race. Follow your driver. F1 session timing, driver comparisons and source-linked briefings in one workspace.",
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pole Position HQ",
    description:
      "F1 session timing, driver comparisons and source-linked briefings, with clear session dates and feed status.",
    images: ["/twitter-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
