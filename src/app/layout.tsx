import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/selawik/300.css";
import "@fontsource/selawik/400.css";
import "@fontsource/selawik/600.css";
import "@fontsource/selawik/700.css";
import "./globals.css";
import Abertura from "@/components/abertura";
import { Suspense } from "react";
import { Progresso } from "@/components/ui/progresso";

const url = process.env.APP_URL || "https://lojaextensoes.sysresearch.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Encaixe: extensões para o VS Code", template: "%s | Encaixe" },
  applicationName: "Encaixe",
  authors: [{ name: "Estevam Souza", url: "https://www.estevamsouza.com.br" }],
  description: "Loja das extensões do VS Code de Estevam Souza: snippets, temas, linguagens e ferramentas. Instale pelo VS Code ou baixe o .vsix.",
  openGraph: { type: "website", siteName: "Encaixe", locale: "pt_BR", images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Encaixe, extensões para o VS Code" }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body><Abertura /><Suspense><Progresso /></Suspense>{children}</body>
    </html>
  );
}
