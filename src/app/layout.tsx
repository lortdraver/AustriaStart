import type { Metadata } from "next";
import Script from "next/script";
import { Fraunces, IBM_Plex_Sans } from "next/font/google";
import { AssistantLauncher, SiteFooter, SiteHeader } from "@/components/site-header";
import "./globals.css";

const display = Fraunces({ variable: "--font-display-face", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"] });
const body = IBM_Plex_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "AustriaStart — your guide to student life in Austria", template: "%s · AustriaStart" },
  description:
    "Manage your university progress, understand Austrian bureaucracy, discover financial benefits, and get reliable answers in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Script id="restore-site-theme" strategy="beforeInteractive">{`
          try {
            const theme = localStorage.getItem("austriastart-theme");
            if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
          } catch {}
        `}</Script>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <AssistantLauncher />
      </body>
    </html>
  );
}
