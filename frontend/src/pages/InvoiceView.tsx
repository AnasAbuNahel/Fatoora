import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CreditCard, Pencil, Printer, Send, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErrorNote, Field, Money, Spinner, StatusBadge } from "../components/ui";
import { api } from "../lib/api";
import { date, money } from "../lib/format";
import { dictionaries } from "../lib/i18n";
import { usePrefs } from "../lib/prefs";
import { useOrg } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Invoice, LineInput } from "../lib/types";

const AR = dictionaries.ar.doc;
const EN = dictionaries.en.doc;
const HASH_PREVIEW = 16;

/** Saudi invoices are printed bilingual whatever the UI language. */
function Bi({ k }: { k: keyof typeof EN }) {
  return <><span>{AR[k]}</span> <span className="text-[#5f6b64]">{EN[k]}</span></>;
}

export default function InvoiceView() {
  const { id } = useParams();
  const { t, lang } = usePrefs();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigate();
  const org = useOrg();
  const q = useQuery({ queryKey: ["invoice", id], queryFn: () => api<Invoice>(`/invoices/${id}/`) });
  const [crediting, setCrediting] = useState(false);

  const act = useMutation({
    mutationFn: (path: "issue" | "mark-paid") => api<Invoice>(`/invoices/${id}/${path}/`, { method: "POST" }),
    onSuccess: (inv, path) => {
      qc.setQueryData(["invoice", id], inv);
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast(path === "issue" ? t.doc.issuedToast : t.doc.paidToast);
    },
  });

  if (!q.data || !org.data) return <Spinner />;
  const inv = q.data;
  const o = org.data;
  const taxable = (Number(inv.subtotal) - Number(inv.discount_total)).toFixed(2);
  const remaining = Number(inv.total) - Number(inv.credited_total);

  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/invoices" className="text-sm text-muted hover:text-ink">← {t.common.back}</Link>
          <StatusBadge status={inv.status} kind={inv.kind} />
        </div>
        <div className="flex flex-wrap gap-2">
          {inv.status === "draft" && (
            <>
              <Link to={`/invoices/${inv.id}/edit`} className="btn-ghost"><Pencil className="size-4" /> {t.doc.edit}</Link>
              <button className="btn-primary" disabled={act.isPending} onClick={() => act.mutate("issue")}><Send className="size-4" /> {t.doc.issue}</button>
            </>
          )}
          {inv.status === "issued" && inv.kind !== "credit" && (
            <button className="btn-primary" disabled={act.isPending} onClick={() => act.mutate("mark-paid")}><CreditCard className="size-4" /> {t.doc.markPaid}</button>
          )}
          {inv.status !== "draft" && inv.kind !== "credit" && remaining > 0 && (
            <button className="btn-ghost" onClick={() => setCrediting(true)}><Undo2 className="size-4" /> {t.doc.creditAction}</button>
          )}
          <button className="btn-ghost" onClick={() => window.print()}><Printer className="size-4" /> {t.doc.print}</button>
        </div>
      </div>
      <ErrorNote error={act.error} />

      <article className="print-sheet card mx-auto max-w-4xl overflow-hidden bg-[#fffdf8] text-[#14201b] shadow-sm dark:shadow-none" dir="rtl" lang="ar">
        {inv.status === "draft" && <div className="bg-warn/15 px-6 py-2 text-center text-xs font-medium text-warn">{AR.draftNote} · {EN.draftNote}</div>}
        <header className="grid gap-6 border-b border-[#e3dccb] p-6 sm:grid-cols-[1fr_auto] sm:p-8">
          <div className="space-y-1">
            <div className="text-xl font-semibold">{o.name_ar}</div>
            <div className="text-sm text-[#5f6b64]" dir="ltr">{o.name_en}</div>
            <div className="pt-2 text-xs text-[#5f6b64]">{o.address_ar}{o.address_en && <> · <span dir="ltr">{o.address_en}</span></>}</div>
            <Meta k="vatNo" value={o.vat_number} />
            {o.cr_number && <Meta k="crNo" value={o.cr_number} />}
          </div>
          <div className="flex items-start gap-4 sm:justify-end">
            <div className="text-start sm:text-end">
              <div className="text-lg font-semibold">{AR[inv.kind]}</div>
              <div className="text-sm text-[#5f6b64]" dir="ltr">{EN[inv.kind]}</div>
              <div className="num mt-3 text-base font-semibold">{inv.number || "DRAFT"}</div>
              <div className="mt-1 flex sm:justify-end"><Meta k="issueDate" value={inv.issued_at ? new Date(inv.issued_at).toLocaleString("en-GB") : "—"} /></div>
            </div>
            {inv.qr_tlv && <img src={`/api/invoices/${inv.id}/qr/`} alt="ZATCA QR" className="size-28 rounded-lg border border-[#e3dccb] bg-white p-1" />}
          </div>
        </header>

        <section className="grid gap-4 border-b border-[#e3dccb] p-6 text-sm sm:grid-cols-2 sm:px-8">
          <div>
            <div className="mb-1 text-xs font-semibold"><Bi k="buyer" /></div>
            {inv.customer_detail ? (
              <>
                <div className="font-medium">{inv.customer_detail.name}</div>
                {inv.customer_detail.vat_number && <Meta k="vatNo" value={inv.customer_detail.vat_number} />}
                <div className="text-xs text-[#5f6b64]">{[inv.customer_detail.address, inv.customer_detail.city].filter(Boolean).join("، ")}</div>
              </>
            ) : <div className="text-[#5f6b64]">{dictionaries.ar.inv.cash} · {dictionaries.en.inv.cash}</div>}
          </div>
          {inv.kind === "credit" && (
            <div>
              <div className="mb-1 text-xs font-semibold"><Bi k="original" /></div>
              <Link to={`/invoices/${inv.original}`} className="num font-medium underline-offset-4 hover:underline">{inv.original_number}</Link>
              <div className="mt-1 text-xs"><span className="text-[#5f6b64]"><Bi k="reason" /></span> — {inv.reason}</div>
            </div>
          )}
        </section>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-[#f4ecd8] text-xs">
              <tr>
                {[["الوصف", "Description"], ["الكمية", "Qty"], ["سعر الوحدة", "Unit price"], ["الخصم", "Discount"], ["الضريبة", "VAT"], ["الإجمالي", "Total"]].map(([a, e]) => (
                  <th key={e} className="px-4 py-2.5 text-start font-medium">{a}<div className="font-normal text-[#5f6b64]">{e}</div></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inv.lines.map((l) => (
                <tr key={l.id} className="border-b border-[#e3dccb]">
                  <td className="px-4 py-3"><div>{l.description_ar || l.description_en}</div>{l.description_ar && <div className="text-xs text-[#5f6b64]" dir="ltr">{l.description_en}</div>}</td>
                  <td className="num px-4 py-3">{Number(l.quantity)}</td>
                  <td className="num px-4 py-3">{amount(l.unit_price)}</td>
                  <td className="num px-4 py-3">{amount(l.discount)}</td>
                  <td className="num px-4 py-3">{amount(l.vat_amount)}<div className="text-[10px] text-[#5f6b64]">{l.vat_category === "S" ? `${Number(l.vat_rate)}%` : l.vat_category === "Z" ? "0%" : "Exempt"}</div></td>
                  <td className="num px-4 py-3 font-medium">{amount(Number(l.net_amount) + Number(l.vat_amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
          <div className="space-y-2 text-xs text-[#5f6b64]">
            {inv.notes && <p className="text-sm text-[#14201b]">{inv.notes}</p>}
            {inv.qr_tlv && <p>{AR.qrNote}</p>}
            {inv.hash && (
              <p className="break-all"><BadgeCheck className="me-1 inline size-3.5 text-[#1f7a4d]" />{EN.hash}: <span className="num">{inv.hash.slice(0, HASH_PREVIEW)}…</span></p>
            )}
            {inv.paid_at && <p>{t.doc.paidOn}: {date(inv.paid_at, lang)}</p>}
          </div>
          <dl className="space-y-2 text-sm">
            <Total label={<Bi k="subtotal" />} value={inv.subtotal} />
            {Number(inv.discount_total) > 0 && <Total label={<Bi k="discount" />} value={`-${inv.discount_total}`} />}
            <Total label={<Bi k="taxable" />} value={taxable} />
            <Total label={<><Bi k="vat" /> 15%</>} value={inv.vat_total} />
            <div className="flex items-center justify-between rounded-xl bg-[#0b3d2e] px-4 py-3 text-base font-semibold text-[#f4ecd8]">
              <span className="leading-tight">{AR.grand}<span className="block text-xs font-normal text-[#f4ecd8]/70">{EN.grand}</span></span><Money value={inv.total} className="shrink-0" />
            </div>
            {Number(inv.credited_total) > 0 && <Total label={<>{t.doc.credited}</>} value={`-${inv.credited_total}`} />}
          </dl>
        </section>
      </article>

      {crediting && <CreditDialog inv={inv} onClose={() => setCrediting(false)} onDone={(note) => { setCrediting(false); toast(t.doc.creditToast); nav(`/invoices/${note.id}`); }} />}
    </>
  );
}

const amount = (v: string | number) => money(v, "en", false);

function Meta({ k, value }: { k: keyof typeof EN; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
      <span className="text-[#5f6b64]">{AR[k]} · {EN[k]}</span>
      <span className="num font-medium text-[#14201b]">{value}</span>
    </div>
  );
}

function Total({ label, value }: { label: React.ReactNode; value: string }) {
  return <div className="flex items-center justify-between gap-3"><dt>{label}</dt><dd><Money value={value} /></dd></div>;
}

function CreditDialog({ inv, onClose, onDone }: { inv: Invoice; onClose: () => void; onDone: (note: Invoice) => void }) {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [qty, setQty] = useState(inv.lines.map((l) => l.quantity));
  const create = useMutation({
    mutationFn: () => {
      const line_items: LineInput[] = inv.lines
        .map((l, i) => ({ description_en: l.description_en, description_ar: l.description_ar, quantity: qty[i], unit_price: l.unit_price,
          discount: Number(qty[i]) === Number(l.quantity) ? l.discount : "0", vat_category: l.vat_category }))
        .filter((l) => Number(l.quantity) > 0);
      return api<Invoice>(`/invoices/${inv.id}/credit-note/`, { method: "POST", body: { reason, line_items } });
    },
    onSuccess: (note) => {
      qc.invalidateQueries({ queryKey: ["invoice", String(inv.id)] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onDone(note);
    },
  });
  return (
    <div className="no-print fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="credit-title" onClick={onClose}>
      <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
        <h2 id="credit-title" className="text-lg font-semibold">{t.doc.creditTitle} · <span className="num">{inv.number}</span></h2>
        <p className="mt-1 text-sm text-muted">{t.doc.creditLead}</p>
        <div className="mt-4 space-y-2">
          {inv.lines.map((l, i) => (
            <div key={l.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{l.description_ar || l.description_en}</span>
              <input className="field num w-24" type="number" min="0" max={l.quantity} step="any" value={qty[i]}
                onChange={(e) => setQty(qty.map((q, j) => (j === i ? e.target.value : q)))} aria-label={t.editor.qty} />
            </div>
          ))}
        </div>
        <div className="mt-4"><Field label={t.doc.creditReason}><input className="field" required value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field></div>
        <div className="mt-4"><ErrorNote error={create.error} /></div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>{t.doc.cancel}</button>
          <button className="btn-primary" disabled={!reason.trim() || create.isPending} onClick={() => create.mutate()}>{t.doc.confirm}</button>
        </div>
      </div>
    </div>
  );
}
