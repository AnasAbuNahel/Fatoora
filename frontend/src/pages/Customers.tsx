import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { usePrefs } from "../lib/prefs";
import { useCustomers } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Customer } from "../lib/types";

type Draft = Omit<Customer, "id"> & { id?: number };
const EMPTY: Draft = { name: "", vat_number: "", email: "", phone: "", address: "", city: "" };

export default function Customers() {
  const { t } = usePrefs();
  const toast = useToast();
  const qc = useQueryClient();
  const list = useCustomers();
  const [draft, setDraft] = useState<Draft | null>(null);
  const done = (msg: string) => {
    qc.invalidateQueries({ queryKey: ["customers"] });
    setDraft(null);
    toast(msg);
  };
  const save = useMutation({
    mutationFn: (c: Draft) => (c.id ? api(`/customers/${c.id}/`, { method: "PUT", body: c }) : api("/customers/", { method: "POST", body: c })),
    onSuccess: () => done(t.cust.saved),
  });
  const remove = useMutation({ mutationFn: (id: number) => api(`/customers/${id}/`, { method: "DELETE" }), onSuccess: () => done(t.cust.removed), onError: (e) => toast(e.message, "bad") });
  const submit = (e: FormEvent) => { e.preventDefault(); if (draft) save.mutate(draft); };
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => draft && setDraft({ ...draft, [k]: e.target.value });

  return (
    <>
      <PageHeader title={t.cust.title} actions={<button className="btn-primary" onClick={() => setDraft(EMPTY)}><Plus className="size-4" /> {t.cust.add}</button>} />
      {draft && (
        <form onSubmit={submit} className="card mb-4 grid gap-4 p-4 sm:grid-cols-3">
          <Field label={t.cust.name}><input className="field" required value={draft.name} onChange={set("name")} autoFocus /></Field>
          <Field label={t.cust.vat} hint={t.org.vatHint}><input className="field num text-start" inputMode="numeric" pattern="3[0-9]{13}3" maxLength={15} value={draft.vat_number} onChange={set("vat_number")} /></Field>
          <Field label={t.cust.city}><input className="field" value={draft.city} onChange={set("city")} /></Field>
          <Field label={t.cust.email}><input className="field" type="email" dir="ltr" value={draft.email} onChange={set("email")} /></Field>
          <Field label={t.cust.phone}><input className="field num text-start" type="tel" value={draft.phone} onChange={set("phone")} /></Field>
          <Field label={t.cust.address}><input className="field" value={draft.address} onChange={set("address")} /></Field>
          <div className="flex items-center gap-2 sm:col-span-3">
            <button className="btn-primary" disabled={save.isPending}>{t.common.save}</button>
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>{t.common.cancel}</button>
            <ErrorNote error={save.error} />
          </div>
        </form>
      )}
      {!list.data ? <Spinner /> : list.data.results.length === 0 ? <div className="card p-10 text-center text-sm text-muted">{t.cust.empty}</div> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-xs text-muted"><tr className="border-b border-line">{[t.cust.name, t.cust.vat, t.cust.city, t.cust.phone, ""].map((h, i) => <th key={i} className="px-4 py-3 text-start font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {list.data.results.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="num px-4 py-3 text-start">{c.vat_number || "—"}</td>
                  <td className="px-4 py-3 text-muted">{c.city || "—"}</td>
                  <td className="num px-4 py-3 text-start text-muted">{c.phone || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost px-2.5" onClick={() => setDraft(c)} aria-label={t.common.edit}><Pencil className="size-4" /></button>
                      <button className="btn-ghost px-2.5 text-bad" onClick={() => remove.mutate(c.id)} aria-label={t.common.delete}><Trash2 className="size-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

