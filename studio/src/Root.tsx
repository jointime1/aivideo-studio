import React from "react";
import { Composition, Still } from "remotion";
import { HeroIntro3D } from "./compositions/HeroIntro3D";
import { ChapterBumper3D } from "./compositions/ChapterBumper3D";
import { KeyMetricCard3D } from "./compositions/KeyMetricCard3D";
import { LowerThirdOverlay } from "./compositions/LowerThirdOverlay";
import { BlenderHeroOutro } from "./compositions/BlenderHeroOutro";
import { WelcomeFramed3D } from "./compositions/WelcomeFramed3D";
import { KineticCalloutOverlay } from "./compositions/KineticCalloutOverlay";
import { ThumbnailSwissPBR } from "./compositions/ThumbnailSwissPBR";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="WelcomeFramed3D"
        component={WelcomeFramed3D as React.ComponentType<any>}
        durationInFrames={423}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          videoFile: "welcome_clean.mp4",
          brandTag: "// IT ХОЗЯЕВА · ITHOZYAEVA.RU",
          topRightTag: "TG: T.ME/STRDUB · ЕЖЕНЕДЕЛЬНЫЕ ВСТРЕЧИ",
          ctaText: "t.me/strdub · ithozyaeva.ru",
          ctaSub: "TELEGRAM И СООБЩЕСТВО «IT ХОЗЯЕВА» — ССЫЛКИ В ОПИСАНИИ ↓",
        }}
      />

      <Composition
        id="HeroIntro3D"
        component={HeroIntro3D as React.ComponentType<any>}
        durationInFrames={135}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          eyebrow: "// it.хозяева · ai.unit.economics",
          titleLine1: "Сколько на самом деле",
          titleAccent: "стоит AI-агент",
          subtitle: "Маршрутизация моделей, кеш, своё железо и реальные кейсы в цифрах",
          metaLeft: "IT ХОЗЯЕВА // ITHOZYAEVA.RU",
          metaRight: "TG: T.ME/STRDUB",
          footerText: "IT ХОЗЯЕВА // T.ME/STRDUB · ITHOZYAEVA.RU",
          withSfx: true,
        }}
      />

      <Composition
        id="ChapterBumper3D"
        component={ChapterBumper3D as React.ComponentType<any>}
        durationInFrames={90}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          chapterNum: "01",
          tag: "// chapter.01 / the.unit",
          title: "Единица учёта",
          subtitle: "Почему считать токены бессмысленно — и как считать цену принятой задачи",
          variant: "monolith",
          withSfx: true,
        }}
      />

      <Composition
        id="KeyMetricCard3D"
        component={KeyMetricCard3D as React.ComponentType<any>}
        durationInFrames={115}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          tag: "// discount.stack",
          metricValue: "23× дешевле",
          metricLabel: "Маршрутизация + кеш против фронтира",
          explanation: "Тот же поток задач при разделении на фронтир, рабочие лошади и воркеры",
          withSfx: true,
        }}
      />

      <Composition
        id="LowerThirdOverlay"
        component={LowerThirdOverlay as React.ComponentType<any>}
        durationInFrames={135}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          kicker: "// key.takeaway",
          headline: "Единица измерения — цена принятой задачи",
          subline: "А не цена миллиона токенов на прайс-листе",
        }}
      />

      <Composition
        id="KineticCalloutOverlay"
        component={KineticCalloutOverlay as React.ComponentType<any>}
        durationInFrames={135}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          kicker: "// key.number",
          bigNumber: "«Спасибо» = 20 ₽",
          caption: "Каждый шаг перечитывает всю историю диалога заново",
          position: "bottom-right",
          withSfx: true,
        }}
      />

      <Composition
        id="BlenderHeroOutro"
        component={BlenderHeroOutro as React.ComponentType<any>}
        durationInFrames={90}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          tag: "// it.хозяева · ithozyaeva.ru",
          headline: "Главное из разбора",
          bullets: [
            "Считайте цену принятой задачи, а не токенов",
            "Маршрутизация + кеш дают до 23× экономии",
            "Новые встречи каждую неделю — t.me/strdub и ithozyaeva.ru",
          ],
          cta: "T.ME/STRDUB · ITHOZYAEVA.RU → ССЫЛКИ В ОПИСАНИИ",
          videoFile: "blender_hero_3d.mp4",
          withSfx: true,
        }}
      />
      <Still
        id="ThumbnailSwissPBR"
        component={ThumbnailSwissPBR}
        width={1920}
        height={1080}
      />
    </>
  );
};
