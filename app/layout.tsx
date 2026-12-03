import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chess Bet — Chess tournament picks",
  description: "Pick chess match results and next moves with free play chips.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
