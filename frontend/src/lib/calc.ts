/** Client-side preview of invoice totals. Mirrors the server: integer halalas, round half up per line. */
import type { LineInput, VatCategory } from "./types";

const HALALAS = 100;
const PERCENT = 100;
export const VAT_RATES: Record<VatCategory, number> = { S: 15, Z: 0, E: 0 };

const toHalalas = (v: string | number): number => Math.round(Number(v || 0) * HALALAS);

export interface Totals { subtotal: number; discount: number; vat: number; total: number }

export function lineNet(line: Pick<LineInput, "quantity" | "unit_price" | "discount">): number {
  return Math.round(Number(line.quantity || 0) * toHalalas(line.unit_price)) - toHalalas(line.discount);
}

export function lineVat(line: LineInput): number {
  return Math.round((lineNet(line) * VAT_RATES[line.vat_category]) / PERCENT);
}

export function totals(lines: LineInput[]): Totals {
  const t = { subtotal: 0, discount: 0, vat: 0, total: 0 };
  for (const line of lines) {
    t.subtotal += lineNet(line) + toHalalas(line.discount);
    t.discount += toHalalas(line.discount);
    t.vat += lineVat(line);
  }
  t.total = t.subtotal - t.discount + t.vat;
  return t;
}

export const fromHalalas = (h: number): string => (h / HALALAS).toFixed(2);
