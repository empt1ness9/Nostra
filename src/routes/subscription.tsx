import { createFileRoute } from "@tanstack/react-router";
import { Card, Eyebrow, PageTitle } from "@/components/ui-bits";
import { pageHead } from "@/lib/head";
import { useStudents } from "@/lib/data";
import { TRIAL_DAYS, subscriptionPrice } from "@/lib/rules";

export const Route = createFileRoute("/subscription")({
  head: pageHead("Подписка", "Тарифы Nostra для репетиторов."),
  component: Subscription,
});

function Subscription() {
  const { data: students = [] } = useStudents();
  const current = subscriptionPrice(students.length);
  return (
    <main className="mx-auto max-w-[1000px] px-6 py-8">
      <PageTitle>Подписка</PageTitle>
      <p className="mb-6 text-muted-foreground">
        Сейчас у вас {students.length} учеников — {current ? `ваш тариф ${current} ₽ в месяц.` : "пользоваться можно бесплатно (до 5 учеников)."}
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="border-primary">
          <Eyebrow>Базовый тариф</Eyebrow>
          <h2 className="mt-2 text-lg font-semibold">От 5 учеников</h2>
          <p className="mt-3 text-4xl font-bold">350 ₽<span className="text-sm font-normal text-muted-foreground"> / месяц</span></p>
          <p className="mt-2 text-sm text-muted-foreground">Пока учеников меньше 5 — бесплатно.</p>
          <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
            <li>Расписание и ученики</li><li>Кабинеты ученика и родителя</li><li>Чат, материалы и финансы</li>
          </ul>
        </Card>
        <Card>
          <Eyebrow>Пробный период</Eyebrow>
          <h2 className="mt-2 text-lg font-semibold">{TRIAL_DAYS} дней бесплатно</h2>
          <p className="mt-3 text-4xl font-bold">0 ₽</p>
          <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
            <li>Все функции без ограничений</li><li>Без привязки карты</li><li>После — базовый тариф, если учеников 5 и больше</li>
          </ul>
        </Card>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Онлайн-оплата подписки скоро появится.</p>
    </main>
  );
}
