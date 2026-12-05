import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, File, FileText, FolderOpen, Link2, Plus, Trash2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageTitle, btnGhost, btnPrimary, inputCls } from "@/components/ui-bits";
import { pageHead } from "@/lib/head";
import { openMaterial, useMaterialMutations, useMaterials, useStudents, type Material } from "@/lib/data";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/materials")({
  head: pageHead("Материалы", "Учебные файлы, презентации, записи и полезные ссылки для каждого ученика."),
  component: Materials,
});

const prettySize = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`;

function AddMaterialDialog({ studentId, studentName, onClose }: { studentId: string; studentName: string; onClose: () => void }) {
  const mutations = useMaterialMutations();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"file" | "link">("file");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const pending = mutations.addFile.isPending || mutations.addLink.isPending;
  const done = { onSuccess: () => { toast.success("Материал добавлен"); onClose(); }, onError: (e: Error) => toast.error(e.message) };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (kind === "file") {
      if (!file) { toast.error("Выберите файл"); return; }
      mutations.addFile.mutate({ studentId, file, title: title.trim() }, done);
    } else {
      try { new URL(url); } catch { toast.error("Введите ссылку целиком, начиная с https://"); return; }
      mutations.addLink.mutate({ studentId, url, title: title.trim() }, done);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Материал для {studentName}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
          <button type="button" onClick={() => setKind("file")} className={`rounded-lg px-3 py-2 text-sm ${kind === "file" ? "bg-card font-medium text-primary" : "text-muted-foreground"}`}>Файл</button>
          <button type="button" onClick={() => setKind("link")} className={`rounded-lg px-3 py-2 text-sm ${kind === "link" ? "bg-card font-medium text-primary" : "text-muted-foreground"}`}>Ссылка</button>
        </div>
        <form className="grid gap-4" onSubmit={submit}>
          {kind === "file" ? (
            <button type="button" onClick={() => fileRef.current?.click()} className="grid place-items-center gap-2 rounded-2xl border border-dashed border-primary/50 bg-primary/5 px-4 py-8 text-center hover:bg-primary/10">
              <Upload className="size-7 text-primary" />
              <span className="font-medium">{file ? file.name : "Выбрать файл на устройстве"}</span>
              <span className="text-xs text-muted-foreground">{file ? prettySize(file.size) : "Документ, презентация, аудио, видео или архив"}</span>
            </button>
          ) : <Field label="Ссылка"><input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className={inputCls} /></Field>}
          <input ref={fileRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <Field label="Название (необязательно)"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "file" ? "Например, презентация к уроку" : "Например, тренажёр по грамматике"} className={inputCls} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className={btnGhost} onClick={onClose}>Отмена</button><button disabled={pending} className={btnPrimary}>{pending ? "Загружаем…" : "Добавить"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MaterialCard({ material, canDelete }: { material: Material; canDelete: boolean }) {
  const mutations = useMaterialMutations();
  const [opening, setOpening] = useState(false);
  async function open() {
    setOpening(true);
    try { await openMaterial(material); } catch (e) { toast.error(e instanceof Error ? e.message : "Не удалось открыть материал"); } finally { setOpening(false); }
  }
  return (
    <article className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition hover:border-primary/50">
      <button type="button" onClick={open} disabled={opening} className="flex min-w-0 flex-1 items-center gap-4 text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">{material.kind === "link" ? <Link2 className="size-5" /> : <FileText className="size-5" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{material.title}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{material.kind === "link" ? "Ссылка" : material.size_bytes ? `Файл · ${prettySize(material.size_bytes)}` : "Файл"} · {new Date(material.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</span>
        </span>
        {opening ? <span className="text-xs text-muted-foreground">Открываем…</span> : material.kind === "link" ? <ExternalLink className="size-4 shrink-0 text-muted-foreground" /> : <File className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {canDelete && <button type="button" aria-label={`Удалить ${material.title}`} title="Удалить" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => confirm(`Удалить «${material.title}»?`) && mutations.remove.mutate(material, { onSuccess: () => toast.success("Материал удалён"), onError: (e) => toast.error(e.message) })}><Trash2 className="size-4" /></button>}
    </article>
  );
}

function Materials() {
  const { role } = useAuth();
  const isTutor = role === "tutor";
  const { data: students = [], isLoading: studentsLoading } = useStudents();
  const { data: materials = [], isLoading: materialsLoading } = useMaterials();
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const activeId = selected && students.some((s) => s.id === selected) ? selected : students[0]?.id ?? null;
  const active = students.find((s) => s.id === activeId);
  const list = useMemo(() => materials.filter((m) => m.student_id === activeId), [materials, activeId]);

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 md:px-6">
      <PageTitle right={isTutor && active ? <button className={btnPrimary} onClick={() => setAdding(true)}><Plus className="mr-1 inline size-4" />Материал</button> : undefined}>Материалы</PageTitle>
      <p className="-mt-3 mb-6 max-w-2xl text-muted-foreground">{isTutor ? "Храните записи, презентации и ссылки рядом с каждым учеником. Они сразу появятся в его кабинете." : "Здесь репетитор сохраняет всё, что понадобится для занятий и домашней работы."}</p>
      {studentsLoading ? <p className="text-muted-foreground">Загружаем…</p> : students.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center"><FolderOpen className="mx-auto size-10 text-muted-foreground" /><p className="mt-4 font-semibold">{isTutor ? "Сначала добавьте ученика" : "Кабинет ещё не подключён"}</p><p className="mt-2 text-sm text-muted-foreground">{isTutor ? "После этого здесь появится его личная папка." : "Введите код от репетитора на главной странице."}</p></div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
            {students.map((s) => {
              const count = materials.filter((m) => m.student_id === s.id).length;
              return <button key={s.id} onClick={() => setSelected(s.id)} className={`min-w-48 rounded-2xl border p-4 text-left transition md:min-w-0 ${activeId === s.id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40"}`}><span className="block truncate font-medium">{s.name}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{s.subject || "Без предмета"} · {count}</span></button>;
            })}
          </aside>
          <section className="min-w-0 rounded-3xl border border-border bg-background/50 p-4 md:p-6">
            <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="font-semibold">{active?.name}</h2><p className="mt-1 text-xs text-muted-foreground">{list.length} {list.length === 1 ? "материал" : list.length < 5 ? "материала" : "материалов"}</p></div><FolderOpen className="size-5 text-muted-foreground" /></div>
            {materialsLoading ? <p className="text-sm text-muted-foreground">Загружаем материалы…</p> : list.length === 0 ? <div className="grid place-items-center rounded-2xl border border-dashed border-border px-6 py-14 text-center"><FolderOpen className="size-8 text-muted-foreground" /><p className="mt-3 font-medium">Папка пока пуста</p><p className="mt-1 text-sm text-muted-foreground">{isTutor ? "Добавьте первый файл или полезную ссылку." : "Репетитор ещё ничего не добавил."}</p>{isTutor && <button className={`${btnPrimary} mt-5`} onClick={() => setAdding(true)}>Добавить материал</button>}</div> : <div className="grid gap-3">{list.map((m) => <MaterialCard key={m.id} material={m} canDelete={isTutor} />)}</div>}
          </section>
        </div>
      )}
      {adding && active && <AddMaterialDialog studentId={active.id} studentName={active.name} onClose={() => setAdding(false)} />}
    </main>
  );
}
