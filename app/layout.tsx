import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { IS_LIVE } from "@/lib/site-gate";
import SandboxBanner from "@/components/SandboxBanner";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Afon Training",
  description:
    "Practical training for GP practice and primary care teams: live online courses and in-house sessions, booked online and paid by invoice.",
  robots: IS_LIVE ? { index: true, follow: true } : { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${jakarta.variable}`}>
      <body>
        <SandboxBanner />
        {children}
      </body>
    </html>
  );
}
