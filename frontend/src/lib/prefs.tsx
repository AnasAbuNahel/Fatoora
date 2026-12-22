import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { dictionaries, type Dict, type Lang } from "./i18n";

type Theme = "light" | "dark";
interface Prefs { lang: Lang; t: Dict; theme: Theme; toggleLang: () => void; toggleTheme: () => void }

const PrefsContext = createContext<Prefs | null>(null);
const LANG_KEY = "fatoora-lang";
const THEME_KEY = "fatoora-theme";

function read<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: preference just isn't remembered */
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => read(LANG_KEY, "ar", ["ar", "en"] as const));
  const [theme, setTheme] = useState<Theme>(() =>
    read(THEME_KEY, window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light", ["light", "dark"] as const),
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    write(LANG_KEY, lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    write(THEME_KEY, theme);
  }, [theme]);

  const value: Prefs = {
    lang, theme, t: dictionaries[lang],
    toggleLang: () => setLang((l) => (l === "ar" ? "en" : "ar")),
    toggleTheme: () => setTheme((x) => (x === "dark" ? "light" : "dark")),
  };
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}
