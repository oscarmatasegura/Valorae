import { LanguageProvider } from "@/lib/i18n/language";
import { getLanguage } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const english = (await getLanguage()) === "en";
  return {
    title: { default: "VeriCap", template: "%s · VeriCap" },
    description: english ? "Fundamental research, valuation and expected returns" : "Plataforma visual de análisis fundamental, valoración y retorno esperado",
  };
}

const themeInitScript = `
try {
  var saved = localStorage.getItem('vericap-theme');
  var root = document.documentElement;
  if (saved === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
  }
} catch (e) {}
`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await getLanguage();
  return (
    <html lang={language} className={`dark ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <LanguageProvider language={language}>
          <div className="app-shell">
            <Sidebar />
            <main className="main-content">
              <Topbar />
              {children}
            </main>
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
