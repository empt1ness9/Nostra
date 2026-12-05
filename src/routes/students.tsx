import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Check, Copy, Pencil, Plus, Search, UserRound, UsersRound, WalletCards } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageTitle, btnGhost, btnPrimary, inputCls } from "@/components/ui-bits";
import { pageHead } from "@/lib/head";
import { priceMap, useLessons, useStudentMutations, useStudents, type Student } from "@/lib/data";
import { attendance, debt, fmtDay, rub, todayIso } from "@/lib/rules";

export const Route = createFileRoute("/students")({
  head: pageHead("Ученики", "Ученики, посещаемость, оплата и ближайшие занятия."),
  component: Students,
});

const dot: Record<string, string> = { blue: "bg-lesson-blue-edge", green: "bg-lesson-green-edge", amber: "bg-lesson-amber-edge" };
const avatar: Record<string, string> = { blue: "bg-lesson-blue text-lesson-blue-edge", green: "bg-lesson-green text-lesson-green-edge", amber: "bg-lesson-amber text-lesson-amber-edge" };
const colors = ["blue", "green", "amber"];
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

function StudentDialog({ student, count, onClose }: { student: Student | null; count: number; onClose: () => void }) {
  const m = useStudentMutations();
  const [f, setF] = useState({
    name: student?.name ?? "", subject: student?.subject ?? "", price: student?.price ?? 1500,
    phone: student?.phone ?? "", parent_phone: student?.parent_phone ?? "", pay_scheme: student?.pay_scheme ?? "per_lesson", color: student?.color ?? colors[count % 3]!,
  });
  const done = { onSuccess: () => { toast.success("Сохранено"); onClose(); }, onError: (e: Error) => toast.error(e.message) };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{student ? "Карточка ученика" : "Новый ученик"}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (student) m.update.mutate({ id: student.id, ...f }, done); else m.add.mutate(f, done); }}>
          <Field label="Имя и фамилия"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Предмет"><input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} className={inputCls} /></Field>
            <Field label="Цена урока"><input type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} className={inputCls} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Телефон ученика"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={inputCls} /></Field>
            <Field label="Телефон родителя"><input value={f.parent_phone} onChange={(e) => setF({ ...f, parent_phone: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Схема оплаты (пропуски не оплачиваются)"><select value={f.pay_scheme} onChange={(e) => setF({ ...f, pay_scheme: e.target.value })} className={inputCls}><option value="per_lesson">За каждое занятие</option><option value="monthly">В конце месяца</option></select></Field>
          <Field label="Цвет в расписании"><div className="flex gap-2">{colors.map((c) => <button type="button" key={c} onClick={() => setF({ ...f, color: c })} className={`size-7 rounded-full ${dot[c]} ${f.color === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} aria-label={c} />)}</div></Field>
          <div className="mt-2 flex justify-between gap-3">
            {student ? <button type="button" className="text-sm text-destructive" onClick={() => confirm("Удалить ученика, все его занятия и материалы?") && m.remove.mutate(student.id, done)}>Удалить</button> : <span />}
            <div className="flex gap-2"><button type="button" className={btnGhost} onClick={onClose}>Отмена</button><button className={btnPrimary}>Сохранить</button></div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StudentCard({ student, lessons, price, onEdit }: { student: Student; lessons: ReturnType<typeof useLessons>["data"]; price: (id: string) => number; onEdit: () => void }) {
  const own = (lessons ?? []).filter((l) => l.student_id === student.id);
  const a = attendance(student.id, own);
  const next = own.filter((l) => l.status === "planned" && l.date >= todayIso()).sort((x, y) => `${x.date}${x.start_time}`.localeCompare(`${y.date}${y.start_time}`))[0];
  const owed = debt(own, price, student.id);
  const [copied, setCopied] = useState(false);
  async function copyCode() {
    try { await navigator.clipboard.writeText(student.invite_code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast.error("Не удалось скопировать код"); }
  }
  return (
    <article className="overflow-hidden rounded-3xl border border-border bg-card transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
      <div className="flex items-start gap-4 p-5 pb-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-bold ${avatar[student.color] ?? avatar["blue"]}`}>{initials(student.name)}</span>
        <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-semibold">{student.name}</h2><p className="mt-1 truncate text-sm text-muted-foreground">{student.subject || "Предмет не указан"} · {rub(student.price)} / урок</p><div className="mt-2 flex flex-wrap gap-2 text-[11px]"><span className="rounded-full bg-background px-2 py-1 text-muted-foreground">{student.pay_scheme === "monthly" ? "Оплата раз в месяц" : "Оплата за занятие"}</span>{student.phone && <a href={`tel:${student.phone}`} className="rounded-full bg-background px-2 py-1 text-muted-foreground hover:text-foreground">{student.phone}</a>}</div></div>
        <button onClick={onEdit} aria-label={`Изменить ${student.name}`} title="Изменить" className="grid size-9 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="size-4" /></button>
      </div>
      <div className="grid grid-cols-3 border-y border-border bg-background/50">
        <div className="p-4"><p className="text-xs text-muted-foreground">Посещаемость</p><p className="mt-1 text-xl font-bold">{a.percent}%</p><p className="mt-1 text-[11px] text-muted-foreground">{a.attended} из {a.total}</p></div>
        <div className="border-x border-border p-4"><p className="text-xs text-muted-foreground">К оплате</p><p className={`mt-1 truncate text-xl font-bold ${owed ? "text-warning" : "text-success"}`}>{rub(owed)}</p><p className="mt-1 text-[11px] text-muted-foreground">{owed ? "Есть долг" : "Всё оплачено"}</p></div>
        <div className="p-4"><p className="text-xs text-muted-foreground">Занятий</p><p className="mt-1 text-xl font-bold">{own.filter((l) => l.kind !== "parent").length}</p><p className="mt-1 text-[11px] text-muted-foreground">за всё время</p></div>
      </div>
      <div className="p-5">
        <div className="flex min-h-12 items-center gap-3 rounded-xl bg-background px-3 py-2"><CalendarDays className="size-4 shrink-0 text-primary" />{next ? <div className="min-w-0"><p className="text-xs text-muted-foreground">Ближайшее занятие</p><p className="truncate text-sm font-medium">{fmtDay(next.date)}, {next.start_time} · {next.kind === "parent" ? "встреча с родителем" : next.title}</p></div> : <p className="text-sm text-muted-foreground">Нет запланированных занятий</p>}</div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-dashed border-border px-3 py-2.5"><div><p className="text-[11px] text-muted-foreground">Код для ученика и родителя</p><p className="font-mono text-sm font-semibold tracking-wider">{student.invite_code}</p></div><button onClick={copyCode} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground" title="Скопировать код">{copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}</button></div>
        <div className="mt-3 flex gap-4 text-xs"><span className={student.student_user_id ? "text-success" : "text-muted-foreground"}>{student.student_user_id ? "✓" : "○"} Ученик</span><span className={student.parent_user_id ? "text-success" : "text-muted-foreground"}>{student.parent_user_id ? "✓" : "○"} Родитель</span></div>
      </div>
    </article>
  );
}

function Students() {
  const { data: students = [] } = useStudents();
  const { data: lessons = [] } = useLessons();
  const price = priceMap(students);
  const [edit, setEdit] = useState<Student | null | "new">(null);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => students.filter((s) => `${s.name} ${s.subject} ${s.phone}`.toLowerCase().includes(query.trim().toLowerCase())), [students, query]);
  const totalDebt = debt(lessons, price);
  const connected = students.filter((s) => s.student_user_id || s.parent_user_id).length;
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 md:px-6">
      <PageTitle right={<button className={btnPrimary} onClick={() => setEdit("new")}><Plus className="mr-1 inline size-4" />Ученик</button>}>Ученики</PageTitle>
      <section className="mb-6 grid gap-4 rounded-3xl border border-border bg-card p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-6">
        <div><p className="text-sm text-muted-foreground">Ваша учебная группа</p><p className="mt-1 text-2xl font-bold">{students.length ? `${students.length} ${students.length === 1 ? "ученик" : students.length < 5 ? "ученика" : "учеников"} — вся информация под рукой` : "Добавьте первого ученика"}</p></div>
        <div className="grid grid-cols-3 gap-5 md:gap-8"><div><UsersRound className="mb-1 size-4 text-primary" /><p className="font-semibold">{students.length}</p><p className="text-xs text-muted-foreground">всего</p></div><div><UserRound className="mb-1 size-4 text-primary" /><p className="font-semibold">{connected}</p><p className="text-xs text-muted-foreground">подключены</p></div><div><WalletCards className="mb-1 size-4 text-primary" /><p className="font-semibold">{rub(totalDebt)}</p><p className="text-xs text-muted-foreground">к оплате</p></div></div>
      </section>
      {students.length > 0 && <label className="relative mb-5 block max-w-md"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти по имени, предмету или телефону" className={`${inputCls} pl-10`} /></label>}
      {students.length === 0 ? <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center"><UsersRound className="mx-auto size-10 text-muted-foreground" /><p className="mt-4 text-lg font-semibold">Здесь появятся ваши ученики</p><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Добавьте ученика, чтобы ставить занятия, хранить материалы и следить за оплатой.</p><button className={`${btnPrimary} mt-5`} onClick={() => setEdit("new")}>Добавить первого</button></div> : filtered.length === 0 ? <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">Никого не нашли. Попробуйте изменить запрос.</p> : <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">{filtered.map((s) => <StudentCard key={s.id} student={s} lessons={lessons} price={price} onEdit={() => setEdit(s)} />)}</div>}
      {edit && <StudentDialog student={edit === "new" ? null : edit} count={students.length} onClose={() => setEdit(null)} />}
    </main>
  );
}
