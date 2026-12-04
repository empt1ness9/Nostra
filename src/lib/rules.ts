// Progress and money rules. Parent meetings (kind "parent") are free and don't count toward progress.
export type LessonStatus = "planned" | "done" | "missed" | "rescheduled";
export type PayStatus = "paid" | "pending" | "unpaid";

export interface RuleLesson {
  student_id: string;
  status: string;
  pay: string;
  kind: string;
}
export type PriceOf = (studentId: string) => number;

const isLesson = (l: RuleLesson) => l.kind !== "parent";

/** Progress = share of attended lessons among lessons that already happened (done or missed). */
export function attendance(studentId: string, list: RuleLesson[]) {
  const past = list.filter((l) => isLesson(l) && l.student_id === studentId && (l.status === "done" || l.status === "missed"));
  const attended = past.filter((l) => l.status === "done").length;
  return { attended, total: past.length, percent: past.length ? Math.round((attended / past.length) * 100) : 0 };
}

const sum = (list: RuleLesson[], priceOf: PriceOf) => list.reduce((s, l) => s + priceOf(l.student_id), 0);

/** Debt counts only lessons that took place and are not paid; future lessons are excluded. */
export function debt(list: RuleLesson[], priceOf: PriceOf, studentId?: string) {
  return sum(list.filter((l) => isLesson(l) && l.status === "done" && l.pay !== "paid" && (!studentId || l.student_id === studentId)), priceOf);
}
export function pendingSum(list: RuleLesson[], priceOf: PriceOf) {
  return sum(list.filter((l) => isLesson(l) && l.status === "done" && l.pay === "pending"), priceOf);
}
export function paidIncome(list: RuleLesson[], priceOf: PriceOf) {
  return sum(list.filter((l) => isLesson(l) && l.pay === "paid"), priceOf);
}
export function plannedIncome(list: RuleLesson[], priceOf: PriceOf) {
  return sum(list.filter((l) => isLesson(l) && l.status === "planned"), priceOf);
}

// Display settings chosen in the settings menu (set by PrefsProvider). Amounts are shown, not converted.
export const CURRENCIES = { RUB: "₽", USD: "$", EUR: "€", KZT: "₸", BYN: "Br" } as const;
export type Currency = keyof typeof CURRENCIES;
const display: { currency: Currency; timeZone: string | null } = { currency: "RUB", timeZone: null };
export function setDisplaySettings(s: { currency: Currency; timeZone: string | null }) { display.currency = s.currency; display.timeZone = s.timeZone; }
export const rub = (n: number) => {
  const num = n.toLocaleString("ru-RU").replace(/,/g, " ");
  return display.currency === "USD" || display.currency === "EUR" ? `${CURRENCIES[display.currency]}${num}` : `${num} ${CURRENCIES[display.currency]}`;
};
export const minutes = (t: string) => {
  const [h, m] = t.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
};

// Dates as local YYYY-MM-DD strings
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (s: string, n: number) => {
  const d = parseIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const mondayOf = (s: string) => {
  const d = parseIso(s);
  return addDays(s, -((d.getDay() + 6) % 7));
};
/** Today in the chosen time zone (device zone when none is chosen). */
export const todayIso = (now = new Date()) => display.timeZone ? new Intl.DateTimeFormat("en-CA", { timeZone: display.timeZone }).format(now) : iso(now);
export const fmtDay = (s: string) => parseIso(s).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

/** Subscription: 290 ₽/month for up to 10 students, 500 ₽ for more. */
/** Free below 5 students; the base plan is 350 per month from 5 students. New tutors get a free trial first. */
export const subscriptionPrice = (studentCount: number) => (studentCount >= 5 ? 350 : 0);
export const TRIAL_DAYS = 14;

export const topicProgress = (topics: { done: boolean }[]) =>
  topics.length ? Math.round((topics.filter((t) => t.done).length / topics.length) * 100) : 0;

export interface ReportLesson extends RuleLesson { date: string }
/** Monthly report: held/missed/rescheduled lessons in a month and the sum still to pay. Missed lessons are not charged. */
export function monthReport(list: ReportLesson[], studentId: string, month: string, price: number) {
  const inMonth = list.filter((l) => l.student_id === studentId && l.kind !== "parent" && l.date.startsWith(month));
  const held = inMonth.filter((l) => l.status === "done");
  const unpaid = held.filter((l) => l.pay !== "paid");
  return {
    held: held.length,
    missed: inMonth.filter((l) => l.status === "missed").length,
    rescheduled: inMonth.filter((l) => l.status === "rescheduled").length,
    total: held.length * price,
    toPay: unpaid.length * price,
  };
}

/** Lesson end from a start time plus duration in minutes (HH:MM). */
export const plusMinutes = (t: string, add: number) => {
  const m = Math.min(minutes(t) + add, 23 * 60 + 59);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** Move a lesson by whole days and minutes (snapped to 15 min), keeping it inside the 08:00–22:00 grid. */
export function moveLesson(l: { date: string; start_time: string; end_time: string }, dayShift: number, minuteShift: number) {
  const len = minutes(l.end_time) - minutes(l.start_time);
  const snapped = Math.round(minuteShift / 15) * 15;
  const start = Math.max(8 * 60, Math.min(22 * 60 - len, minutes(l.start_time) + snapped));
  return { date: addDays(l.date, dayShift), start_time: hhmm(start), end_time: hhmm(start + len) };
}

export type ChatChannel = "student" | "parent" | "legacy";
export function conversationParticipants(s: { tutor_id: string; student_user_id: string | null; parent_user_id: string | null }, channel: ChatChannel) {
  return channel === "legacy" ? [s.tutor_id] : [s.tutor_id, channel === "student" ? s.student_user_id : s.parent_user_id].filter((id): id is string => id !== null);
}
export function messageStatus(state: "sending" | "failed" | "sent", readAt: string | null) {
  return state === "sent" && readAt ? "read" : state;
}
export function messageDay(timestamp: string, now = new Date(), lang = "ru") {
  const date = new Date(timestamp);
  const day = iso(date);
  if (day === iso(now)) return lang === "ru" ? "Сегодня" : "Today";
  if (day === addDays(iso(now), -1)) return lang === "ru" ? "Вчера" : "Yesterday";
  return date.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}
export function lessonOrigin(l: { date: string; start_time: string; end_time: string; original_date: string | null; original_start_time: string | null; original_end_time: string | null }) {
  return { original_date: l.original_date ?? l.date, original_start_time: l.original_start_time ?? l.start_time, original_end_time: l.original_end_time ?? l.end_time };
}
