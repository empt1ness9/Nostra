import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { usePrefs, type Key } from "@/lib/prefs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar } from "@/components/Avatar";
import { CURRENCIES, type Currency } from "@/lib/rules";
import { NostraMark } from "@/components/NostraMark";

const tutorTabs: { to: string; k: Key }[] = [
  { to: "/", k: "home" }, { to: "/schedule", k: "schedule" }, { to: "/students", k: "students" }, { to: "/materials", k: "materials" },
  { to: "/finances", k: "money" }, { to: "/chat", k: "chat" }, { to: "/subscription", k: "subscription" },
];
const familyTabs: { to: string; k: Key }[] = [{ to: "/", k: "home" }, { to: "/schedule", k: "schedule" }, { to: "/materials", k: "materials" }, { to: "/chat", k: "chat" }];

const TIME_ZONES = [
  { id: "Europe/Kaliningrad", label: "Калининград (UTC+2)" }, { id: "Europe/Moscow", label: "Москва (UTC+3)" },
  { id: "Europe/Samara", label: "Самара (UTC+4)" }, { id: "Asia/Yekaterinburg", label: "Екатеринбург (UTC+5)" },
  { id: "Asia/Omsk", label: "Омск (UTC+6)" }, { id: "Asia/Novosibirsk", label: "Новосибирск (UTC+7)" },
  { id: "Asia/Irkutsk", label: "Иркутск (UTC+8)" }, { id: "Asia/Yakutsk", label: "Якутск (UTC+9)" },
  { id: "Asia/Vladivostok", label: "Владивосток (UTC+10)" }, { id: "Asia/Magadan", label: "Магадан (UTC+11)" },
  { id: "Asia/Kamchatka", label: "Камчатка (UTC+12)" }, { id: "Europe/Minsk", label: "Минск (UTC+3)" },
  { id: "Asia/Almaty", label: "Алматы (UTC+5)" }, { id: "Europe/Kyiv", label: "Киев (UTC+2)" },
];

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-lg border border-border bg-background p-1">
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm ${value === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{o.label}</button>
      ))}
    </div>
  );
}

function SettingsMenu() {
  const { theme, setTheme, lang, setLang, currency, setCurrency, timeZone, setTimeZone, t } = usePrefs();
  return (
    <Popover>
      <PopoverTrigger aria-label={t("settings")} title={t("settings")} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">
        <Settings className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-64 gap-4">
        <p className="font-semibold">{t("settings")}</p>
        <div className="grid gap-1.5 text-sm"><span className="text-muted-foreground">{t("theme")}</span>
          <Segmented value={theme} onChange={setTheme} options={[{ v: "dark", label: `🌙 ${t("dark")}` }, { v: "light", label: `☀️ ${t("light")}` }]} /></div>
        <div className="grid gap-1.5 text-sm"><span className="text-muted-foreground">{t("language")}</span>
          <Segmented value={lang} onChange={setLang} options={[{ v: "ru", label: "Русский" }, { v: "en", label: "English" }]} /></div>
        <div className="grid gap-1.5 text-sm"><span className="text-muted-foreground">{t("currency")}</span>
          <select aria-label={t("currency")} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
            {(Object.keys(CURRENCIES) as Currency[]).map((c) => <option key={c} value={c}>{CURRENCIES[c]} {c}</option>)}
          </select></div>
        <div className="grid gap-1.5 text-sm"><span className="text-muted-foreground">{t("timezone")}</span>
          <select aria-label={t("timezone")} value={timeZone ?? ""} onChange={(e) => setTimeZone(e.target.value || null)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
            <option value="">{t("deviceZone")}</option>
            {TIME_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
          </select></div>
      </PopoverContent>
    </Popover>
  );
}

export function AppHeader() {
  const { role, name, signOut } = useAuth();
  const { t } = usePrefs();
  const tabs = role === "tutor" ? tutorTabs : familyTabs;
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-6">
          <Link to="/" className="flex items-center gap-2 justify-self-start font-display text-xl font-bold tracking-tight text-foreground"><NostraMark className="size-6 text-primary" />Nostra</Link>
          <nav className="hidden md:flex">
            <div className="flex gap-1 rounded-xl border border-border bg-card p-1">
              {tabs.map((tab) => (
                <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }}
                  className="rounded-lg px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  activeProps={{ className: "bg-background text-primary" }}>
                  {t(tab.k)}
                </Link>
              ))}
            </div>
          </nav>
          <div className="flex items-center justify-end gap-3">
            <SettingsMenu />
            <Link to={role === "tutor" ? "/profile" : "/"} className="flex items-center gap-3" title="Личный кабинет">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{initials}</span>
              <div className="hidden leading-tight md:block">
                <p className="text-sm font-medium">{name}</p>
                <p className="text-[11px] text-muted-foreground">{role ? t(role) : ""}</p>
              </div>
            </Link>
            <button onClick={signOut} className="text-xs text-muted-foreground hover:text-foreground">Выйти</button>
          </div>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {tabs.map((tab) => (
          <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }}
            className="flex-1 py-3 text-center text-[11px] font-medium text-muted-foreground"
            activeProps={{ className: "text-primary" }}>
            {t(tab.k)}
          </Link>
        ))}
      </nav>
    </>
  );
}
