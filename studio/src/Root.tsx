import React from "react";
import { Composition, Still } from "remotion";
import { HeroIntro3D, type HeroIntroProps } from "./compositions/HeroIntro3D";
import { ChapterBumper3D, type ChapterBumperProps } from "./compositions/ChapterBumper3D";
import { KeyMetricCard3D, type KeyMetricProps } from "./compositions/KeyMetricCard3D";
import { LowerThirdOverlay, type LowerThirdProps } from "./compositions/LowerThirdOverlay";
import { BlenderHeroOutro, type BlenderOutroProps } from "./compositions/BlenderHeroOutro";
import { WelcomeFramed3D, type WelcomeFramedProps } from "./compositions/WelcomeFramed3D";
import { KineticCalloutOverlay, type KineticCalloutProps } from "./compositions/KineticCalloutOverlay";
import { ThumbnailSwissPBR, type ThumbnailSwissPBRProps } from "./compositions/ThumbnailSwissPBR";
import { ShortVertical916, type ShortVertical916Props } from "./compositions/ShortVertical916";
import { CartoonShort01_Spasibo } from "./cartoon/stories/CartoonShort01_Spasibo";
import { CartoonShort02_Batch } from "./cartoon/stories/CartoonShort02_Batch";
import { CartoonShort03_Sub200 } from "./cartoon/stories/CartoonShort03_Sub200";
import { CartoonShort04_Delay5Min } from "./cartoon/stories/CartoonShort04_Delay5Min";
import { CartoonShort05_TaxOpus } from "./cartoon/stories/CartoonShort05_TaxOpus";
import {
  CartoonTemplateReel,
  type CartoonTemplateReelProps,
} from "./cartoon/CartoonTemplateReel";
import shortsData from "./cartoon/data/shortsData.json";

const asComp = <P,>(c: React.FC<P>): React.ComponentType<Record<string, unknown>> =>
  c as unknown as React.ComponentType<Record<string, unknown>>;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="WelcomeFramed3D"
        component={asComp<WelcomeFramedProps>(WelcomeFramed3D)}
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
        component={asComp<HeroIntroProps>(HeroIntro3D)}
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
        component={asComp<ChapterBumperProps>(ChapterBumper3D)}
        durationInFrames={90}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          chapterNum: "01",
          tag: "// chapter.01 / the.unit",
          title: "Единица учёта",
          subtitle: "Почему считать токены бессмысленно — и как считать цену принятой задачи",
          withSfx: true,
        }}
      />

      <Composition
        id="KeyMetricCard3D"
        component={asComp<KeyMetricProps>(KeyMetricCard3D)}
        durationInFrames={115}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          tag: "// discount.stack",
          metricValue: "23× дешевле",
          metricLabel: "Маршрутизация + кеш против фронтира",
          explanation: "Тот же поток задач при разделении на фронтир, рабочие лошади и воркеры",
          variant: "glb",
          withSfx: true,
        }}
      />

      <Composition
        id="LowerThirdOverlay"
        component={asComp<LowerThirdProps>(LowerThirdOverlay)}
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
        component={asComp<KineticCalloutProps>(KineticCalloutOverlay)}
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
        component={asComp<BlenderOutroProps>(BlenderHeroOutro)}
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

      <Composition
        id="ShortVertical916"
        component={asComp<ShortVertical916Props>(ShortVertical916)}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const customFrames = Number((props as { durationInFrames?: number }).durationInFrames);
          return {
            durationInFrames: Number.isFinite(customFrames) && customFrames > 30 ? customFrames : 900,
          };
        }}
        defaultProps={{
          videoFile: "blender_hero_3d.mp4",
          layout: "slide",
          hookKicker: "// IT ХОЗЯЕВА · РАЗБОР",
          hookTitle: "Сколько реально стоит AI-агент?",
          brandTag: "IT ХОЗЯЕВА · T.ME/STRDUB",
          ctaTitle: "Полный разбор уже на канале",
          ctaUrl: "t.me/strdub · ithozyaeva.ru",
          withSfx: true,
        }}
      />

      <Composition
        id="CartoonShort01-Spasibo"
        component={CartoonShort01_Spasibo}
        durationInFrames={Math.ceil((shortsData.short_01.durationSec + 2.7) * 30)}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CartoonShort02-Batch"
        component={CartoonShort02_Batch}
        durationInFrames={Math.ceil((shortsData.short_02.durationSec + 2.7) * 30)}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CartoonShort03-Sub200"
        component={CartoonShort03_Sub200}
        durationInFrames={Math.ceil((shortsData.short_03.durationSec + 2.7) * 30)}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CartoonShort04-Delay5Min"
        component={CartoonShort04_Delay5Min}
        durationInFrames={Math.ceil((shortsData.short_04.durationSec + 2.7) * 30)}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CartoonShort05-TaxOpus"
        component={CartoonShort05_TaxOpus}
        durationInFrames={Math.ceil((shortsData.short_05.durationSec + 2.7) * 30)}
        fps={30}
        width={1080}
        height={1920}
      />

      <Composition
        id="CartoonTemplateReel"
        component={asComp<CartoonTemplateReelProps>(CartoonTemplateReel)}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const customFrames = Number((props as { durationInFrames?: number }).durationInFrames);
          return {
            durationInFrames: Number.isFinite(customFrames) && customFrames > 60 ? customFrames : 900,
          };
        }}
        defaultProps={{
          visualStyle: "paper_editorial",
          musicMood: "playful_groove",
          audioFile: shortsData.short_05.audioFile,
          hookTitle: "Универсальный шаблон v4",
          captions: shortsData.short_05.captions,
          scenes: [
            {
              type: "robot_hook",
              durationSec: 10,
              robotMood: "curious",
              stickerTop: "4 СТИЛЯ · 4 МУЗЫКИ · 18 SFX",
              stickerValue: "STUDIO V4",
              sceneTransition: "slide",
            },
            {
              type: "bar_chart",
              durationSec: 10,
              robotMood: "rich",
              bars: [
                { label: "ДО", valueText: "$200", heightPct: 24, color: "#64748B" },
                { label: "ПОСЛЕ", valueText: "$6 000", heightPct: 95, color: "#E64002" },
              ],
              sceneTransition: "wipe",
            },
            {
              type: "roadmap",
              durationSec: 10,
              roadmapTitle: "// ЧТО ВНУТРИ V4",
              roadmapSteps: [
                { num: "01", text: "Сайдчейн авто-дакинг под голос", atFrame: 8 },
                { num: "02", text: "18 студийных фоли-эффектов", atFrame: 32 },
                { num: "03", text: "4 уникальных арт-стиля", atFrame: 56 },
              ],
              sceneTransition: "none",
            },
          ],
        }}
      />

      <Still
        id="ThumbnailSwissPBR"
        component={asComp<ThumbnailSwissPBRProps>(ThumbnailSwissPBR)}
        width={1920}
        height={1080}
        defaultProps={{
          brandLabel: "IT ХОЗЯЕВА",
          topRightBadge: "ZERO PREMIERE · 100% CODE",
          headlineTop: "МОНТАЖ",
          headlineAccent: "ЧЕРЕЗ КОД",
          strikeValue: "25 000 ₽",
          newValue: "0 ₽ / МЕС",
          deltaBadge: "ИИ-СТУДИЯ",
          bottomTeaser: "BLENDER 5.3 · REMOTION · WHISPER · FFMPEG · 10 AI-СКИЛЛОВ",
        }}
      />
    </>
  );
};
