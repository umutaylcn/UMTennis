import type { Metadata } from "next";
import "./globals.css";
import "./mobile.css";
import "./studio.css";
import "./court.css";
import "./remastered.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://prediction.umtennis.workers.dev"),
  title: "UMTennis Remastered — ATP Match Predictions",
  description: "Upcoming ATP matches, UMTennis Elo rankings and leakage-free pre-match win probabilities.",
  openGraph: {
    title: "UMTennis Remastered — ATP Match Predictions",
    description: "ATP match predictions powered by Elo, surface form and machine learning.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "UMTennis Remastered — ATP Match Predictions",
    description: "ATP match predictions powered by Elo, surface form and machine learning.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.svg?v=2",
    shortcut: "/favicon.svg?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
