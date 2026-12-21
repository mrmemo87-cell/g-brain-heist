// The two emails the owner can send from "Outside learners". One source for the words: the admin page previews exactly
// what the email sender sends. No imports, so the browser and the edge function can both use it.
export type GiftKind = "prime" | "mock";
export type GiftLang = "en" | "ar" | "ru";
export type GiftEmail = {
  subject: string; preview: string; kicker: string; headline: string; intro: string;
  details: Array<{ label: string; value: string }>; action: { label: string; path: string }; note: string;
  signature: string[]; lang: GiftLang;
};

export const giftLang = (value: unknown): GiftLang => (value === "ar" || value === "ru" ? value : "en");
const LOCALE: Record<GiftLang, string> = { en: "en-GB", ar: "ar-EG-u-nu-latn", ru: "ru-RU" };
const day = (value: unknown, lang: GiftLang) => {
  const date = new Date(String(value ?? ""));
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Bishkek" }).format(date);
};

export function outsideLearnerEmail(kind: GiftKind, input: { name?: string | null; lang?: unknown; endsAt?: string | null }): GiftEmail {
  const lang = giftLang(input.lang);
  const name = String(input.name ?? "").trim().slice(0, 40);
  const until = day(input.endsAt, lang);
  if (lang === "ar") {
    const hello = name ? `أهلًا ${name}، ` : "أهلًا بك، ";
    const signature = ["مع خالص التحية،", "Mr. Sobbi", "مؤسس Brains Heist"];
    return kind === "prime" ? {
      lang, signature, subject: "هدية من Brains Heist: كورس IELTS كامل", preview: "تم فتح كل الوحدات لك مجانًا.", kicker: "هدية من Brains Heist",
      headline: "كورس IELTS الكامل مفتوح لك الآن",
      intro: `${hello}شكرًا على تجربة Brains Heist IELTS. يسعدني أن أقدّم لك اشتراك IELTS Prime هدية: كل الوحدات العشرين، مع ملاحظات على إجابات Writing وSpeaking. ويمكنك الدراسة في الوقت الذي يناسبك.`,
      details: [{ label: "مجاني حتى", value: until }, { label: "التكلفة", value: "بدون أي دفع وبدون بطاقة" }],
      action: { label: "فتح الكورس", path: "/ielts/course" },
      note: "ينتهي الاشتراك وحده في هذا التاريخ ولا يتجدد. ولأي سؤال، يكفي الرد على هذه الرسالة.",
    } : {
      lang, signature, subject: "اختبار IELTS Speaking التجريبي جاهز لك", preview: "اختبار كامل، في الوقت الذي يناسبك.", kicker: "هدية من Brains Heist",
      headline: "اختبار Speaking التجريبي جاهز لك",
      intro: `${hello}شكرًا على تجربة Brains Heist IELTS. جهّزت لك اختبار Speaking تجريبيًا كاملًا بأسئلة مسجّلة، ويمكنك البدء في أي وقت يناسبك. سأستمع إلى إجاباتك بنفسي وأشاركك ملاحظاتي.`,
      details: [{ label: "المدة", value: "حوالي 15 دقيقة" }, { label: "المطلوب", value: "مكان هادئ وميكروفون" }],
      action: { label: "بدء الاختبار", path: "/ielts/speaking-mock" },
      note: "هذا اختبار للتدريب وليس اختبار IELTS رسميًا. ولأي سؤال، يكفي الرد على هذه الرسالة.",
    };
  }
  if (lang === "ru") {
    const hello = name ? `Здравствуйте, ${name}! ` : "Здравствуйте! ";
    const signature = ["С уважением,", "Mr. Sobbi", "основатель Brains Heist"];
    return kind === "prime" ? {
      lang, signature, subject: "Подарок от Brains Heist: полный курс IELTS", preview: "Все юниты открыты для вас бесплатно.", kicker: "Подарок от Brains Heist",
      headline: "Полный курс IELTS открыт для вас",
      intro: `${hello}Спасибо, что попробовали Brains Heist IELTS. Я рад подарить вам IELTS Prime: все 20 юнитов и обратная связь по Writing и Speaking уже доступны. Занимайтесь в удобном для вас темпе.`,
      details: [{ label: "Бесплатно до", value: until }, { label: "Стоимость", value: "Без оплаты и без карты" }],
      action: { label: "Открыть курс", path: "/ielts/course" },
      note: "Доступ закончится сам в этот день и не продлевается автоматически. Если есть вопросы, просто ответьте на это письмо.",
    } : {
      lang, signature, subject: "Ваш пробный тест IELTS Speaking готов", preview: "Полный тест в удобное для вас время.", kicker: "Подарок от Brains Heist",
      headline: "Ваш пробный тест Speaking готов",
      intro: `${hello}Спасибо, что попробовали Brains Heist IELTS. Я подготовил для вас полный пробный тест Speaking с записанными вопросами. Его можно пройти в любое удобное время. Я сам послушаю ваши ответы и поделюсь отзывом.`,
      details: [{ label: "Время", value: "Около 15 минут" }, { label: "Понадобится", value: "Тихое место и микрофон" }],
      action: { label: "Начать тест", path: "/ielts/speaking-mock" },
      note: "Это тренировочный тест, а не официальный экзамен IELTS. Если есть вопросы, просто ответьте на это письмо.",
    };
  }
  const hello = name ? `Hello ${name}, ` : "Hello, ";
  const signature = ["Warm regards,", "Mr. Sobbi", "Founder, Brains Heist"];
  return kind === "prime" ? {
    lang, signature, subject: "A gift from Brains Heist: the full IELTS course", preview: "Every unit is now open for you, free.", kicker: "A gift from Brains Heist",
    headline: "The full IELTS course is open for you",
    intro: `${hello}thank you for trying Brains Heist IELTS. I am happy to give you IELTS Prime as a gift: all 20 units, with feedback on your Writing and Speaking. Please take it at your own pace.`,
    details: [{ label: "Free until", value: until }, { label: "Cost", value: "Nothing to pay, no card needed" }],
    action: { label: "Open the course", path: "/ielts/course" },
    note: "It ends by itself on that date and does not renew. If you have any questions, just reply to this email.",
  } : {
    lang, signature, subject: "Your IELTS Speaking practice mock is ready", preview: "A full mock, whenever it suits you.", kicker: "A gift from Brains Heist",
    headline: "Your Speaking practice mock is ready",
    intro: `${hello}thank you for trying Brains Heist IELTS. I have set up a full Speaking practice mock for you, with recorded questions, and you can take it whenever it suits you. I will listen to your answers myself and share my feedback.`,
    details: [{ label: "Time", value: "About 15 minutes" }, { label: "You need", value: "A quiet place and a microphone" }],
    action: { label: "Start the mock", path: "/ielts/speaking-mock" },
    note: "This is a practice mock, not an official IELTS test. If you have any questions, just reply to this email.",
  };
}
