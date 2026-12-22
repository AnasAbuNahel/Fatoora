import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorNote, Field } from "../components/ui";
import { Logo, PrefToggles } from "../components/Layout";
import { useAuth } from "../lib/auth";
import { usePrefs } from "../lib/prefs";

const DEMO = { email: "demo@fatoora.dev", password: "DemoPass123!" };

export default function Auth() {
  const { t } = usePrefs();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [form, setForm] = useState({ email: "", password: "", full_name: "" });
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => (mode === "in" ? login(form) : register(form)));
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-brand p-12 text-brand-ink lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -end-24 -top-24 size-96 rounded-full border-[40px] border-brand-ink/5" aria-hidden />
        <div className="text-brand-ink [&_.text-muted]:text-brand-ink/70"><Logo /></div>
        <div className="relative max-w-lg">
          <h1 className="text-4xl leading-tight font-semibold">{t.auth.title}</h1>
          <p className="mt-4 text-brand-ink/80">{t.auth.lead}</p>
          <ul className="mt-8 space-y-3">
            {t.auth.points.map((p) => (
              <li key={p} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent" /> {p}</li>
            ))}
          </ul>
        </div>
        <ReceiptMock />
      </section>
      <section className="flex flex-col p-6 sm:p-12">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden"><Logo /></div>
          <PrefToggles />
        </div>
        <div className="m-auto w-full max-w-sm py-10">
          <h2 className="text-2xl font-semibold">{mode === "in" ? t.auth.signIn : t.auth.signUp}</h2>
          <p className="mt-1 text-sm text-muted lg:hidden">{t.auth.lead}</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "up" && (
              <Field label={t.auth.name}>
                <input className="field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" />
              </Field>
            )}
            <Field label={t.auth.email}>
              <input className="field" type="email" required dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
            </Field>
            <Field label={t.auth.password}>
              <input className="field" type="password" required dir="ltr" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={mode === "in" ? "current-password" : "new-password"} />
            </Field>
            <ErrorNote error={error} />
            <button className="btn-primary w-full" disabled={busy}>{mode === "in" ? t.auth.signIn : t.auth.signUp}</button>
          </form>
          <button className="btn-ghost mt-3 w-full" disabled={busy} onClick={() => void run(() => login(DEMO))}>{t.auth.demo}</button>
          <p className="mt-6 text-center text-sm text-muted">
            {mode === "in" ? t.auth.noAccount : t.auth.haveAccount}{" "}
            <button className="font-semibold text-brand underline-offset-4 hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? t.auth.signUp : t.auth.signIn}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}

/** Decorative mini receipt with a QR-like grid (pure CSS, no image). */
function ReceiptMock() {
  const { t } = usePrefs();
  const CELLS = 49;
  const pattern = Array.from({ length: CELLS }, (_, i) => (i * 37 + (i % 7) * 11) % 3 !== 0);
  return (
    <div className="relative w-72 rotate-[-3deg] rounded-xl bg-[#fffdf8] p-5 text-[#14201b] shadow-2xl">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-semibold">{t.doc.simplified}</div>
          <div className="num mt-1 text-[11px] text-[#5f6b64]">INV-2026-000128</div>
        </div>
        <div className="grid grid-cols-7 gap-px rounded bg-white p-1">
          {pattern.map((on, i) => <span key={i} className={`size-1.5 ${on ? "bg-[#14201b]" : "bg-white"}`} />)}
        </div>
      </div>
      <div className="mt-4 space-y-1.5 border-t border-dashed border-[#e3dccb] pt-3 text-[11px]">
        <div className="flex justify-between"><span>{t.doc.taxable}</span><span className="num">1,000.00</span></div>
        <div className="flex justify-between"><span>{t.doc.vat} 15%</span><span className="num">150.00</span></div>
        <div className="flex justify-between font-semibold"><span>{t.doc.grand}</span><span className="num">1,150.00</span></div>
      </div>
    </div>
  );
}
