import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Money, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { money, monthLabel } from "../lib/format";
import { usePrefs } from "../lib/prefs";
import type { Dashboard as D } from "../lib/types";

const CHART_HEIGHT = 260;
const THOUSAND = 1000;

export default function Dashboard() {
  const { t, lang } = usePrefs();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<D>("/reports/dashboard/") });
  if (!q.data) return <Spinner />;
  const d = q.data;
  const series = d.series.map((s) => ({ month: monthLabel(s.month, lang), net: Number(s.total) - Number(s.vat), vat: Number(s.vat) }));
  const kpis = [
    { label: t.dash.monthSales, value: <Money value={d.month_sales} /> },
    { label: t.dash.monthVat, value: <Money value={d.month_vat} /> },
    { label: t.dash.outstanding, value: <Money value={d.outstanding} />, sub: `${d.outstanding_count} ${t.dash.invoices}` },
    { label: t.dash.drafts, value: <span className="num">{d.drafts}</span> },
  ];
  return (
    <>
      <PageHeader title={t.nav.dashboard} actions={<Link to="/invoices/new" className="btn-primary"><Plus className="size-4" /> {t.dash.newInvoice}</Link>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="card p-4">
            <div className="text-xs text-muted">{k.label}</div>
            <div className="mt-2 text-lg font-semibold sm:text-xl">{k.value}</div>
            {k.sub && <div className="mt-1 text-xs text-muted">{k.sub}</div>}
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">{t.dash.trend}</h2>
          <div dir="ltr" style={{ height: CHART_HEIGHT }}>
            <ResponsiveContainer>
              <BarChart data={lang === "ar" ? [...series].reverse() : series}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
                <YAxis orientation={lang === "ar" ? "right" : "left"} tickLine={false} axisLine={false} width={48}
                  tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(v: number) => `${Math.round(v / THOUSAND)}k`} />
                <Tooltip cursor={{ fill: "var(--line)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--ink)" }}
                  formatter={(v: number, name: string) => [money(v, lang), name === "vat" ? t.dash.vatPart : t.doc.taxable]} />
                <Bar dataKey="net" stackId="a" fill="var(--brand)" />
                <Bar dataKey="vat" stackId="a" fill="var(--accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold">{t.dash.top}</h2>
          {d.top_customers.length === 0 ? <p className="text-sm text-muted">{t.dash.none}</p> : (
            <ol className="space-y-3">
              {d.top_customers.map((c, i) => (
                <li key={c.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-paper text-xs text-muted">{i + 1}</span>
                    <span className="truncate">{c.name}</span>
                  </span>
                  <Money value={c.total} className="shrink-0 text-xs" />
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </>
  );
}
