import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { usePrefs, type Key } from "@/lib/prefs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar } from "@/components/Avatar";
import logo from "@/assets/nostra-logo.webp.asset.json";

const tutorTabs: { to: string; k: Key }[] = [
  { to: "/", k: "home" }, { to: "/schedule", k: "schedule" }, { to: "/students", k: "students" },
  { to: "/finances", k: "money" }, { to: "/chat", k: "chat" }, { to: "/subscription", k: "subscription" },
];
const familyTabs: { to: string; k: Key }[] = [{ to: "/", k: "home" }, { to: "/schedule", k: "schedule" }, { to: "/chat", k: "chat" }];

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
  const { theme, setTheme, lang, setLang, t } = usePrefs();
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
      </PopoverContent>
    </Popover>
  );
}

export function AppHeader() {
  const { role, name, avatar, signOut } = useAuth();
  const { t } = usePrefs();
  const tabs = role === "tutor" ? tutorTabs : familyTabs;
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto grid h-14 max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-4 px-6">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-foreground">
          <img src={logo.url} alt="" width={32} height={32} className="size-8 rounded-md object-contain" />
          Nostra
        </Link>
        <nav className="flex justify-center">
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
        <div className="flex items-center gap-3">
          <SettingsMenu />
          <Link to="/profile" className="flex items-center gap-3" title={t("account")}>
            <Avatar value={avatar} name={name} />
            <div className="hidden leading-tight md:block">
              <p className="text-sm font-medium">{name}</p>
              <p className="text-[11px] text-muted-foreground">{role ? t(role) : ""}</p>
            </div>
          </Link>
          <button onClick={signOut} className="text-xs text-muted-foreground hover:text-foreground">{t("logout")}</button>
        </div>
      </div>
    </header>
  );
}
