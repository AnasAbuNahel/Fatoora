import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { usePrefs } from "../lib/prefs";
import { money } from "../lib/format";
import type { InvoiceKind, InvoiceStatus } from "../lib/types";

export function Spinner({ label }: { label?: string }) {
  const { t } = usePrefs();
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted" role="status">
      <Loader2 className="size-4 animate-spin" /> {label ?? t.common.loading}
    </div>
  );
}

export function Money({ value, className = "" }: { value: string | number; className?: string }) {
  const { lang } = usePrefs();
  return <span className={`num ${className}`}>{money(value, lang)}</span>;
}

const STATUS_STYLE: Record<InvoiceStatus, string> = {
  draft: "bg-warn/10 text-warn ring-warn/30",
  issued: "bg-accent/10 text-accent ring-accent/30",
  paid: "bg-ok/10 text-ok ring-ok/30",
};

export function StatusBadge({ status, kind }: { status: InvoiceStatus; kind?: InvoiceKind }) {
  const { t } = usePrefs();
  const credit = kind === "credit" && status !== "draft";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${credit ? "bg-bad/10 text-bad ring-bad/30" : STATUS_STYLE[status]}`}>
      {credit ? t.inv.kinds.credit : t.inv.statuses[status]}
    </span>
  );
}

export function PageHeader({ title, lead, actions }: { title: string; lead?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {lead && <p className="mt-1 max-w-2xl text-sm text-muted">{lead}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const { t } = usePrefs();
  if (!error) return null;
  return (
    <p role="alert" className="rounded-xl border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
      {error instanceof Error ? error.message : t.common.error}
    </p>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
