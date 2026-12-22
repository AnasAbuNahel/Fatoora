import { useQuery } from "@tanstack/react-query";
import { Download, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Field, Money, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { fill } from "../lib/i18n";
import { recentQuarters } from "../lib/period";
import { usePrefs } from "../lib/prefs";
import type { VatReturn as VR } from "../lib/types";

export default function VatReturn() {
  const { t } = usePrefs();
  const quarters = recentQuarters();
  const [period, setPeriod] = useState({ start: quarters[0].start, end: quarters[0].end });
  const report = useQuery({ queryKey: ["vat", period], queryFn: () => api<VR>(`/reports/vat-return/?start=${period.start}&end=${period.end}`) });
  const chain = useQuery({ queryKey: ["chain"], queryFn: () => api<{ valid: boolean; checked: number; broken_at: string | null }>("/reports/chain/") });

  return (
    <>
      <PageHeader title={t.vat.title} lead={t.vat.lead}
        actions={<a className="btn-ghost" href={`/api/reports/vat-export.csv?start=${period.start}&end=${period.end}`}><Download className="size-4" /> {t.vat.export}</a>} />
      {chain.data && (
        <div className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${chain.data.valid ? "border-ok/30 bg-ok/5 text-ok" : "border-bad/30 bg-bad/5 text-bad"}`}>
          {chain.data.valid ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}
          {chain.data.valid ? fill(t.vat.chainOk, { n: chain.data.checked }) : fill(t.vat.chainBad, { num: chain.data.broken_at ?? "" })}
        </div>
      )}
      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div className="flex flex-wrap gap-1">
          {quarters.map((q) => (
            <button key={q.label} onClick={() => setPeriod(q)}
              className={`num rounded-lg px-3 py-2 text-sm ${period.start === q.start && period.end === q.end ? "bg-brand text-brand-ink" : "border border-line hover:border-brand"}`}>{q.label}</button>
          ))}
        </div>
        <Field label={t.vat.from}><input type="date" className="field num" value={period.start} onChange={(e) => setPeriod({ ...period, start: e.target.value })} /></Field>
        <Field label={t.vat.to}><input type="date" className="field num" value={period.end} onChange={(e) => setPeriod({ ...period, end: e.target.value })} /></Field>
      </div>
      {!report.data ? <Spinner /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">{[t.vat.category, t.vat.sales, t.vat.adjustments, t.vat.net, t.vat.vat].map((h) => <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {report.data.rows.map((r) => (
                <tr key={r.category} className="border-b border-line">
                  <td className="px-4 py-3">{t.vat.labels[r.category]}</td>
                  <td className="px-4 py-3"><Money value={r.sales} /></td>
                  <td className="px-4 py-3"><Money value={r.adjustments} className={Number(r.adjustments) < 0 ? "text-bad" : ""} /></td>
                  <td className="px-4 py-3"><Money value={r.net} /></td>
                  <td className="px-4 py-3 font-medium"><Money value={r.vat} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-paper font-semibold">
                <td className="px-4 py-3">{t.vat.total}<div className="text-xs font-normal text-muted">{fill(t.vat.docs, { n: report.data.invoices, c: report.data.credit_notes })}</div></td>
                <td /><td />
                <td className="px-4 py-3"><Money value={report.data.total_net} /></td>
                <td className="px-4 py-3 text-brand"><Money value={report.data.total_vat} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
