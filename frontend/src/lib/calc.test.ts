import { describe, expect, it } from "vitest";
import { fromHalalas, totals } from "./calc";
import { quarter, recentQuarters } from "./period";
import { dictionaries } from "./i18n";
import type { LineInput } from "./types";

const line = (p: Partial<LineInput>): LineInput => ({ description_en: "x", description_ar: "", quantity: "1", unit_price: "0", discount: "0", vat_category: "S", ...p });

describe("totals", () => {
  it("matches the server for mixed VAT categories and rounding", () => {
    const t = totals([
      line({ quantity: "3", unit_price: "33.33", discount: "0.99" }),
      line({ unit_price: "500", vat_category: "Z" }),
      line({ unit_price: "80", vat_category: "E" }),
    ]);
    expect([t.subtotal, t.discount, t.vat, t.total].map(fromHalalas)).toEqual(["679.99", "0.99", "14.85", "693.85"]);
  });
  it("rounds VAT half up per line", () => {
    expect(fromHalalas(totals([line({ unit_price: "0.10" })]).vat)).toBe("0.02"); // 1.5 halalas -> 2
  });
});

describe("periods", () => {
  it("builds calendar quarters", () => {
    expect(quarter(2026, 1)).toEqual({ start: "2026-01-01", end: "2026-03-31", label: "Q1 2026" });
    expect(recentQuarters(new Date(2026, 1, 10)).map((q) => q.label)).toEqual(["Q1 2026", "Q4 2025", "Q3 2025", "Q2 2025"]);
  });
});

describe("i18n", () => {
  it("has the same keys in Arabic and English", () => {
    const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(dictionaries.ar).sort()).toEqual(keys(dictionaries.en).sort());
  });
});
