import {
  Coffee,
  Eye,
  Flame,
  Gauge,
  Gavel,
  HeartHandshake,
  Lightbulb,
  MessageCircle,
  Mic,
  Radio,
  Rabbit,
  Snail,
  Sparkles,
  Swords,
  Hand,
  Megaphone,
  type LucideIcon,
} from "lucide-react";
import type {
  FacilitatorPersona,
  FacilitatorPresence,
  PlazaEnergy,
  PlazaMode,
  PlazaSettings,
  PlazaTempo,
  SpeechLength,
  UserInvolvement,
} from "@/lib/api/plaza-settings";

/** 選択肢1つ分の表示情報 */
export interface SettingOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
}

export const MODE_OPTIONS: SettingOption<PlazaMode>[] = [
  { value: "casual", label: "雑談", description: "流れまかせの自由トーク", icon: MessageCircle },
  { value: "debate", label: "討論", description: "立場を分けてガチンコ議論", icon: Swords },
  { value: "brainstorm", label: "ブレスト", description: "否定なしでアイデア出し", icon: Lightbulb },
  { value: "consult", label: "相談会", description: "あなたの悩みに全員で乗る", icon: HeartHandshake },
];

export const PERSONA_OPTIONS: SettingOption<FacilitatorPersona>[] = [
  { value: "entertainer", label: "芸人 MC", description: "大きいリアクションといじりで盛り上げる", icon: Mic },
  { value: "radio", label: "ラジオ DJ", description: "穏やかに話を深掘りする", icon: Radio },
  { value: "strict", label: "敏腕進行役", description: "論点を詰めて議論を前に進める", icon: Gavel },
];

export const PRESENCE_OPTIONS: SettingOption<FacilitatorPresence>[] = [
  { value: "low", label: "控えめ", description: "ゲスト5発言ごとに登場" },
  { value: "normal", label: "普通", description: "ゲスト3発言ごとに登場" },
  { value: "high", label: "ガンガン", description: "ゲスト2発言ごとに登場" },
];

export const TEMPO_OPTIONS: SettingOption<PlazaTempo>[] = [
  { value: "relaxed", label: "ゆったり", icon: Snail },
  { value: "normal", label: "普通", icon: Gauge },
  { value: "fast", label: "テンポよく", icon: Rabbit },
];

export const LENGTH_OPTIONS: SettingOption<SpeechLength>[] = [
  { value: "short", label: "短め" },
  { value: "natural", label: "自然" },
  { value: "long", label: "じっくり" },
];

export const ENERGY_OPTIONS: SettingOption<PlazaEnergy>[] = [
  { value: "calm", label: "落ち着いて", icon: Coffee },
  { value: "normal", label: "普通", icon: Sparkles },
  { value: "wild", label: "カオス", icon: Flame },
];

export const INVOLVEMENT_OPTIONS: SettingOption<UserInvolvement>[] = [
  { value: "watch", label: "見てるだけ", description: "司会はあなたに話を振りません", icon: Eye },
  { value: "sometimes", label: "ときどき", description: "ときどきあなたにも話が回ってきます", icon: Hand },
  { value: "often", label: "よく振って", description: "あなたが主役。よく話を振られます", icon: Megaphone },
];

/** ワンタップで複数の設定をまとめて切り替えるプリセット */
export interface PlazaPreset {
  id: string;
  label: string;
  icon: LucideIcon;
  /** カードの配色（Tailwind のグラデーション） */
  gradient: string;
  patch: Partial<PlazaSettings>;
}

export const PLAZA_PRESETS: PlazaPreset[] = [
  {
    id: "party",
    label: "わいわい雑談",
    icon: Sparkles,
    gradient: "from-amber-400 to-orange-500",
    patch: { mode: "casual", facilitator_persona: "entertainer", facilitator_presence: "normal", tempo: "fast", energy: "wild", speech_length: "short" },
  },
  {
    id: "debate",
    label: "ガチ討論",
    icon: Swords,
    gradient: "from-rose-500 to-red-600",
    patch: { mode: "debate", facilitator_persona: "strict", facilitator_presence: "normal", tempo: "normal", energy: "normal", speech_length: "natural" },
  },
  {
    id: "consult",
    label: "お悩み相談",
    icon: HeartHandshake,
    gradient: "from-emerald-500 to-teal-600",
    patch: { mode: "consult", facilitator_persona: "radio", facilitator_presence: "normal", tempo: "relaxed", energy: "calm", speech_length: "long", user_involvement: "often" },
  },
  {
    id: "radio",
    label: "まったりラジオ",
    icon: Radio,
    gradient: "from-sky-500 to-indigo-600",
    patch: { mode: "casual", facilitator_persona: "radio", facilitator_presence: "low", tempo: "relaxed", energy: "calm", speech_length: "long", user_involvement: "watch" },
  },
];

/** プリセットの内容がいまの設定とすべて一致しているか */
export function isPresetActive(preset: PlazaPreset, settings: PlazaSettings): boolean {
  return (Object.keys(preset.patch) as (keyof PlazaSettings)[]).every(
    (key) => preset.patch[key] === settings[key]
  );
}

/** テーマのサイコロで出すお題 */
export const TOPIC_IDEAS = [
  "無人島に1つだけ持っていくなら",
  "人生で一番うまかったごはん",
  "子どもの頃の謎ルール",
  "10年後の自分への手紙",
  "もし1日だけ透明人間になれたら",
  "最近ちょっとイラッとしたこと",
  "理想の休日の過ごし方",
  "AI に任せたい家事・任せたくない家事",
  "朝型と夜型、どっちが得？",
  "タイムマシンで行くなら過去？未来？",
  "推しを語りたい",
  "今年やり残したこと",
];

/** いまのテーマ以外からランダムに1つ選ぶ */
export function pickTopicIdea(current: string): string {
  const candidates = TOPIC_IDEAS.filter((t) => t !== current);
  return candidates[Math.floor(Math.random() * candidates.length)];
}
