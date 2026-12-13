import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const font = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-party" });

export const metadata: Metadata = { title: "Bloume Party", description: "La soirée entre potes, télé et téléphones." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17130f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={font.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
