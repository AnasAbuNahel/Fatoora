import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorNote, Field, Money, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { fromHalalas, lineNet, lineVat, totals } from "../lib/calc";
import { usePrefs } from "../lib/prefs";
import { useCustomers, useProducts } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Invoice, InvoiceKind, LineInput, VatCategory } from "../lib/types";

const blankLine = (): LineInput => ({ product: null, description_en: "", description_ar: "", quantity: "1", unit_price: "0", discount: "0", vat_category: "S" });

export default function InvoiceEditor() {
  const { id } = useParams();
  const { t, lang } = usePrefs();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const customers = useCustomers();
  const products = useProducts();
  const existing = useQuery({ queryKey: ["invoice", id], queryFn: () => api<Invoice>(`/invoices/${id}/`), enabled: !!id });

  const [kind, setKind] = useState<Exclude<InvoiceKind, "credit">>("simplified");
  const [customer, setCustomer] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineInput[]>([blankLine()]);

  useEffect(() => {
    const inv = existing.data;
    if (!inv) return;
    if (inv.status !== "draft") nav(`/invoices/${inv.id}`, { replace: true });
    setKind(inv.kind === "standard" ? "standard" : "simplified");
    setCustomer(inv.customer ?? "");
    setNotes(inv.notes);
    setLines(inv.lines.map(({ product, description_en, description_ar, quantity, unit_price, discount, vat_category }) =>
      ({ product, description_en, description_ar, quantity, unit_price, discount, vat_category })));
  }, [existing.data, nav]);

  const save = useMutation({
    mutationFn: async (issue: boolean) => {
      const body = { kind, customer: customer || null, notes, line_items: lines };
      const inv = id
        ? await api<Invoice>(`/invoices/${id}/`, { method: "PATCH", body })
        : await api<Invoice>("/invoices/", { method: "POST", body });
      return issue ? api<Invoice>(`/invoices/${inv.id}/issue/`, { method: "POST" }) : inv;
    },
    onSuccess: (inv, issue) => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.setQueryData(["invoice", String(inv.id)], inv);
      toast(issue ? t.doc.issuedToast : t.editor.saved);
      nav(`/invoices/${inv.id}`);
    },
  });
  const remove = useMutation({
    mutationFn: () => api(`/invoices/${id}/`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      toast(t.editor.deleted);
      nav("/invoices");
    },
  });

  if ((id && !existing.data) || !customers.data || !products.data) return <Spinner />;
  const sum = totals(lines);
  const update = (i: number, patch: Partial<LineInput>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickProduct = (i: number, pid: string) => {
    const p = products.data.results.find((x) => x.id === Number(pid));
    if (p) update(i, { product: p.id, description_en: p.name_en, description_ar: p.name_ar, unit_price: p.unit_price, vat_category: p.vat_category });
  };
  const selected = customers.data.results.find((c) => c.id === customer);
  const b2bBlocked = kind === "standard" && !selected?.vat_number;

  return (
    <>
      <PageHeader title={id ? t.editor.editTitle : t.editor.newTitle} />
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="card grid gap-4 p-4 sm:grid-cols-2">
            <Field label={t.editor.kind}>
              <select className="field" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                <option value="simplified">{t.inv.kinds.simplified}</option>
                <option value="standard">{t.inv.kinds.standard}</option>
              </select>
            </Field>
            <Field label={t.editor.customer} hint={kind === "standard" ? t.editor.b2bHint : undefined}>
              <select className="field" value={customer} onChange={(e) => setCustomer(e.target.value ? Number(e.target.value) : "")}>
                <option value="">{t.inv.cash}</option>
                {customers.data.results.map((c) => <option key={c.id} value={c.id}>{c.name}{c.vat_number ? ` · ${c.vat_number}` : ""}</option>)}
              </select>
            </Field>
          </div>

          <div className="card p-4">
            <h2 className="mb-3 text-sm font-semibold">{t.editor.lines}</h2>
            <div className="space-y-3">
              {lines.map((l, i) => (
                <div key={i} className="rounded-xl border border-line p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select className="field sm:col-span-2" value={l.product ?? ""} onChange={(e) => pickProduct(i, e.target.value)} aria-label={t.editor.fromProduct}>
                      <option value="">{t.editor.fromProduct}</option>
                      {products.data.results.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{lang === "ar" ? p.name_ar : p.name_en}</option>)}
                    </select>
                    <Field label={t.editor.description}><input className="field" dir="ltr" required value={l.description_en} onChange={(e) => update(i, { description_en: e.target.value })} /></Field>
                    <Field label={t.editor.descriptionAr}><input className="field" dir="rtl" value={l.description_ar} onChange={(e) => update(i, { description_ar: e.target.value })} /></Field>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <Field label={t.editor.qty}><input className="field num" type="number" min="0.001" step="any" value={l.quantity} onChange={(e) => update(i, { quantity: e.target.value })} /></Field>
                    <Field label={t.editor.price}><input className="field num" type="number" min="0" step="0.01" value={l.unit_price} onChange={(e) => update(i, { unit_price: e.target.value })} /></Field>
                    <Field label={t.editor.discount}><input className="field num" type="number" min="0" step="0.01" value={l.discount} onChange={(e) => update(i, { discount: e.target.value })} /></Field>
                    <Field label={t.editor.category}>
                      <select className="field" value={l.vat_category} onChange={(e) => update(i, { vat_category: e.target.value as VatCategory })}>
                        {(["S", "Z", "E"] as const).map((c) => <option key={c} value={c}>{t.editor.categories[c]}</option>)}
                      </select>
                    </Field>
                    <div className="col-span-2 flex items-end justify-between gap-2 sm:col-span-1">
                      <div>
                        <div className="label">{t.editor.lineTotal}</div>
                        <Money value={fromHalalas(lineNet(l) + lineVat(l))} className="text-sm font-semibold" />
                      </div>
                      <button className="btn-ghost px-2.5 text-bad" onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1} aria-label={t.common.delete}><Trash2 className="size-4" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn-ghost mt-3" onClick={() => setLines([...lines, blankLine()])}><Plus className="size-4" /> {t.editor.addLine}</button>
          </div>
          <div className="card p-4">
            <Field label={t.editor.notes}><textarea className="field" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          </div>
        </div>

        <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-6">
          <Row label={t.doc.subtotal} value={fromHalalas(sum.subtotal)} />
          <Row label={t.doc.discount} value={fromHalalas(-sum.discount)} />
          <Row label={t.doc.vat} value={fromHalalas(sum.vat)} />
          <div className="border-t border-line pt-3"><Row label={t.doc.grand} value={fromHalalas(sum.total)} strong /></div>
          <ErrorNote error={save.error ?? remove.error} />
          <button className="btn-primary w-full" disabled={save.isPending || b2bBlocked} onClick={() => save.mutate(true)}>{t.editor.saveIssue}</button>
          <button className="btn-ghost w-full" disabled={save.isPending} onClick={() => save.mutate(false)}>{t.editor.saveDraft}</button>
          {id && <button className="w-full py-1 text-sm text-bad hover:underline" onClick={() => remove.mutate()}>{t.editor.delete}</button>}
        </aside>
      </div>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-2 ${strong ? "text-base font-semibold" : "text-sm text-muted"}`}>
      <span>{label}</span><Money value={value} className={strong ? "text-ink" : ""} />
    </div>
  );
}
