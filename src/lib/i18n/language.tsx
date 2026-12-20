"use client";

import { createContext, useContext, useTransition } from "react";
import { useRouter } from "next/navigation";
import { translator } from "./translate";

export const Language = createContext<"es" | "en">("es");

export function useTranslate() {
  return translator(useContext(Language));
}

export function LanguageSwitch() {
  const language = useContext(Language);
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={language === "es" ? "Idioma" : "Language"}
      className="focus-ring h-9 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-1 text-xs font-bold disabled:opacity-60"
      value={language}
      disabled={pending}
      onChange={({target}) => {
        document.cookie = "valorae-lang=" + target.value + "; Path=/; Max-Age=31536000; SameSite=Lax";
        start(() => router.refresh());
      }}
    >
      <option value="es" lang="es">ES</option>
      <option value="en" lang="en">EN</option>
    </select>
  );
}

export function LanguageProvider({ language, children }: { language: "es" | "en"; children: React.ReactNode }) {
  return <Language.Provider value={language}>{children}</Language.Provider>;
}
