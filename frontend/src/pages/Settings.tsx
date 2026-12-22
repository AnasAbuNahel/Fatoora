import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field, PageHeader, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { usePrefs } from "../lib/prefs";
import { useOrg } from "../lib/queries";
import { useToast } from "../lib/toast";
import type { Org } from "../lib/types";

type OrgFields = Omit<Org, "next_number">;
const EMPTY: OrgFields = { name_en: "", name_ar: "", vat_number: "", cr_number: "", address_en: "", address_ar: "", invoice_prefix: "INV" };
const VAT_PATTERN = "3[0-9]{13}3";

export function OrgForm({ initial, onSubmit, submitLabel, error, busy }: {
  initial: Org | null; onSubmit: (o: OrgFields) => Promise<unknown>; submitLabel: string; error: unknown; busy: boolean;
}) {
  const { t } = usePrefs();
  const [form, setForm] = useState<OrgFields>(initial ?? EMPTY);
  const set = (k: keyof OrgFields) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit(form).catch(() => undefined);
  };
  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
      <Field label={t.org.name_ar}><input className="field" dir="rtl" required value={form.name_ar} onChange={set("name_ar")} /></Field>
      <Field label={t.org.name_en}><input className="field" dir="ltr" required value={form.name_en} onChange={set("name_en")} /></Field>
      <Field label={t.org.vat_number} hint={t.org.vatHint}>
        <input className="field num text-start" required inputMode="numeric" pattern={VAT_PATTERN} maxLength={15} value={form.vat_number} onChange={set("vat_number")} />
      </Field>
      <Field label={t.org.cr_number}><input className="field num text-start" inputMode="numeric" value={form.cr_number} onChange={set("cr_number")} /></Field>
      <Field label={t.org.address_ar}><input className="field" dir="rtl" value={form.address_ar} onChange={set("address_ar")} /></Field>
      <Field label={t.org.address_en}><input className="field" dir="ltr" value={form.address_en} onChange={set("address_en")} /></Field>
      <Field label={t.org.invoice_prefix}><input className="field num text-start" required maxLength={10} value={form.invoice_prefix} onChange={set("invoice_prefix")} /></Field>
      {initial && <Field label={t.org.next_number}><input className="field num text-start" disabled value={initial.next_number} /></Field>}
      <div className="sm:col-span-2 space-y-3">
        <ErrorNote error={error} />
        <button className="btn-primary" disabled={busy}>{submitLabel}</button>
      </div>
    </form>
  );
}

export default function Settings() {
  const { t } = usePrefs();
  const toast = useToast();
  const qc = useQueryClient();
  const org = useOrg();
  const save = useMutation({
    mutationFn: (o: OrgFields) => api<Org>("/org/", { method: "PUT", body: o }),
    onSuccess: (o) => {
      qc.setQueryData(["org"], o);
      toast(t.org.saved);
    },
  });
  if (!org.data) return <Spinner />;
  return (
    <>
      <PageHeader title={t.nav.settings} lead={t.onboarding.lead} />
      <div className="card p-6"><OrgForm initial={org.data} onSubmit={save.mutateAsync} submitLabel={t.common.save} error={save.error} busy={save.isPending} /></div>
    </>
  );
}
