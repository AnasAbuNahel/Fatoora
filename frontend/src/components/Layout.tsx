import { BarChart3, Building2, FileText, Languages, LogOut, Moon, Package, ReceiptText, Sun, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { usePrefs } from "../lib/prefs";

export function Logo() {
  const { t } = usePrefs();
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <div className="leading-tight">
        <div className="font-semibold">{t.brand}</div>
        <div className="text-[11px] text-muted">{t.tagline}</div>
      </div>
    </div>
  );
}

export function PrefToggles() {
  const { t, theme, toggleLang, toggleTheme } = usePrefs();
  return (
    <div className="flex items-center gap-1">
      <button className="btn-ghost px-2.5" onClick={toggleLang} aria-label="Switch language">
        <Languages className="size-4" /> <span className="text-xs">{t.common.lang}</span>
      </button>
      <button className="btn-ghost px-2.5" onClick={toggleTheme} aria-label={t.common.theme}>
        {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
    </div>
  );
}

export default function Layout() {
  const { t } = usePrefs();
  const { user, logout } = useAuth();
  const links = [
    { to: "/", label: t.nav.dashboard, icon: BarChart3, end: true },
    { to: "/invoices", label: t.nav.invoices, icon: FileText },
    { to: "/customers", label: t.nav.customers, icon: Users },
    { to: "/products", label: t.nav.products, icon: Package },
    { to: "/vat", label: t.nav.vat, icon: ReceiptText },
    { to: "/settings", label: t.nav.settings, icon: Building2 },
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="no-print border-line bg-card lg:sticky lg:top-0 lg:h-dvh lg:border-e">
        <div className="flex items-center justify-between gap-2 p-4 lg:block">
          <Logo />
          <div className="lg:hidden"><PrefToggles /></div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${isActive ? "bg-brand text-brand-ink" : "text-muted hover:bg-paper hover:text-ink"}`
              }
            >
              <Icon className="size-4" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden border-t border-line p-4 lg:absolute lg:inset-x-0 lg:bottom-0 lg:block">
          <PrefToggles />
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
            <span className="truncate" title={user?.email}>{user?.email}</span>
            <button onClick={logout} className="inline-flex items-center gap-1 hover:text-bad"><LogOut className="size-3.5" /> {t.common.signOut}</button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>
    </div>
  );
}
