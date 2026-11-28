import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { pageHead } from "@/lib/head";
import { useAuth } from "@/lib/auth";
import { useLessonMutations, useLessons, useStudents, type Lesson } from "@/lib/data";
import { toast } from "sonner";
import { addDays, minutes, moveLesson, mondayOf, parseIso, todayIso } from "@/lib/rules";
import { LessonDialog } from "@/components/LessonDialog";
import { btnGhost, btnPrimary } from "@/components/ui-bits";

export const Route = createFileRoute("/schedule")({
  head: pageHead("Расписание", "Недельное расписание занятий в привычном календарном виде."),
  component: Schedule,
});

const names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const START = 8, END = 22, HOUR = 56;
const colorCls: Record<string, string> = {
  blue: "bg-lesson-blue border-lesson-blue-edge",
  green: "bg-lesson-green border-lesson-green-edge",
  amber: "bg-lesson-amber border-lesson-amber-edge",
};
const statusTag: Record<string, string> = { rescheduled: "Перенос", missed: "Пропуск", done: "Проведено" };

function Schedule() {
  const { role } = useAuth();
  const isTutor = role === "tutor";
  const { data: students = [] } = useStudents();
  const { data: lessons = [] } = useLessons();
  const today = todayIso();
  const [week, setWeek] = useState(() => mondayOf(today));
  const [dlg, setDlg] = useState<{ lesson: Lesson | null; date: string } | null>(null);
  const { add, update } = useLessonMutations();
  const qc = useQueryClient();
  const { user } = useAuth();
  // Drag position lives in a ref and moves the card directly, so the page doesn't re-render on every mouse move.
  const drag = useRef<{ id: string; x: number; y: number; dx: number; dy: number; col: number; el: HTMLElement } | null>(null);
  const [movedId, setMovedId] = useState<string | null>(null);
  const dragMoved = (d: { dx: number; dy: number }) => Math.abs(d.dx) > 4 || Math.abs(d.dy) > 4;
  function onDrop(l: Lesson) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.el.style.transform = ""; d.el.style.zIndex = ""; d.el.classList.remove("ring-2", "ring-primary", "shadow-lg");
    if (!dragMoved(d)) { setDlg({ lesson: l, date: l.date }); return; }
    const next = moveLesson(l, Math.round(d.dx / d.col), (d.dy / HOUR) * 60);
    if (next.date === l.date && next.start_time === l.start_time) return;
    const key = ["lessons", user?.id];
    const prev = qc.getQueryData<Lesson[]>(key);
    qc.setQueryData<Lesson[]>(key, (list) => list?.map((x) => (x.id === l.id ? { ...x, ...next } : x)));
    setMovedId(l.id);
    setTimeout(() => setMovedId((m) => (m === l.id ? null : m)), 3000);
    const dayName = parseIso(next.date).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
    toast.success("Занятие перенесено", { description: `${dayName}, ${next.start_time}–${next.end_time}` });
    update.mutate({ id: l.id, ...next }, { onError: () => { qc.setQueryData(key, prev); toast.error("Не удалось перенести занятие"); } });
  }
  const weekLessons = lessons.filter((l) => l.date >= week && l.date <= addDays(week, 6) && l.status !== "rescheduled");
  function copyWeek() {
    if (!weekLessons.length) { toast("На этой неделе нет занятий"); return; }
    add.mutate(weekLessons.map((l) => ({ student_id: l.student_id, date: addDays(l.date, 7), start_time: l.start_time, end_time: l.end_time, title: l.title, kind: l.kind })),
      { onSuccess: () => { toast.success("Занятия скопированы на следующую неделю"); setWeek(addDays(week, 7)); } });
  }
  function exportIcs() {
    const stamp = (d: string, t: string) => `${d.replace(/-/g, "")}T${t.replace(":", "")}00`;
    const ev = lessons.filter((l) => l.status !== "rescheduled").map((l) => {
      const st = students.find((s) => s.id === l.student_id);
      return ["BEGIN:VEVENT", `UID:${l.id}@nostra`, `DTSTART:${stamp(l.date, l.start_time)}`, `DTEND:${stamp(l.date, l.end_time)}`, `SUMMARY:${st?.name ?? ""} — ${l.kind === "parent" ? "встреча с родителем" : l.title}`, "END:VEVENT"].join("\r\n");
    });
    const blob = new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nostra//RU", ...ev, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "nostra.ics"; a.click();
  }
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const hours = Array.from({ length: END - START }, (_, i) => START + i);
  const fmt = (s: string, o: Intl.DateTimeFormatOptions) => parseIso(s).toLocaleDateString("ru-RU", o);

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-6">
      <div className="mb-4 flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button className={btnGhost} onClick={() => setWeek(addDays(week, -7))} aria-label="Прошлая неделя">‹</button>
          <button className={btnGhost} onClick={() => setWeek(mondayOf(today))}>Сегодня</button>
          <button className={btnGhost} onClick={() => setWeek(addDays(week, 7))} aria-label="Следующая неделя">›</button>
          <h1 className="ml-2 text-2xl font-semibold tracking-tight">{fmt(days[0]!, { day: "numeric", month: "short" })} – {fmt(days[6]!, { day: "numeric", month: "long", year: "numeric" })}</h1>
        </div>
        <div className="flex-wrap items-center gap-4">
          <div className="flex gap-3 text-xs text-muted-foreground">
            <span className="text-success">● Оплачено</span><span className="text-warning">● На проверке</span><span className="text-destructive">● Не оплачено</span>
          </div>
          <button className={btnGhost} onClick={exportIcs} title="Скачать файл для Google Календаря">↓ В Календарь</button>
          {isTutor && <button className={btnGhost} onClick={copyWeek}>⧉ На след. неделю</button>}
          {isTutor && <button className={btnPrimary} onClick={() => setDlg({ lesson: null, date: today })}>+ Занятие</button>}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,1fr)] border-b border-border">
          <div />
          {days.map((d, i) => (
            <div key={d} className="border-l border-border py-3 text-center">
              <p className="text-xs text-muted-foreground">{names[i]}</p>
              <p className={`mx-auto mt-1 grid size-8 place-items-center rounded-lg font-semibold ${d === today ? "bg-primary text-primary-foreground" : ""}`}>{parseIso(d).getDate()}</p>
            </div>
          ))}
        </div>
       <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,1fr)]">
          <div>{hours.map((h) => <div key={h} style={{ height: HOUR }} className="pr-2 pt-1 text-right text-[11px] text-muted-foreground">{`${h}:00`}</div>)}</div>
          {days.map((d) => (
            <div key={d} className="relative border-l border-border">
              {hours.map((h) => (
                <div key={h} style={{ height: HOUR }} className={`border-t border-border/60 ${isTutor ? "cursor-pointer hover:bg-secondary/40" : ""}`}
                  onClick={() => isTutor && setDlg({ lesson: null, date: d })} />
              ))}
              {lessons.filter((l) => l.date === d).map((l) => {
                const st = students.find((s) => s.id === l.student_id);
                const top = ((minutes(l.start_time) - START * 60) / 60) * HOUR;
                const h = ((minutes(l.end_time) - minutes(l.start_time)) / 60) * HOUR;
                const dot = l.pay === "paid" ? "bg-success" : l.pay === "pending" ? "bg-warning" : "bg-destructive";
                return (
                  <button key={l.id} type="button"
                    style={{ top, height: h }}
                    onPointerDown={(e) => { if (!isTutor) return; const el = e.currentTarget; el.setPointerCapture(e.pointerId); drag.current = { id: l.id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, col: el.parentElement?.getBoundingClientRect().width ?? 1, el }; }}
                    onPointerMove={(e) => { const d = drag.current; if (!d || d.id !== l.id) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; d.el.style.transform = `translate(${d.dx}px, ${d.dy}px)`; d.el.style.zIndex = "10"; if (dragMoved(d)) d.el.classList.add("ring-2", "ring-primary", "shadow-lg"); }}
                    onPointerUp={() => drag.current?.id === l.id && onDrop(l)}
                    onPointerCancel={() => { const d = drag.current; if (d) { d.el.style.transform = ""; d.el.style.zIndex = ""; } drag.current = null; }}
                    className={`absolute inset-x-1 touch-none overflow-hidden rounded-lg border-l-4 p-2 text-left text-xs ${isTutor ? "cursor-grab active:cursor-grabbing" : ""} ${movedId === l.id ? "ring-2 ring-success" : ""} ${colorCls[st?.color ?? "blue"]} ${l.status === "rescheduled" || l.status === "missed" ? "opacity-60" : ""}`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-muted-foreground">{l.start_time}–{l.end_time}</span>
                      <span className="flex items-center gap-1">
                        {movedId === l.id && <span className="rounded bg-success px-1 text-[10px] font-semibold text-background">✓ Перенесено</span>}
                        {statusTag[l.status] && <span className="rounded bg-background/50 px-1 text-[10px] text-warning">{statusTag[l.status]}</span>}
                        {l.kind !== "parent" && <span className={`size-2 rounded-full ${dot}`} />}
                      </span>
                    </div>
                    <p className="font-semibold">{st?.name}</p>
                    <p className="truncate text-muted-foreground">{l.kind === "parent" ? "Час с родителем" : l.title}</p>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {dlg && <LessonDialog key={dlg.lesson?.id ?? dlg.date} open onClose={() => setDlg(null)} students={students} lesson={dlg.lesson} date={dlg.date} />}
    </main>
  );
}
