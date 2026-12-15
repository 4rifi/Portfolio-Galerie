import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./management.css";

export const metadata: Metadata = {
  title: "Portfolio-Galerie",
  description: "Portfolio-Websites entdecken, ausprobieren und veröffentlichen.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="de-CH">
      <body>{children}</body>
    </html>
  );
}
