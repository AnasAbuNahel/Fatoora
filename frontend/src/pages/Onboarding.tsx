import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Logo, PrefToggles } from "../components/Layout";
import { OrgForm } from "./Settings";
import { api } from "../lib/api";
import { usePrefs } from "../lib/prefs";
import type { Org } from "../lib/types";

export default function Onboarding() {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (org: Partial<Org>) => api<Org>("/org/", { method: "PUT", body: org }),
    onSuccess: (org) => qc.setQueryData(["org"], org),
  });
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between"><Logo /><PrefToggles /></div>
      <div className="card mt-8 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold">{t.onboarding.title}</h1>
        <p className="mt-1 text-sm text-muted">{t.onboarding.lead}</p>
        <OrgForm initial={null} onSubmit={save.mutateAsync} submitLabel={t.onboarding.save} error={save.error} busy={save.isPending} />
      </div>
    </div>
  );
}
