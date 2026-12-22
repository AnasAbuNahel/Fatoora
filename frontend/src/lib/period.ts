/** VAT periods: Saudi taxpayers file quarterly (or monthly above SAR 40M turnover). */
const MONTHS_PER_QUARTER = 3;
const QUARTERS = 4;

export interface Period { start: string; end: string; label: string }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function quarter(year: number, q: number): Period {
  const start = new Date(year, (q - 1) * MONTHS_PER_QUARTER, 1);
  const end = new Date(year, q * MONTHS_PER_QUARTER, 0);
  return { start: iso(start), end: iso(end), label: `Q${q} ${year}` };
}

export function recentQuarters(today = new Date(), count = QUARTERS): Period[] {
  let year = today.getFullYear();
  let q = Math.floor(today.getMonth() / MONTHS_PER_QUARTER) + 1;
  const out: Period[] = [];
  for (let i = 0; i < count; i++) {
    out.push(quarter(year, q));
    q -= 1;
    if (q === 0) { q = QUARTERS; year -= 1; }
  }
  return out;
}
