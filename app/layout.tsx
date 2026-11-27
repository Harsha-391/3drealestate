import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { config } from "@/lib/project";
import "./globals.css";

// next/font downloads the files at build time and serves them from this site (self-hosted).
const ui = DM_Sans({ subsets: ["latin"], variable: "--font-ui", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${config.project.name}, ${config.project.city}`, template: `%s · ${config.project.name}` },
  description: config.project.description,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={ui.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
