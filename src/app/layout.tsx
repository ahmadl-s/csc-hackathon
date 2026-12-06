import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Signal in the Noise", template: "%s | Signal in the Noise" },
  description: "Learn to read security findings and decide how to respond.",
  icons: { icon: { url: "/signal-in-the-noise.svg", type: "image/svg+xml", sizes: "any" } },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
