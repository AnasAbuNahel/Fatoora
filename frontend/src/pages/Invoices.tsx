import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Money, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { api } from "../lib/api";
import { date } from "../lib/format";
import { usePrefs } from "../lib/prefs";
import type { InvoiceRow, Page } from "../lib/types";

type Tab = "all" | "draft" | "issued" | "paid" | "credit";
const TAB_QUERY: Record<Tab, string> = { all: "", draft: "&status=draft", issued: "&status=issued", paid: "&status=paid", credit: "&kind=credit" };

export default function Invoices() {
  const { t, lang } = usePrefs();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["invoices", tab, search, page],
    queryFn: () => api<Page<InvoiceRow>>(`/invoices/?page=${page}&search=${encodeURIComponent(search)}${TAB_QUERY[tab]}`),
    placeholderData: keepPreviousData,
  });
  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: t.inv.all }, { id: "draft", label: t.inv.statuses.draft }, { id: "issued", label: t.inv.statuses.issued },
    { id: "paid", label: t.inv.statuses.paid }, { id: "credit", label: t.inv.kinds.credit },
  ];
  return (
    <>
      <PageHeader title={t.inv.title} actions={<Link to="/invoices/new" className="btn-primary"><Plus className="size-4" /> {t.inv.new}</Link>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-card p-1">
          {tabs.map((x) => (
            <button key={x.id} onClick={() => { setTab(x.id); setPage(1); }}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${tab === x.id ? "bg-brand text-brand-ink" : "text-muted hover:text-ink"}`}>{x.label}</button>
          ))}
        </div>
        <label className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="field ps-9" placeholder={t.inv.search} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </label>
      </div>
      {!q.data ? <Spinner /> : q.data.results.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">{t.inv.empty}</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">
                {[t.inv.number, t.inv.customer, t.inv.type, t.inv.issued, t.inv.vat, t.inv.total, t.inv.status].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.data.results.map((r) => (
                <tr key={r.id} onClick={() => nav(`/invoices/${r.id}`)} className="cursor-pointer border-b border-line last:border-0 hover:bg-paper">
                  <td className="px-4 py-3"><Link to={`/invoices/${r.id}`} className="num font-medium" onClick={(e) => e.stopPropagation()}>{r.number || t.inv.draftNo}</Link></td>
                  <td className="px-4 py-3">{r.customer_name || <span className="text-muted">{t.inv.cash}</span>}</td>
                  <td className="px-4 py-3 text-muted">{t.inv.kinds[r.kind]}</td>
                  <td className="px-4 py-3 text-muted">{date(r.issued_at, lang)}</td>
                  <td className="px-4 py-3"><Money value={r.vat_total} className={r.kind === "credit" ? "text-bad" : ""} /></td>
                  <td className="px-4 py-3 font-medium"><Money value={r.total} className={r.kind === "credit" ? "text-bad" : ""} /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} kind={r.kind} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {(q.data.next || q.data.previous) && (
            <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
              <button className="btn-ghost" disabled={!q.data.previous} onClick={() => setPage(page - 1)}>‹</button>
              <span className="num text-muted">{page}</span>
              <button className="btn-ghost" disabled={!q.data.next} onClick={() => setPage(page + 1)}>›</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
