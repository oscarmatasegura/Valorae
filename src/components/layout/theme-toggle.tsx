"use client";

import { useTranslate } from "@/lib/i18n/language";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot() {
  return true;
}

export function ThemeToggle() {
  const tr = useTranslate();
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggle() {
    const nextDark = !dark;
    const root = document.documentElement;
    if (nextDark) {
      root.classList.add("dark");
      root.classList.remove("light");
      try { localStorage.setItem("vericap-theme", "dark"); } catch {}
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
      try { localStorage.setItem("vericap-theme", "light"); } catch {}
    }
    listeners.forEach((listener) => listener());
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={tr(dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro")}
      title={tr(dark ? "Modo claro" : "Modo oscuro")}
      className="focus-ring grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
    >
      {dark ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
