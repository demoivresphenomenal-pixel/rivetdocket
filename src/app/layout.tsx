import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RivetDocket — Contractor Compliance",
  description: "A clear operating system for contractor compliance, renewals and tender readiness.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
