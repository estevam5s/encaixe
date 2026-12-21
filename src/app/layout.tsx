import type { Metadata, Viewport } from "next";
import "@fontsource-variable/urbanist";
import "./globals.css";

const url = process.env.APP_URL || "https://lojaextensoes.sysresearch.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Encaixe: extensões para o VS Code", template: "%s | Encaixe" },
  description: "Loja das extensões do VS Code de Estevam Souza: snippets, temas, linguagens e ferramentas. Instale pelo VS Code ou baixe o .vsix.",
  openGraph: { type: "website", siteName: "Encaixe", locale: "pt_BR", images: ["/og.png"] },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
