import type { Mission } from "../../../packages/content-engine/personalization";
import {
  humorLine,
  type Personalization,
} from "../../../packages/domain/src/personalization";
import skills from "../../../content/curriculum/skills.json";
const skillName = (id: string) => skills.find((s) => s.id === id)?.title ?? id;
import explanations from "../../../content/personalization/explanations.json";
export function MissionBrief({
  mission,
  variant,
  profile,
  compact = false,
}: {
  mission: Mission;
  variant: Mission["variants"][number];
  profile: Personalization;
  compact?: boolean;
}) {
  const type = {
    ticket: "Рабочий тикет",
    request: "Запрос руководителя",
    incident: "Учебный разбор инцидента",
  }[profile.missionStyle];
  return (
    <section className="mission-brief" aria-label="Рабочий контекст">
      <span className="label">
        {type} · {variant.organization}
      </span>
      <h2>
        {profile.storyDensity === "none" ? "Рабочая задача" : variant.title}
      </h2>
      {profile.storyDensity === "full" && (
        <p>
          <strong>{variant.character} · NEXUS Infrastructure</strong>
          <br />
          {variant.briefing}
        </p>
      )}
      <p>
        <strong>Зачем это нужно:</strong> {variant.businessReason}
      </p>
      {profile.storyDensity !== "none" && (
        <p className="mentor-quip">{humorLine(profile, "intro", variant.id)}</p>
      )}
      {!compact && (
        <details>
          <summary>Компетенции и критерии проверки</summary>
          <dl>
            <dt>Предварительные компетенции</dt>
            <dd>
              {mission.prerequisiteSkillIds.map(skillName).join(", ") ||
                "Не требуются — начинаем с нуля"}
            </dd>
            <dt>Проверяемые компетенции</dt>
            <dd>{mission.assessedSkillIds.map(skillName).join(", ")}</dd>
            <dt>Сложность</dt>
            <dd>
              {mission.difficulty === "beginner"
                ? "Начальная"
                : mission.difficulty}
              ; только понятия текущего и предыдущих уроков.
            </dd>
            <dt>Допустимые инструменты</dt>
            <dd>
              {mission.allowedTools.join("; ")}. Команды Linux, Docker и сети не
              требуются.
            </dd>
            <dt>Ожидаемый результат</dt>
            <dd>{mission.expectedResults.join(" ")}</dd>
            <dt>Объективные критерии</dt>
            <dd>{mission.objectiveCriteria.join(" ")}</dd>
          </dl>
        </details>
      )}
      <small className="muted">
        Организация и сотрудники вымышлены. Это учебный сценарий.
      </small>
    </section>
  );
}
export function PersonalizedExplanation({
  lessonId,
  style,
}: {
  lessonId: string;
  style: Personalization["explanationStyle"];
}) {
  const e = explanations[lessonId as keyof typeof explanations];
  if (!e) return null;
  const parts =
    style === "technical"
      ? [
          ["Технический смысл", e.technical],
          ["Понятная аналогия", e.analogy],
        ]
      : [
          ["Понятная аналогия", e.analogy],
          ["Технический смысл", e.technical],
        ];
  return (
    <section
      className={`personalized-explanation ${style === "balanced" ? "explanations-balanced" : ""}`}
      aria-label="Понятная аналогия и техническое объяснение"
    >
      {parts.map(([title, body]) => (
        <div key={title}>
          <h3>{title}</h3>
          <p>{body}</p>
        </div>
      ))}
      <p>
        <strong>Границы аналогии:</strong> {e.limits}
      </p>
    </section>
  );
}
