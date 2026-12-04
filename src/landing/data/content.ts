import type { LucideIcon } from 'lucide-react';
import {
  CalendarClock,
  NotebookPen,
  TrendingUp,
  MessageCircleHeart,
  HeartHandshake,
  CreditCard,
} from 'lucide-react';
import {
  SHOWCASE_HOME_SRC,
  SHOWCASE_MONEY_SRC,
  SHOWCASE_SCHEDULE_SRC,
} from '@/data/showcaseImages';

export const APP_URL = 'https://nostrasixseven.lovable.app';

export type Lang = 'ru' | 'en';

export interface FeatureSlide {
  Icon: LucideIcon;
  title: string;
  text: string;
}

export interface ShowcaseTab {
  tab: string;
  src: string;
  alt: string;
  text: string;
}

export interface AboutHighlight {
  title: string;
  text: string;
}

export interface PricingPlan {
  title: string;
  price: number;
  currency: string;
  period: string;
  features: string[];
}

export interface RoadmapItem {
  title: string;
  badge: string;
  description: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface LocalizedContent {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    homeAria: string;
    navAria: string;
    about: string;
    features: string;
    faq: string;
    login: string;
    signin: string;
    langAria: string;
  };
  hero: {
    titleLine1: string;
    titleLine2: string;
    slogan: string;
    marqueeAria: string;
  };
  features: FeatureSlide[];
  about: {
    title: string;
    lead: string;
    body: string;
    highlights: AboutHighlight[];
  };
  showcase: {
    title: string;
    tablistAria: string;
    tabs: ShowcaseTab[];
  };
  trial: {
    title: string;
    lead: string;
    highlights: { title: string; text: string }[];
    cta: string;
  };
  pricing: {
    title: string;
    lead: string;
    plans: PricingPlan[];
    note: string;
    cta: string;
  };
  roadmap: {
    title: string;
    items: RoadmapItem[];
  };
  faq: {
    title: string;
    items: FaqItem[];
  };
  footer: {
    homeAria: string;
    navAria: string;
    about: string;
    features: string;
    faq: string;
    help: string;
  };
}

