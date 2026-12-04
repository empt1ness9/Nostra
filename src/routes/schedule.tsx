import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { pageHead } from "@/lib/head";
import { useAuth } from "@/lib/auth";
import { useLessonMutations, useLessons, useStudents, type Lesson } from "@/lib/data";
import { toast } from "sonner";
import { addDays, minutes, moveLesson, lessonOrigin, mondayOf, parseIso, todayIso } from "@/lib/rules";
import { MoveHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  const drag = useRef<{ id: string; x: number; y: number; dx: number; dy: number; col: number; el: HTMLElement; ghost: HTMLElement | null } | null>(null);
  const [movedId, setMovedId] = useState<string | null>(null);
  const dragMoved = (d: { dx: number; dy: number }) => Math.abs(d.dx) > 4 || Math.abs(d.dy) > 4;
  function onDrop(l: Lesson) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.ghost?.remove();
    d.el.style.transform = ""; d.el.style.zIndex = ""; d.el.classList.remove("ring-2", "ring-primary", "shadow-lg");
    if (!dragMoved(d)) { setDlg({ lesson: l, date: l.date }); return; }
    const next = moveLesson(l, Math.round(d.dx / d.col), (d.dy / HOUR) * 60);
    if (next.date === l.date && next.start_time === l.start_time) return;
    const key = ["lessons", user?.id];
    const prev = qc.getQueryData<Lesson[]>(key);
    qc.setQueryData<Lesson[]>(key, (list) => list?.map((x) => (x.id === l.id ? { ...x, ...lessonOrigin(l), ...next } : x)));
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
  const relocated = lessons.filter((l) => l.original_date && l.original_start_time && (l.original_date !== l.date || l.original_start_time !== l.start_time));
  const fmt = (s: string, o: Intl.DateTimeFormatOptions) => parseIso(s).toLocaleDateString("ru-RU", o);

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-6">
      <div className="mb-4 flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button className={btnGhost} onClick={() => setWeek(addDays(week, -7))} aria-label="Прошлая неделя">‹</button>
          <button className={btnGhost} onClick={() => setWeek(mondayOf(today))}>Сегодня</button>
          <button className={btnGhost} onClick={() => setWeek(addDays(week, 7))} aria-label="Следующая неделя">›</button>
          <h1 className="ml-2 text-2xl font-semibold">{fmt(week, { day: "numeric", month: "short" })} – {fmt(addDays(week, 6), { day: "numeric", month: "long", year: "numeric" })}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className={btnGhost} onClick={exportIcs} title="Скачать файл для Google Календаря">↓ В Календарь</button>
          {isTutor && <button className={btnGhost} onClick={copyWeek}>⧉ На след. неделю</button>}
          {isTutor && <button className={btnPrimary} onClick={() => setDlg({ lesson: null, date: today })}>+ Занятие</button>}
          <div className="flex gap-3 text-xs text-muted-foreground">
            <span className="text-success">● Оплачено</span><span className="text-warning">● На проверке</span><span className="text-destructive">● Не оплачено</span>
          </div>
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
       <div className="relative grid min-w-[760px] grid-cols-[56px_repeat(7,1fr)]">
          <svg aria-hidden className="pointer-events-none absolute left-14 top-0 z-[3] h-full w-[calc(100%-56px)] overflow-visible text-primary" >
            <defs><marker id="move-arrow-end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></marker></defs>
            {relocated.map((l) => {
              if (!l.original_date || !l.original_start_time || !l.original_end_time) return null;
              const from = days.indexOf(l.original_date), to = days.indexOf(l.date);
              if (from < 0 || to < 0) return null;
              const y1 = ((minutes(l.original_start_time) + minutes(l.original_end_time)) / 2 - START * 60) / 60 * HOUR;
              const y2 = ((minutes(l.start_time) + minutes(l.end_time)) / 2 - START * 60) / 60 * HOUR;
              const pct = (c: number) => `${(c / 7) * 100}%`;
              const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.25, strokeDasharray: "3 3", strokeLinecap: "round" as const, markerStart: "url(#move-arrow-end)", markerEnd: "url(#move-arrow-end)", opacity: 0.8 };
              // Same day: a thin bracket in the gap on the column's right edge, so it never covers the cards.
              if (from === to) return <svg key={l.id} x={pct(from + 1)} y={0} overflow="visible"><path d={`M -4 ${y1} H -1.5 V ${y2} H -4`} {...common} /></svg>;
              // Other day: connect the facing edges of the two columns through the gap between cards.
              return to > from
                ? <line key={l.id} x1={pct(from + 1)} y1={y1} x2={pct(to)} y2={y2} {...common} />
                : <line key={l.id} x1={pct(from)} y1={y1} x2={pct(to + 1)} y2={y2} {...common} />;
            })}
          </svg>
          <div>{hours.map((h) => <div key={h} style={{ height: HOUR }} className="pr-2 pt-1 text-right text-[11px] text-muted-foreground">{`${h}:00`}</div>)}</div>
          {days.map((d) => (
            <div key={d} className="relative border-l border-border">
              {hours.map((h) => (
                <div key={h} style={{ height: HOUR }} className={`border-t border-border/60 ${isTutor ? "cursor-pointer hover:bg-secondary/40" : ""}`}
                  onClick={() => isTutor && setDlg({ lesson: null, date: d })} />
              ))}
              {relocated.filter((l) => l.original_date === d).map((l) => {
                if (!l.original_start_time || !l.original_end_time) return null;
                const st = students.find((s) => s.id === l.student_id);
                return <div key={`origin-${l.id}`} aria-label={`Исходное время: ${st?.name}, ${l.original_start_time}`} title={`Было: ${fmt(d, { day: "numeric", month: "long" })}, ${l.original_start_time}–${l.original_end_time}. Теперь: ${fmt(l.date, { day: "numeric", month: "long" })}, ${l.start_time}–${l.end_time}`} className={`pointer-events-none absolute inset-x-1 overflow-hidden rounded-lg border border-dashed p-2 text-xs opacity-45 ${colorCls[st?.color ?? "blue"]}`} style={{ top: (minutes(l.original_start_time) - START * 60) / 60 * HOUR, height: (minutes(l.original_end_time) - minutes(l.original_start_time)) / 60 * HOUR }}><p>{l.original_start_time}–{l.original_end_time}</p><p className="truncate font-semibold">{st?.name}</p><p>Исходное время</p></div>;
              })}
              {lessons.filter((l) => l.date === d).map((l) => {
                const st = students.find((s) => s.id === l.student_id);
                const top = ((minutes(l.start_time) - START * 60) / 60) * HOUR;
                const h = ((minutes(l.end_time) - minutes(l.start_time)) / 60) * HOUR;
                const dot = l.pay === "paid" ? "bg-success" : l.pay === "pending" ? "bg-warning" : "bg-destructive";
                return (
                  <Button variant="ghost" key={l.id} type="button" aria-label={`${st?.name}: ${l.start_time}–${l.end_time}`}
                    style={{ top, height: h }}
                    onPointerDown={(e) => { if (!isTutor) return; const el = e.currentTarget; el.setPointerCapture(e.pointerId); drag.current = { id: l.id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, col: el.parentElement?.getBoundingClientRect().width ?? 1, el, ghost: null }; }}
                    onPointerMove={(e) => { const d = drag.current; if (!d || d.id !== l.id) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; d.el.style.transform = `translate(${d.dx}px, ${d.dy}px)`; d.el.style.zIndex = "10"; if (dragMoved(d)) { if (!d.ghost) { const ghost = d.el.cloneNode(true) as HTMLElement; ghost.removeAttribute("aria-label"); ghost.setAttribute("aria-hidden", "true"); ghost.style.transform = ""; ghost.style.zIndex = "0"; ghost.style.pointerEvents = "none"; ghost.classList.add("opacity-30", "border-dashed"); d.el.parentElement?.appendChild(ghost); d.ghost = ghost; } d.el.classList.add("ring-2", "ring-primary", "shadow-lg"); } }}
                    onPointerUp={() => drag.current?.id === l.id && onDrop(l)}
                    onPointerCancel={() => { const d = drag.current; if (d) { d.ghost?.remove(); d.el.style.transform = ""; d.el.style.zIndex = ""; d.el.classList.remove("ring-2", "ring-primary", "shadow-lg"); } drag.current = null; }}
                    className={`absolute inset-x-1 z-[2] block touch-none overflow-hidden whitespace-normal lesson-card rounded-xl border border-l-[3px] px-2.5 py-2 text-left text-xs ${isTutor ? "cursor-grab active:cursor-grabbing" : ""} ${movedId === l.id ? "ring-2 ring-success" : ""} ${colorCls[st?.color ?? "blue"]} ${l.status === "rescheduled" || l.status === "missed" ? "opacity-60" : ""}`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-medium tabular-nums opacity-80">{l.start_time}–{l.end_time}</span>
                      <span className="flex items-center gap-1">
                        {movedId === l.id && <span className="rounded bg-success px-1 text-[10px] font-semibold text-background">✓ Перенесено</span>}
                        {statusTag[l.status] && <span className="rounded bg-background/50 px-1 text-[10px] text-warning">{statusTag[l.status]}</span>}
                        {l.kind !== "parent" && <span className={`size-2 rounded-full ${dot}`} />}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[13px] font-semibold leading-tight">{st?.name}</p>
                    <p className="truncate text-muted-foreground">{l.kind === "parent" ? "Час с родителем" : l.title}</p>
                    {l.original_date && l.original_start_time && (l.original_date !== l.date || l.original_start_time !== l.start_time) && <span className="flex items-center gap-1 text-[10px] text-primary" title={`Перенесено с ${fmt(l.original_date, { day: "numeric", month: "short" })}, ${l.original_start_time}`}><MoveHorizontal className="size-3 shrink-0" /><span className="truncate">{fmt(l.original_date, { day: "numeric", month: "short" })}, {l.original_start_time} → {l.start_time}</span></span>}
                  </Button>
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
