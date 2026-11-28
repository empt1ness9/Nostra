import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";
export type Lang = "ru" | "en";
const THEME_KEY = "nostra-theme";
const LANG_KEY = "nostra-lang";

const dict = {
  home: ["Главная", "Home"], schedule: ["Расписание", "Schedule"], students: ["Ученики", "Students"],
  money: ["Деньги", "Money"], chat: ["Чат", "Chat"], subscription: ["Подписка", "Subscription"],
  tutor: ["Репетитор", "Tutor"], student: ["Ученик", "Student"], parent: ["Родитель", "Parent"],
  logout: ["Выйти", "Sign out"], settings: ["Настройки", "Settings"], theme: ["Тема", "Theme"],
  dark: ["Тёмная", "Dark"], light: ["Светлая", "Light"], language: ["Язык", "Language"],
  account: ["Личный кабинет", "My profile"], message: ["Сообщение…", "Message…"], send: ["Отправить", "Send"],
  noMessages: ["Сообщений пока нет.", "No messages yet."], sharedChat: ["Общий чат: репетитор, ученик и родитель", "Shared chat: tutor, student and parent"],
  chatEmptyTutor: ["Добавьте ученика, чтобы начать переписку.", "Add a student to start chatting."],
  chatEmptyFamily: ["Подключитесь к репетитору по коду на главной странице.", "Join your tutor with the code on the home page."],
  avatar: ["Аватар", "Avatar"], pickAvatar: ["Выберите картинку или загрузите своё фото.", "Pick a picture or upload your own photo."],
  uploadPhoto: ["Загрузить фото", "Upload photo"], name: ["Как к вам обращаться", "Your name"], save: ["Сохранить", "Save"],
  saved: ["Сохранено", "Saved"],
} as const;
export type Key = keyof typeof dict;

interface Prefs { theme: Theme; lang: Lang; setTheme: (t: Theme) => void; setLang: (l: Lang) => void; t: (k: Key) => string }
const Ctx = createContext<Prefs>({ theme: "dark", lang: "ru", setTheme: () => {}, setLang: () => {}, t: (k) => dict[k][0] });
export const usePrefs = () => useContext(Ctx);

/** Runs before paint so a saved light theme doesn't flash dark. */
export const themeBootScript = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeS] = useState<Theme>("dark");
  const [lang, setLangS] = useState<Lang>("ru");
  useEffect(() => {
    if (localStorage.getItem(THEME_KEY) === "light") setThemeS("light");
    if (localStorage.getItem(LANG_KEY) === "en") setLangS("en");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.lang = lang;
  }, [theme, lang]);
  const setTheme = (t: Theme) => { localStorage.setItem(THEME_KEY, t); setThemeS(t); };
  const setLang = (l: Lang) => { localStorage.setItem(LANG_KEY, l); setLangS(l); };
  const t = (k: Key) => dict[k][lang === "en" ? 1 : 0];
  return <Ctx.Provider value={{ theme, lang, setTheme, setLang, t }}>{children}</Ctx.Provider>;
}
