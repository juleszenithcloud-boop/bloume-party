import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = { title: "Bloume Party", description: "La soirée entre potes, télé et téléphones." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0620" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
