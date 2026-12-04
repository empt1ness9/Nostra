import { setDisplaySettings, type Currency } from "@/lib/rules";
import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";
export type Lang = "ru" | "en";
const THEME_KEY = "nostra-theme";
const LANG_KEY = "nostra-lang";
const CUR_KEY = "nostra-currency";
const TZ_KEY = "nostra-timezone";

const dict = {
  home: ["Главная", "Home"], schedule: ["Расписание", "Schedule"], students: ["Ученики", "Students"],
  money: ["Финансы", "Finances"], chat: ["Чат", "Chat"], subscription: ["Подписка", "Subscription"], materials: ["Материалы", "Materials"],
  tutor: ["Репетитор", "Tutor"], student: ["Ученик", "Student"], parent: ["Родитель", "Parent"],
  logout: ["Выйти", "Sign out"], settings: ["Настройки", "Settings"], theme: ["Тема", "Theme"],
  dark: ["Тёмная", "Dark"], light: ["Светлая", "Light"], language: ["Язык", "Language"],
  account: ["Личный кабинет", "My profile"], message: ["Сообщение…", "Message…"], send: ["Отправить", "Send"],
  noMessages: ["Сообщений пока нет.", "No messages yet."], sharedChat: ["Общий чат: репетитор, ученик и родитель", "Shared chat: tutor, student and parent"],
  chatEmptyTutor: ["Добавьте ученика, чтобы начать переписку.", "Add a student to start chatting."],
  chatEmptyFamily: ["Подключитесь к репетитору по коду на главной странице.", "Join your tutor with the code on the home page."],
  avatar: ["Аватар", "Avatar"], pickAvatar: ["Выберите картинку или загрузите своё фото.", "Pick a picture or upload your own photo."],
  uploadPhoto: ["Загрузить фото", "Upload photo"], name: ["Как к вам обращаться", "Your name"], save: ["Сохранить", "Save"],
  saved: ["Сохранено", "Saved"], currency: ["Валюта", "Currency"], timezone: ["Часовой пояс", "Time zone"], deviceZone: ["Как на устройстве", "Device time zone"],
} as const;
export type Key = keyof typeof dict;

interface Prefs { theme: Theme; lang: Lang; currency: Currency; timeZone: string | null; setTheme: (t: Theme) => void; setLang: (l: Lang) => void; setCurrency: (c: Currency) => void; setTimeZone: (z: string | null) => void; t: (k: Key) => string }
const Ctx = createContext<Prefs>({ theme: "dark", lang: "ru", currency: "RUB", timeZone: null, setTheme: () => {}, setLang: () => {}, setCurrency: () => {}, setTimeZone: () => {}, t: (k) => dict[k][0] });
export const usePrefs = () => useContext(Ctx);

/** Runs before paint so a saved light theme doesn't flash dark. */
export const themeBootScript = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeS] = useState<Theme>("dark");
  const [lang, setLangS] = useState<Lang>("ru");
  const [currency, setCurrencyS] = useState<Currency>("RUB");
  const [timeZone, setTimeZoneS] = useState<string | null>(null);
  useEffect(() => {
    const c = localStorage.getItem(CUR_KEY);
    if (c === "USD" || c === "EUR" || c === "KZT" || c === "BYN") setCurrencyS(c);
    const z = localStorage.getItem(TZ_KEY);
    if (z) setTimeZoneS(z);
    if (localStorage.getItem(THEME_KEY) === "light") setThemeS("light");
    if (localStorage.getItem(LANG_KEY) === "en") setLangS("en");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.lang = lang;
  }, [theme, lang]);
  const setTheme = (t: Theme) => { localStorage.setItem(THEME_KEY, t); setThemeS(t); };
  const setLang = (l: Lang) => { localStorage.setItem(LANG_KEY, l); setLangS(l); };
  const setCurrency = (c: Currency) => { localStorage.setItem(CUR_KEY, c); setCurrencyS(c); };
  const setTimeZone = (z: string | null) => { if (z) localStorage.setItem(TZ_KEY, z); else localStorage.removeItem(TZ_KEY); setTimeZoneS(z); };
  setDisplaySettings({ currency, timeZone });
  const t = (k: Key) => dict[k][lang === "en" ? 1 : 0];
  return <Ctx.Provider value={{ theme, lang, currency, timeZone, setTheme, setLang, setCurrency, setTimeZone, t }}><Fragment key={`${currency}-${timeZone ?? ""}`}>{children}</Fragment></Ctx.Provider>;
}
