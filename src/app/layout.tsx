import type { Metadata, Viewport } from "next";
import { Oswald, Urbanist } from "next/font/google";
import "./globals.css";
import { BOOT_SCRIPT } from "@/kit/boot-script";

const urbanist = Urbanist({ variable: "--font-urbanist", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Dasbor — NTADASH",
  description: "Time tracking, attendance, projects and people for small studios.",
};
export const viewport: Viewport = { themeColor: "#eeeeea", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${urbanist.variable} ${oswald.variable}`} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
