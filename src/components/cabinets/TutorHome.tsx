import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui-bits";
import { useAuth } from "@/lib/auth";
import { priceMap, useLessons, useStudents } from "@/lib/data";
import { debt, fmtDay, parseIso, rub, todayIso } from "@/lib/rules";

type NoteColor = "blue" | "yellow" | "pink" | "green" | "lilac";
type Note = { text: string; color: NoteColor };
const NOTE_COLORS: { id: NoteColor; label: string; swatch: string }[] = [
  { id: "blue", label: "Голубой", swatch: "oklch(0.9 0.05 230)" },
  { id: "yellow", label: "Жёлтый", swatch: "oklch(0.92 0.1 95)" },
  { id: "pink", label: "Розовый", swatch: "oklch(0.88 0.07 5)" },
  { id: "green", label: "Зелёный", swatch: "oklch(0.89 0.07 150)" },
  { id: "lilac", label: "Сиреневый", swatch: "oklch(0.88 0.06 300)" },
];

export function TutorHome() {
  const { data: students = [] } = useStudents();
  const { data: lessons = [] } = useLessons();
  const today = todayIso();
  const price = priceMap(students);
  const nameOf = (id: string) => students.find((s) => s.id === id)?.name ?? "";
  const upcoming = lessons.filter((l) => l.status === "planned" && l.date >= today);
  const next = upcoming[0];
  const todays = lessons.filter((l) => l.date === today);
  const awaiting = lessons.filter((l) => l.status === "done" && l.pay !== "paid" && l.kind !== "parent");
  const [notes, setNotes] = useState<Note[]>([]);
  const [color, setColor] = useState<NoteColor>("blue");
  const [draft, setDraft] = useState("");
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem("nostra-notes-list") ?? "[]"); if (Array.isArray(v)) setNotes(v.map((x): Note => typeof x === "string" ? { text: x, color: "blue" } : x)); } catch { /* ignore broken saved notes */ }
  }, []);
  const saveNotes = (n: Note[]) => { setNotes(n); localStorage.setItem("nostra-notes-list", JSON.stringify(n)); };

  const { name } = useAuth();
  const hour = new Date().getHours();
  const hello = hour < 6 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
  const monthStart = today.slice(0, 7) + "-01";
  const monthLessons = lessons.filter((l) => l.date >= monthStart && l.date <= today && l.kind !== "parent");
  const held = monthLessons.filter((l) => l.status === "done").length;
  const missed = monthLessons.filter((l) => l.status === "missed").length;
  const attendance = held + missed ? Math.round((held / (held + missed)) * 100) : 0;
  const stats = [
    { label: "Учеников", value: String(students.length), to: "/students" },
    { label: "Занятий сегодня", value: String(todays.length), to: "/schedule" },
    { label: "Посещаемость за месяц", value: held + missed ? `${attendance}%` : "—", to: "/students" },
    { label: "Долг за занятия", value: rub(debt(lessons, price)), to: "/finances" },
  ] as const;

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      <section className="home-hero relative overflow-hidden rounded-3xl border border-border p-6 md:p-8">
        <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="min-w-0">
            <p className="text-sm capitalize text-muted-foreground">{parseIso(today).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">{hello}{name ? `, ${name.split(" ")[0]}` : ""}</h1>
            <p className="mt-2 text-muted-foreground">{todays.length ? `Сегодня ${todays.length} ${todays.length === 1 ? "занятие" : todays.length < 5 ? "занятия" : "занятий"} — всё под рукой.` : "Сегодня свободный день — можно спокойно спланировать неделю."}</p>
          </div>
          {next ? (
            <Link to="/schedule" className="group rounded-2xl border border-primary/40 bg-background/60 p-5 backdrop-blur transition hover:border-primary">
              <p className="text-xs uppercase tracking-wider text-primary">Ближайшее занятие</p>
              <p className="mt-1 text-lg font-semibold">{nameOf(next.student_id)}</p>
              <p className="mt-1 text-3xl font-bold">{next.start_time}<span className="ml-2 text-sm font-normal text-muted-foreground">{fmtDay(next.date)}</span></p>
              <p className="mt-1 truncate text-sm text-muted-foreground">{next.title}</p>
            </Link>
          ) : (
            <Link to="/schedule" className="rounded-2xl border border-border bg-background/60 p-5 text-sm hover:border-primary">Запланировать занятие →</Link>
          )}
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((st) => (
          <Link key={st.label} to={st.to} className="rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/60">
            <p className="text-sm text-muted-foreground">{st.label}</p>
            <p className="mt-2 text-2xl font-bold md:text-3xl">{st.value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Расписание на сегодня</h3><Link to="/schedule" className="text-sm text-primary">Всё расписание →</Link></div>
          {todays.length === 0 && <p className="text-sm text-muted-foreground">Сегодня занятий нет.</p>}
          <div className="relative grid gap-3 border-l border-border pl-5">
            {todays.map((l) => (
              <div key={l.id} className="relative rounded-xl bg-background p-4">
                <span className={`absolute -left-[27px] top-5 size-3 rounded-full border-2 border-card ${l.status === "done" ? "bg-success" : l.status === "missed" ? "bg-destructive" : "bg-primary"}`} />
                <p className="text-sm font-semibold text-primary">{l.start_time} – {l.end_time}</p>
                <p className="font-medium">{nameOf(l.student_id)}</p>
                <p className="truncate text-xs text-muted-foreground">{l.title}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="mb-4 flex justify-between"><h3 className="font-semibold">Заметки на сегодня</h3><span className="text-sm text-muted-foreground">Только для вас</span></div>
          <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (!t) return; saveNotes([{ text: t, color }, ...notes]); setDraft(""); }}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Что важно не забыть?" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-hidden focus:border-ring" />
            <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">Добавить</button>
          </form>
          <div className="mb-4 flex items-center gap-2" role="radiogroup" aria-label="Цвет заметки">
            {NOTE_COLORS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={c.label} title={c.label} onClick={() => setColor(c.id)}
                className={`size-6 rounded-full border-2 ${color === c.id ? "border-foreground" : "border-transparent"}`} style={{ background: c.swatch }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-4 p-1">
            {notes.map((n, i) => (
              <div key={`${i}-${n.text}`} data-color={n.color} role="button" tabIndex={0} title="Нажмите, чтобы убрать" onClick={() => saveNotes(notes.filter((_, j) => j !== i))} onKeyDown={(e) => e.key === "Enter" && saveNotes(notes.filter((_, j) => j !== i))} className="sticky-note group relative w-40" style={{ rotate: `${[-3, 2, -1.5, 3, -2][i % 5]}deg` }}>
                <span className="sticky-note-tape" aria-hidden />
                <p className="whitespace-pre-wrap break-words">{n.text}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-semibold">Ближайшие занятия</h3>
          {upcoming.length === 0 && <p className="text-sm text-muted-foreground">Пока ничего не запланировано.</p>}
          {upcoming.slice(0, 6).map((l) => (
            <div key={l.id} className="flex gap-4 border-b border-border py-3 last:border-0">
              <span className="font-semibold text-primary">{l.start_time}</span>
              <div><p className="text-sm font-medium">{nameOf(l.student_id)}{l.kind === "parent" && " · встреча с родителем"}</p><p className="text-xs text-muted-foreground">{l.title} · {fmtDay(l.date)}</p></div>
            </div>
          ))}
        </Card>
        <Card>
          <h3 className="mb-4 font-semibold">Ожидают оплаты</h3>
          {awaiting.length === 0 && <p className="text-sm text-muted-foreground">Все занятия оплачены.</p>}
          {awaiting.map((l) => (
            <div key={l.id} className="flex items-center justify-between border-b border-border py-3 last:border-0">
              <div><p className="text-sm font-medium">{nameOf(l.student_id)}</p><p className="text-xs text-muted-foreground">{l.title} · {fmtDay(l.date)}</p></div>
              <span className="font-semibold">{rub(price(l.student_id))}</span>
            </div>
          ))}
        </Card>
      </div>
    </main>
  );
}
