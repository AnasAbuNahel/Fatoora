import type { Lang } from "./i18n";

const LOCALE: Record<Lang, string> = { ar: "ar-SA-u-nu-latn", en: "en-SA" };

export function money(value: string | number, lang: Lang, currency = true): string {
  const n = Number(value);
  const s = n.toLocaleString(LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${s} ${lang === "ar" ? "ر.س" : "SAR"}` : s;
}

export function date(value: string | null, lang: Lang, withTime = false): string {
  if (!value) return "—";
  return new Date(value).toLocaleString(LOCALE[lang], {
    year: "numeric", month: "short", day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function monthLabel(ym: string, lang: Lang): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString(LOCALE[lang], { month: "short" });
}
