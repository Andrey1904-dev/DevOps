import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { db } from "./storage";
import {
  parsePersonalization,
  personalizationSchema,
  deliveryModes,
  humorModes,
  interestTopics,
  type Personalization,
  humorLine,
} from "../../../packages/domain/src/personalization";
const topicNames = {
  gaming: "Игры и RolePlay-серверы",
  cars: "Автомобили и диагностика",
  cloud: "Облака и автоматизация",
  corporate: "Рабочие процессы компаний",
};
export default function PersonalizationSettings({ value }: { value: unknown }) {
  const qc = useQueryClient();
  const [profile, setProfile] = useState<Personalization>(() =>
    parsePersonalization(value),
  );
  const [message, setMessage] = useState("");
  useEffect(() => {
    setProfile(parsePersonalization(value));
  }, [value]);
  const update = <K extends keyof Personalization>(
    key: K,
    value: Personalization[K],
  ) => {
    setProfile((p) => ({ ...p, [key]: value }));
    setMessage("");
  };
  return (
    <section className="panel form-panel personalization-settings">
      <h2>Ваша карьерная кампания</h2>
      <p>
        Меняются истории, примеры и юмор. Сложность, ключ проверки и требования
        к самостоятельности остаются общими.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = personalizationSchema.safeParse(profile);
          if (!parsed.success) {
            setMessage("Выберите хотя бы одну любимую тематику.");
            return;
          }
          try {
            await db.settings.put({
              id: "personalization",
              value: parsed.data,
            });
            await qc.invalidateQueries({ queryKey: ["settings"] });
            setMessage(
              "Персонализация сохранена. Она применяется с первого урока.",
            );
          } catch {
            setMessage(
              "Не удалось сохранить персонализацию. Попробуйте ещё раз.",
            );
          }
        }}
      >
        <fieldset>
          <legend>Любимые тематики</legend>
          {interestTopics.map((topic) => (
            <label className="checkbox-label" key={topic}>
              <input
                type="checkbox"
                checked={profile.favoriteTopics.includes(topic)}
                onChange={(e) =>
                  update(
                    "favoriteTopics",
                    e.target.checked
                      ? [...profile.favoriteTopics, topic]
                      : profile.favoriteTopics.filter((t) => t !== topic),
                  )
                }
              />
              {topicNames[topic]}
            </label>
          ))}
        </fieldset>
        <label>
          Режим подачи
          <select
            value={profile.mode}
            onChange={(e) =>
              update("mode", e.target.value as Personalization["mode"])
            }
          >
            {Object.entries(deliveryModes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Интенсивность юмора
          <select
            value={profile.humor}
            onChange={(e) =>
              update("humor", e.target.value as Personalization["humor"])
            }
          >
            {Object.entries(humorModes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={profile.allowProfanity}
            onChange={(e) => update("allowProfanity", e.target.checked)}
          />
          Разрешить ненормативную лексику
        </label>
        <label>
          Стиль объяснений
          <select
            value={profile.explanationStyle}
            onChange={(e) =>
              update(
                "explanationStyle",
                e.target.value as Personalization["explanationStyle"],
              )
            }
          >
            <option value="balanced">Аналогия и техническое объяснение</option>
            <option value="analogy">Сначала понятная аналогия</option>
            <option value="technical">Сначала техническое объяснение</option>
          </select>
        </label>
        <label>
          Подача рабочего задания
          <select
            value={profile.missionStyle}
            onChange={(e) =>
              update(
                "missionStyle",
                e.target.value as Personalization["missionStyle"],
              )
            }
          >
            <option value="ticket">Рабочий тикет</option>
            <option value="request">Запрос руководителя</option>
            <option value="incident">Учебный разбор инцидента</option>
          </select>
        </label>
        <label>
          Количество сюжета
          <select
            value={profile.storyDensity}
            onChange={(e) =>
              update(
                "storyDensity",
                e.target.value as Personalization["storyDensity"],
              )
            }
          >
            <option value="full">Подробный брифинг</option>
            <option value="brief">Краткий контекст</option>
            <option value="none">Только рабочая задача</option>
          </select>
        </label>
        <div className="humor-preview">
          <strong>Пример выбранного тона</strong>
          <p>{humorLine(profile, "intro")}</p>
        </div>
        <button className="button primary">Сохранить персонализацию</button>
        <p role="status">{message}</p>
      </form>
    </section>
  );
}
