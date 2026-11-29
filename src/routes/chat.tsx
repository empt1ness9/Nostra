import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Fragment, useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Clock3, CircleAlert, RotateCcw, Send } from "lucide-react";
import { PageTitle, inputCls } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { useAuth } from "@/lib/auth";
import { usePrefs } from "@/lib/prefs";
import { useMessages, useReadMessages, useSendMessage, useStudents, type Message } from "@/lib/data";
import { iso, messageDay, messageStatus, type ChatChannel } from "@/lib/rules";

export const Route = createFileRoute("/chat")({
  head: pageHead("Чат", "Личные переписки репетитора отдельно с учеником и родителем."),
  component: Chat,
});
type Pending = Message & { state: "sending" | "failed" };

function Chat() {
  const { user, role, name } = useAuth();
  const { t, lang } = usePrefs();
  const ru = lang === "ru";
  const { data: students = [] } = useStudents();
  const [sel, setSel] = useState<string | null>(null);
  const [chosenChannel, setChannel] = useState<ChatChannel>("student");
  const channel: ChatChannel = role === "parent" ? "parent" : role === "student" ? "student" : chosenChannel;
  const active = students.find((s) => s.id === sel)?.id ?? students[0]?.id ?? null;
  const selected = students.find((s) => s.id === active);
  const { data: messages = [], isPending, isError } = useMessages(active, channel);
  const send = useSendMessage();
  const { mutateAsync: markRead } = useReadMessages();
  const [pending, setPending] = useState<Pending[]>([]);
  const [text, setText] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const marked = useRef(new Set<string>());
  const scrollState = useRef({ key: "", count: 0 });
  const local = pending.filter((m) => m.student_id === active && m.channel === channel && !messages.some((saved) => saved.id === m.id));
  const displayed = [...messages, ...local];

  useEffect(() => {
    const key = `${active}:${channel}`;
    const node = scroll.current;
    const nearBottom = node ? node.scrollHeight - node.scrollTop - node.clientHeight < 100 : true;
    if (scrollState.current.key !== key || (displayed.length > scrollState.current.count && nearBottom) || local.some((m) => m.state === "sending")) end.current?.scrollIntoView({ block: "end" });
    scrollState.current = { key, count: displayed.length };
  }, [active, channel, displayed.length, local.length]);

  useEffect(() => {
    const root = scroll.current;
    if (!root || channel === "legacy") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const visible = new Set<string>();
    const flush = () => {
      if (document.visibilityState !== "visible") return;
      const ids = [...visible].filter((id) => !marked.current.has(id));
      if (!ids.length) return;
      ids.forEach((id) => marked.current.add(id));
      void markRead(ids).catch(() => ids.forEach((id) => marked.current.delete(id)));
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = entry.target.getAttribute("data-message-id");
        if (id) { if (entry.isIntersecting) visible.add(id); else visible.delete(id); }
      }
      clearTimeout(timer); timer = setTimeout(flush, 350);
    }, { root, threshold: 0.1 });
    root.querySelectorAll("[data-unread='true']").forEach((el) => observer.observe(el));
    document.addEventListener("visibilitychange", flush);
    return () => { observer.disconnect(); clearTimeout(timer); document.removeEventListener("visibilitychange", flush); };
  }, [messages, channel, active, markRead]);

  function submit(body: string, retryId?: string) {
    if (!active || !user || channel === "legacy") return;
    const id = retryId ?? crypto.randomUUID();
    const message: Pending = { id, student_id: active, channel, body, sender_id: user.id, sender_name: name, created_at: new Date().toISOString(), read_at: null, state: "sending" };
    setPending((list) => [...list.filter((m) => m.id !== id), message]);
    send.mutate({ id, studentId: active, channel, body }, {
      onSuccess: () => setPending((list) => list.filter((m) => m.id !== id)),
      onError: () => { setPending((list) => list.map((m) => m.id === id ? { ...m, state: "failed" } : m)); toast.error(ru ? "Не удалось отправить сообщение" : "Message not sent"); },
    });
  }
  if (!students.length) return <main className="mx-auto max-w-[1440px] px-6 py-8"><PageTitle>{t("chat")}</PageTitle><p className="text-muted-foreground">{t(role === "tutor" ? "chatEmptyTutor" : "chatEmptyFamily")}</p></main>;
  const counterpart = channel === "student" ? selected?.student_user_id : selected?.parent_user_id;
  const channelName = channel === "legacy" ? (ru ? "Архив общего чата" : "Shared chat archive") : t(channel);

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-6 md:py-8">
      <PageTitle>{t("chat")}</PageTitle>
      <div className="grid h-[72dvh] min-h-[400px] grid-cols-1 grid-rows-[auto_1fr] overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[240px_1fr] md:grid-rows-1">
        <aside className="flex overflow-x-auto border-b border-border md:block md:overflow-y-auto md:border-b-0 md:border-r">
          {students.map((s) => <Button variant="ghost" key={s.id} onClick={() => { setSel(s.id); setText(""); }} className={`h-auto min-w-[150px] shrink-0 flex-col items-start gap-1 whitespace-normal rounded-none px-4 py-3 text-left md:w-full ${active === s.id ? "bg-secondary" : ""}`}><span className="text-sm font-medium">{s.name}</span><span className="text-xs text-muted-foreground">{s.subject}</span></Button>)}
        </aside>
        <section className="flex min-h-0 min-w-0 flex-col">
          <div className="border-b border-border px-3 py-3 md:px-5">
            {role === "tutor" ? <div className="flex flex-wrap gap-1" role="tablist" aria-label={ru ? "Переписка" : "Conversation"}>{(["student", "parent", "legacy"] as const).map((c) => <Button key={c} role="tab" aria-selected={channel === c} size="sm" variant={channel === c ? "secondary" : "ghost"} onClick={() => { setChannel(c); setText(""); }}>{c === "legacy" ? (ru ? "Архив" : "Archive") : t(c)}</Button>)}</div> : <p className="text-sm font-medium">{t("tutor")} · {selected?.name}</p>}
            <p className="mt-1 text-xs text-muted-foreground">{channelName}{role === "tutor" && channel !== "legacy" && !counterpart ? (ru ? " · ещё не подключён" : " · not connected yet") : ""}</p>
          </div>
          <div ref={scroll} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 md:p-5">
            {isPending && <p className="text-sm text-muted-foreground">{ru ? "Загрузка…" : "Loading…"}</p>}
            {isError && <p className="text-sm text-destructive">{ru ? "Не удалось загрузить переписку" : "Could not load messages"}</p>}
            {!isPending && !isError && !displayed.length && <p className="text-sm text-muted-foreground">{t("noMessages")}</p>}
            {displayed.map((m, i) => {
              const mine = m.sender_id === user?.id;
              const previous = displayed[i - 1];
              const newDay = !previous || iso(new Date(previous.created_at)) !== iso(new Date(m.created_at));
              const state = messageStatus(local.find((p) => p.id === m.id)?.state ?? "sent", m.read_at);
              const label = state === "read" ? (ru ? "Прочитано" : "Read") : state === "sent" ? (ru ? "Отправлено" : "Sent") : state === "sending" ? (ru ? "Отправляется" : "Sending") : (ru ? "Не отправлено" : "Not sent");
              const StatusIcon = state === "read" ? CheckCheck : state === "sent" ? Check : state === "sending" ? Clock3 : CircleAlert;
              return <Fragment key={m.id}>
                {newDay && <div className="flex justify-center py-2"><span className="rounded-full bg-secondary px-3 py-1 text-xs text-muted-foreground">{messageDay(m.created_at, new Date(), lang)}</span></div>}
                <div data-message-id={m.id} data-unread={!mine && !m.read_at && !("state" in m)} className={`w-fit max-w-[88%] rounded-lg px-3 py-2 text-sm md:max-w-[72%] ${mine ? "ml-auto bg-primary text-primary-foreground" : "bg-secondary"}`}>
                  {!mine && <p className="mb-0.5 text-xs font-semibold opacity-70">{m.sender_name}</p>}
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p>
                  <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px]"><span className="opacity-70">{new Date(m.created_at).toLocaleTimeString(ru ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</span>{mine && channel !== "legacy" && <span title={label} aria-label={label}><StatusIcon className="size-3.5" /></span>}{mine && state === "failed" && <Button variant="ghost" size="icon" className="size-6 text-inherit" aria-label={ru ? "Повторить отправку" : "Retry"} title={ru ? "Повторить отправку" : "Retry"} onClick={() => submit(m.body, m.id)}><RotateCcw /></Button>}</div>
                </div>
              </Fragment>;
            })}
            <div ref={end} />
          </div>
          {channel !== "legacy" && <form className="flex gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); const body = text.trim(); if (!body) return; submit(body); setText(""); }}><input aria-label={ru ? "Сообщение" : "Message"} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("message")} className={`${inputCls} min-w-0 flex-1`} /><Button type="submit" size="icon" disabled={!text.trim()} aria-label={t("send")} title={t("send")}><Send /></Button></form>}
        </section>
      </div>
    </main>
  );
}
