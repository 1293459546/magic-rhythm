import type { AudioSynth, GrooveStyle } from './AudioSynth';
import type { BeatEngine } from './BeatEngine';
import type { JuiceSystem } from './JuiceSystem';

export interface LevelMeta {
  id: number;
  title: string;
  subtitle: string;
  /** 开场 3~4 字大口令，如 "打准卡！" */
  promptText: string;
  /** 一句话节拍操作说明 */
  controlHint: string;
  /** 底层节拍玩法原型标签 */
  archetype: string;
  /** 关卡标准 BPM */
  bpm: number;
  /** 背景律动曲风 */
  groove: GrooveStyle;
  /** 选关卡片主题色 */
  accentColor: string;
  /** 选关卡片浅底色 */
  bgTint: string;
  /** 图标 Emoji */
  icon: string;
  /** 允许失误次数（红心数量） */
  maxMistakes: number;
}

export type RankGrade = 'S' | 'A' | 'B';

export interface LevelProgressSave {
  cleared: boolean;
  bestRank?: RankGrade;
  bestCombo?: number;
}

export interface LevelContext {
  readonly width: number;
  readonly height: number;
  readonly audio: AudioSynth;
  readonly juice: JuiceSystem;
  readonly beat: BeatEngine;
  readonly isSlowMo: boolean;
  readonly combo: number;
  readonly maxCombo: number;
  readonly mistakes: number;
  readonly maxMistakes: number;
  readonly progress: number;
  /** 当前手指/鼠标/空格是否处于按下状态 */
  readonly isPointerHeld: boolean;

  /** 设置顶部关卡目标进度 (0 ~ 1) */
  setProgress(value: number): void;

  /** 增加连击并播放音高递增的正反馈音效 + 浮动文字 */
  addCombo(popupText?: string, x?: number, y?: number, color?: string): number;

  /** 中断连击 */
  resetCombo(): void;

  /**
   * 扣除 1 颗红心并触发震屏红闪。
   * 如果红心扣光，会自动调用 fail(reason) 并返回 true。
   */
  damage(reason: string, popupText?: string, x?: number, y?: number): boolean;

  /** 画面中央闪出大号魔性口令（如 Remix 关切换玩法时） */
  flashCommand(text: string, color?: string, durationSec?: number): void;

  /** 顺利通关 */
  win(funnyBadge: string, summary: string): void;

  /** 翻车社死 */
  fail(funnyReason: string): void;
}

export interface ILevel {
  readonly meta: LevelMeta;
  onEnter(ctx: LevelContext): void;
  onPointerDown(ctx: LevelContext, x: number, y: number): void;
  onPointerUp(ctx: LevelContext, x: number, y: number): void;
  onUpdate(ctx: LevelContext, dt: number): void;
  onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void;
}
