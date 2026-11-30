import { z } from "zod";
export const interestTopics = ["gaming", "cars", "cloud", "corporate"] as const;
export const deliveryModes = {
  campaign: "Игровая кампания",
  cars: "Автомобильная инфраструктура",
  gaming: "Игровые серверы",
  cloud: "Облачная инфраструктура",
  corporate: "Реальные корпоративные задачи",
  mixed: "Смешанный режим",
} as const;
export const humorModes = {
  professional: "Профессиональный",
  sarcastic: "Саркастический",
  dark: "Чёрный юмор",
  uncensored: "Без цензурного занудства",
} as const;
export const personalizationSchema = z
  .object({
    version: z.literal(1),
    favoriteTopics: z
      .array(z.enum(interestTopics))
      .min(1)
      .max(4)
      .refine((a) => new Set(a).size === a.length),
    mode: z.enum(["campaign", "cars", "gaming", "cloud", "corporate", "mixed"]),
    humor: z.enum(["professional", "sarcastic", "dark", "uncensored"]),
    allowProfanity: z.boolean(),
    explanationStyle: z.enum(["balanced", "analogy", "technical"]),
    missionStyle: z.enum(["ticket", "request", "incident"]),
    storyDensity: z.enum(["none", "brief", "full"]),
  })
  .strict();
export type Personalization = z.infer<typeof personalizationSchema>;
export const defaultPersonalization: Personalization = {
  version: 1,
  favoriteTopics: ["gaming", "cars", "cloud"],
  mode: "mixed",
  humor: "dark",
  allowProfanity: true,
  explanationStyle: "balanced",
  missionStyle: "ticket",
  storyDensity: "full",
};
export function parsePersonalization(value: unknown): Personalization {
  const parsed = personalizationSchema.safeParse(value);
  return parsed.success
    ? parsed.data
    : personalizationSchema.parse(defaultPersonalization);
}
export function selectedTopic(
  profile: Personalization,
  ordinal = 0,
): (typeof interestTopics)[number] {
  if (profile.mode === "campaign") return "gaming";
  if (profile.mode !== "mixed") return profile.mode;
  return profile.favoriteTopics[
    Math.abs(ordinal) % profile.favoriteTopics.length
  ]!;
}
export function humorLine(
  profile: Personalization,
  kind: "intro" | "success" | "retry",
  context = "",
): string {
  const lines = {
    professional: {
      intro: "Начните с наблюдаемых фактов. Причину ещё нужно проверить.",
      success: "Проверка пройдена. Объясните, почему выбран этот ответ.",
      retry:
        "Ответ пока не прошёл проверку. Вернитесь к условиям и сравните варианты.",
    },
    sarcastic: {
      intro:
        "Геннадий оставил инструкцию «ну там понятно». Спойлер: понятно не было.",
      success:
        "Сработало. В отчёте напишем «контролируемый процесс», а не «повезло».",
      retry: "Гипотеза не подтвердилась. Зато мы ещё ничего не чинили вслепую.",
    },
    dark: {
      intro:
        "Геннадий завещал нам бардак. Разбираться будем по фактам, без спиритического сеанса с конфигурацией.",
      success:
        "Система признаков жизни не скрывает. План похоронить проблему под ковром отменяется.",
      retry:
        "Гипотеза отправилась на кладбище догадок. Следующую проверим по фактам.",
    },
    uncensored: {
      intro:
        "Геннадий называл это «само работает». Документация, видимо, тоже сама ушла.",
      success:
        "Приёмка прошла. Корпоративный хаос временно остался без работы.",
      retry:
        "Не сошлось. Перечитайте симптомы: они надёжнее уверенности вымышленного начальника.",
    },
  };
  const alternatives = {
    intro: [
      "Макс принёс заявку со словами «там на минуту». Проверим условия, прежде чем верить календарю Макса.",
      "В старой инструкции было «и так сойдёт». В новой появятся наблюдения и критерии результата.",
    ],
    success: [
      "Ответ обоснован. Геннадий называл это везением; мы называем проверкой.",
      "Проверка ответа пройдена. Бумажная победа пока не заменяет практическую работу.",
    ],
    retry: [
      "Догадка не выдержала проверки. Это полезнее, чем уверенный отчёт без фактов.",
      "Вернитесь к исходным данным. Красивое объяснение не отменяет противоречие условиям.",
    ],
  };
  const pick = context
    ? [...context].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 3
    : 0;
  const base =
    profile.humor === "professional" || pick === 0
      ? lines[profile.humor][kind]
      : alternatives[kind][pick - 1];
  return profile.allowProfanity &&
    ["dark", "uncensored"].includes(profile.humor)
    ? base + " План «да и хрен с ним» здесь не проходит проверку."
    : base;
}
