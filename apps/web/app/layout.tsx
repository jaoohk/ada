import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ada — Sua comunidade, do seu jeito",
  description:
    "Muito mais que um bot: moderação, tickets, estatísticas e Rich Presence para a sua comunidade no Discord.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