export const CONTENT: Record<Lang, LocalizedContent> = {
  ru: {
    meta: {
      title: 'Nostra — платформа для репетиторов',
      description:
        'Космическая платформа для репетиторов: расписание, учёт уроков, финансы, чаты и кабинеты ученика и родителя.',
    },
    nav: {
      homeAria: 'Nostra — на главную',
      navAria: 'Разделы',
      about: 'О сервисе',
      features: 'Функции',
      faq: 'FAQ',
      login: 'Войти',
      signin: 'Регистрация',
      langAria: 'Выбор языка',
    },
    hero: {
      titleLine1: 'Nostra — уникальная платформа ',
      titleLine2: 'для репетиторов',
      slogan: 'Выведите образование на новый уровень',
      marqueeAria: 'Возможности Nostra',
    },
    features: [
      {
        Icon: CalendarClock,
        title: 'Расписание',
        text: 'Недельный календарь: перенос, пропуск, повтор каждую неделю и выгрузка в календарь.',
      },
      {
        Icon: TrendingUp,
        title: 'Ученики и прогресс',
        text: 'Посещаемость и освоение программы по темам для каждого ученика.',
      },
      {
        Icon: CreditCard,
        title: 'Финансы',
        text: 'Получено, долг за проведённые уроки, оплаты на проверке и плановый доход.',
      },
      {
        Icon: HeartHandshake,
        title: 'Кабинет родителя',
        text: 'Подключение по коду, реквизиты для оплаты, прогресс ребёнка и отметка об оплате.',
      },
      {
        Icon: MessageCircleHeart,
        title: 'Раздельные чаты',
        text: 'Отдельная переписка с учеником и с родителем со статусами «отправлено» и «прочитано».',
      },
      {
        Icon: NotebookPen,
        title: 'Месячный отчёт',
        text: 'Занятия, пропуски, переносы и сумма к оплате готовы к отправке родителю.',
      },
    ],
    about: {
      title: 'О платформе Nostra',
      lead: 'Единое пространство в браузере для спокойной и системной работы репетитора — без таблиц и путаницы в чатах.',
      body: 'Репетитор управляет расписанием, темами и финансами, ученик видит свои уроки и прогресс, а родитель подключается по коду.',
      highlights: [
        {
          title: 'Старт за минуту',
          text: 'Работает в браузере — без скачивания и сложной настройки.',
        },
        {
          title: 'Прозрачные оплаты',
          text: 'Долг и доход считаются только за проведённые занятия.',
        },
      ],
    },
    showcase: {
      title: 'Как выглядит приложение',
      tablistAria: 'Экраны приложения',
      tabs: [
        {
          tab: 'Главная',
          src: SHOWCASE_HOME_SRC,
          alt: 'Главная страница кабинета репетитора Nostra',
          text: 'Главная: число учеников, ближайшее занятие, долг по проведённым урокам, расписание и заметки на сегодня.',
        },
        {
          tab: 'Расписание',
          src: SHOWCASE_SCHEDULE_SRC,
          alt: 'Недельное расписание в Nostra',
          text: 'Недельный календарь. Цвет занятия показывает оплату: оплачено, на проверке, не оплачено. Перенесённые занятия отмечены стрелкой.',
        },
        {
          tab: 'Финансы',
          src: SHOWCASE_MONEY_SRC,
          alt: 'Финансы и отчёты в Nostra',
          text: 'Финансы и отчёты: получено, долг за проведённые уроки, оплаты на проверке, плановый доход и месячный отчёт для отправки.',
        },
      ],
    },
    trial: {
      title: 'Пробная подписка на 14 дней бесплатно',
      lead: 'Попробуйте Nostra без оплаты и посмотрите, как она работает с вашими учениками.',
      highlights: [
        {
          title: 'Расписание, ученики и финансы',
          text: 'Всё, что входит в тариф, доступно с первого дня.',
        },
        {
          title: 'Кабинеты ученика и родителя',
          text: 'Подключите родителя по коду и покажите прогресс ученика.',
        },
      ],
      cta: 'Начать пробный период',
    },
    pricing: {
      title: 'Тарифы',
      lead: 'Подписку оплачивает репетитор. Кабинеты ученика и родителя входят в тариф.',
      plans: [
        {
          title: 'От 5 учеников',
          price: 350,
          currency: '₽',
          period: ' / месяц',
          features: ['Расписание и ученики', 'Кабинеты ученика и родителя', 'Чат и финансы'],
        },
        {
          title: 'Пробный период',
          price: 0,
          currency: '₽',
          period: ' / 14 дней',
          features: ['Все функции без ограничений', 'Без привязки карты', 'До 5 учеников — бесплатно всегда'],
        },
      ],
      note: 'Пока учеников меньше 5, Nostra бесплатна. Онлайн-оплата подписки скоро появится.',
      cta: 'Открыть Nostra',
    },
    roadmap: {
      title: 'Что дальше',
      items: [
        {
          title: 'Онлайн-оплата подписки',
          badge: 'скоро',
          description: 'Оплачивать тариф можно будет прямо в приложении.',
        },
        {
          title: 'Уведомления в Telegram',
          badge: 'скоро',
          description: 'Напоминания о занятиях и оплатах придут в мессенджер.',
        },
        {
          title: 'Английский язык',
          badge: 'в работе',
          description:
            'Меню, настройки, чат и профиль уже переведены, остальные страницы на очереди.',
        },
      ],
    },
    faq: {
      title: 'Ответы на вопросы',
      items: [
        {
          q: 'Есть ли ограничения на количество учеников?',
          a: 'До 5 учеников Nostra бесплатна. От 5 учеников — 350 ₽ в месяц. Новым репетиторам — 14 дней пробного периода.',
        },
        {
          q: 'Что нужно скачать, чтобы пользоваться Nostra?',
          a: 'Ничего. Nostra работает в браузере: войдите по почте и паролю или через Google и выберите роль.',
        },
        {
          q: 'Как подключить родителя к ученику?',
          a: 'Код подключения лежит в карточке ученика в разделе «Ученики». Родитель вводит его в своём кабинете и видит прогресс, расписание и реквизиты для оплаты.',
        },
        {
          q: 'Как считается оплата занятий?',
          a: 'Долг считается только за проведённые занятия, будущие уроки не входят. Пропуски не оплачиваются.',
        },
        {
          q: 'Кто платит за подписку и что в неё входит?',
          a: 'Подписку оплачивает репетитор. В тариф входят расписание, ученики, чат, финансы и кабинеты ученика и родителя.',
        },
      ],
    },
    footer: {
      homeAria: 'Nostra — наверх',
      navAria: 'Нижнее меню',
      about: 'О сервисе',
      features: 'Функции',
      faq: 'FAQ',
      help: 'Помощь',
    },
  },
  en: {
    meta: {
      title: 'Nostra — Workspace for Tutors',
      description:
        'A cosmic platform for private tutors: weekly schedules, lesson tracking, finances, separate chats, and student & parent portals.',
    },
    nav: {
      homeAria: 'Nostra — back to top',
      navAria: 'Sections',
      about: 'About',
      features: 'Features',
      faq: 'FAQ',
      login: 'Log in',
      signin: 'Sign in',
      langAria: 'Language switcher',
    },
    hero: {
      titleLine1: 'Nostra — a unique platform ',
      titleLine2: 'for private tutors',
      slogan: 'Bring education to the next level',
      marqueeAria: 'Nostra features',
    },
    features: [
      {
        Icon: CalendarClock,
        title: 'Schedule',
        text: 'Weekly calendar with rescheduling, skipped lessons, recurring slots, and calendar export.',
      },
      {
        Icon: TrendingUp,
        title: 'Students & Progress',
        text: 'Attendance records and topic-by-topic curriculum mastery for every student.',
      },
      {
        Icon: CreditCard,
        title: 'Finances',
        text: 'Received payments, balance due on completed lessons, pending checks, and projected revenue.',
      },
      {
        Icon: HeartHandshake,
        title: 'Parent Portal',
        text: 'Join via invite code, payment details, child progress overview, and payment confirmation.',
      },
      {
        Icon: MessageCircleHeart,
        title: 'Separate Chats',
        text: 'Dedicated messaging threads with the student and parent featuring sent and read receipts.',
      },
      {
        Icon: NotebookPen,
        title: 'Monthly Report',
        text: 'Completed classes, absences, rescheduled slots, and total due ready to send to parents.',
      },
    ],
    about: {
      title: 'About Nostra',
      lead: 'One browser workspace for calm, structured tutoring — without scattered spreadsheets or messy chats.',
      body: 'Tutors manage schedules, topics, and finances, students track lessons and progress, and parents connect with a single code.',
      highlights: [
        {
          title: 'Ready in a minute',
          text: 'Runs right in your browser with nothing to install.',
        },
        {
          title: 'Transparent billing',
          text: 'Balances and revenue are calculated only for completed lessons.',
        },
      ],
    },
    showcase: {
      title: 'Inside the app',
      tablistAria: 'Application screens',
      tabs: [
        {
          tab: 'Home',
          src: SHOWCASE_HOME_SRC,
          alt: 'Nostra tutor dashboard home screen',
          text: 'Home: active student count, next upcoming lesson, balance owed on taught classes, schedule, and daily notes.',
        },
        {
          tab: 'Schedule',
          src: SHOWCASE_SCHEDULE_SRC,
          alt: 'Weekly schedule view in Nostra',
          text: 'Weekly calendar. Color status shows payment state: paid, pending verification, or unpaid. Rescheduled lessons show a transfer marker.',
        },
        {
          tab: 'Finances',
          src: SHOWCASE_MONEY_SRC,
          alt: 'Finances and monthly reports in Nostra',
          text: 'Finances & reports: collected revenue, balance due for completed lessons, pending payments, projected income, and shareable monthly summaries.',
        },
      ],
    },
    trial: {
      title: '14-day free trial',
      lead: 'Try Nostra at zero cost and see how smoothly it runs with your students.',
      highlights: [
        {
          title: 'Schedule, students & finances',
          text: 'Every feature in the full plan is unlocked from day one.',
        },
        {
          title: 'Student & parent portals',
          text: 'Connect parents with a simple code and share live student progress.',
        },
      ],
      cta: 'Start free trial',
    },
    pricing: {
      title: 'Pricing',
      lead: 'Only the tutor pays for the subscription. Student and parent portals are included.',
      plans: [
        {
          title: 'From 5 students',
          price: 350,
          currency: '₽',
          period: ' / month',
          features: [
            'Schedule & student roster',
            'Student & parent portals',
            'Chats & finance tracking',
          ],
        },
        {
          title: 'Free trial',
          price: 0,
          currency: '₽',
          period: ' / 14 days',
          features: [
            'Schedule & student roster',
            'Student & parent portals',
            'Chats & finance tracking',
          ],
        },
      ],
      note: 'Your plan scales automatically once you pass 10 students. In-app online billing is coming soon.',
      cta: 'Open Nostra',
    },
    roadmap: {
      title: "What's next",
      items: [
        {
          title: 'Online subscription billing',
          badge: 'soon',
          description: 'Pay for your tutor plan directly inside the app.',
        },
        {
          title: 'Telegram notifications',
          badge: 'soon',
          description: 'Lesson reminders and payment alerts delivered straight to Telegram.',
        },
        {
          title: 'Full English interface',
          badge: 'in progress',
          description:
            'Navigation, settings, chat, and profile are already translated; remaining pages are next.',
        },
      ],
    },
    faq: {
      title: 'Frequently asked questions',
      items: [
        {
          q: 'Is there a limit on the number of students?',
          a: 'Nostra is free for up to 4 students. From 5 students it is 350 ₽/month. New tutors get a 14-day free trial.',
        },
        {
          q: 'Do I need to download anything to use Nostra?',
          a: 'No. Nostra runs directly in your browser — sign in with email and password or Google and pick your role.',
        },
        {
          q: 'How do I connect a parent to a student?',
          a: 'Copy the invite code inside the student card under Students. The parent enters it in their portal to view progress, upcoming lessons, and payment details.',
        },
        {
          q: 'How are lesson payments calculated?',
          a: 'Balance due is calculated strictly from completed lessons — future scheduled classes are excluded, and missed lessons are not billed.',
        },
        {
          q: 'Who pays for the subscription and what is included?',
          a: 'Only the tutor pays. Every plan includes scheduling, student tracking, chats, finances, and both student and parent portals.',
        },
      ],
    },
    footer: {
      homeAria: 'Nostra — back to top',
      navAria: 'Footer navigation',
      about: 'About',
      features: 'Features',
      faq: 'FAQ',
      help: 'Help',
    },
  },
};
