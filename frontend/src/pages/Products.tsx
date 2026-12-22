import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field, Money, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { usePrefs } from "../lib/prefs";
import { useProducts } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Product, VatCategory } from "../lib/types";

type Draft = Omit<Product, "id"> & { id?: number };
const EMPTY: Draft = { name_en: "", name_ar: "", unit_price: "0.00", vat_category: "S", active: true };

export default function Products() {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const qc = useQueryClient();
  const list = useProducts();
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = useMutation({
    mutationFn: (p: Draft) => (p.id ? api(`/products/${p.id}/`, { method: "PUT", body: p }) : api("/products/", { method: "POST", body: p })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); setDraft(null); toast(t.prod.saved); },
  });
  const submit = (e: FormEvent) => { e.preventDefault(); if (draft) save.mutate(draft); };
  return (
    <>
      <PageHeader title={t.prod.title} actions={<button className="btn-primary" onClick={() => setDraft(EMPTY)}><Plus className="size-4" /> {t.prod.add}</button>} />
      {draft && (
        <form onSubmit={submit} className="card mb-4 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t.prod.name_ar}><input className="field" dir="rtl" required value={draft.name_ar} onChange={(e) => setDraft({ ...draft, name_ar: e.target.value })} autoFocus /></Field>
          <Field label={t.prod.name_en}><input className="field" dir="ltr" required value={draft.name_en} onChange={(e) => setDraft({ ...draft, name_en: e.target.value })} /></Field>
          <Field label={t.prod.price}><input className="field num" type="number" min="0" step="0.01" required value={draft.unit_price} onChange={(e) => setDraft({ ...draft, unit_price: e.target.value })} /></Field>
          <Field label={t.prod.category}>
            <select className="field" value={draft.vat_category} onChange={(e) => setDraft({ ...draft, vat_category: e.target.value as VatCategory })}>
              {(["S", "Z", "E"] as const).map((c) => <option key={c} value={c}>{t.editor.categories[c]}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> {t.prod.active}</label>
          <div className="flex items-center gap-2 lg:col-span-3">
            <button className="btn-primary" disabled={save.isPending}>{t.common.save}</button>
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>{t.common.cancel}</button>
            <ErrorNote error={save.error} />
          </div>
        </form>
      )}
      {!list.data ? <Spinner /> : list.data.results.length === 0 ? <div className="card p-10 text-center text-sm text-muted">{t.prod.empty}</div> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.results.map((p) => (
            <div key={p.id} className={`card flex items-start justify-between gap-3 p-4 ${p.active ? "" : "opacity-60"}`}>
              <div className="min-w-0">
                <div className="truncate font-medium">{lang === "ar" ? p.name_ar : p.name_en}</div>
                <div className="truncate text-xs text-muted">{lang === "ar" ? p.name_en : p.name_ar}</div>
                <div className="mt-3 flex items-center gap-2 text-sm"><Money value={p.unit_price} /><span className="rounded-full bg-paper px-2 py-0.5 text-xs text-muted">{t.editor.categories[p.vat_category]}</span></div>
              </div>
              <button className="btn-ghost px-2.5" onClick={() => setDraft(p)} aria-label={t.common.edit}><Pencil className="size-4" /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
