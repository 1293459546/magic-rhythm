import { drawCard, drawOutlinedText } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';
import { Level1BladeCatch } from './Level1BladeCatch';
import { Level2PanParry } from './Level2PanParry';
import { Level3BossMosquito } from './Level3BossMosquito';
import { Level4SlackMaster } from './Level4SlackMaster';
import { Level5PptRush } from './Level5PptRush';
import { Level6MonkeyClock } from './Level6MonkeyClock';
import { Level7CanteenAuntie } from './Level7CanteenAuntie';
import { Level8RooftopLaundry } from './Level8RooftopLaundry';
import { Level9ElevatorHero } from './Level9ElevatorHero';

/**
 * 第 10 关（终极综合混音关）：《渡劫星期五 Remix》
 * 致敬《节奏天国》终极 Remix 关卡：
 * - 全程 126 BPM 鼓点不断电！
 * - 每隔 12 拍（3个4/4小节）卡在小节线上敲响过门鼓花，无缝切换前 9 关的不同玩法与配器曲风！
 */
export class Level10FridayRemix implements ILevel {
  public readonly meta: LevelMeta = {
    id: 10,
    title: '渡劫综合Remix',
    subtitle: '致敬节奏天国终极混音：鼓点不断、九种玩法无缝切！',
    promptText: '终极混音！',
    controlHint: '全程126BPM不断电，每12拍卡着过门鼓花无缝切换玩法！',
    archetype: '九合一终极混音',
    bpm: 126,
    groove: 'remix',
    accentColor: '#7209B7',
    bgTint: '#F3E8FF',
    icon: '👑',
    maxMistakes: 3,
  };

  private sequence: ILevel[] = [];
  private stageIdx = 0;
  private readonly totalStages = 6;
  private readonly beatsPerStage = 12;
  private nextSwitchBeat = 12;
  private startBeat = 0;

  public onEnter(ctx: LevelContext): void {
    const others: ILevel[] = [
      new Level1BladeCatch(),
      new Level2PanParry(),
      new Level3BossMosquito(),
      new Level4SlackMaster(),
      new Level5PptRush(),
      new Level7CanteenAuntie(),
      new Level8RooftopLaundry(),
      new Level9ElevatorHero(),
    ].sort(() => Math.random() - 0.5);

    // 首轮必上人气代表作《夺命打卡钟》，随后抽选 5 个不重复关卡组成 6 段高潮混音！
    this.sequence = [new Level6MonkeyClock(), ...others.slice(0, 5)];
    this.stageIdx = 0;
    this.startBeat = Math.ceil(ctx.beat.beat);
    this.nextSwitchBeat = this.startBeat + this.beatsPerStage;
    ctx.setProgress(0);

    this.enterCurrentStage(ctx, true);
  }

  private currentSub(): ILevel {
    return this.sequence[Math.min(this.stageIdx, this.sequence.length - 1)];
  }

  private enterCurrentStage(ctx: LevelContext, isFirst: boolean): void {
    ctx.beat.clearListeners();
    ctx.beat.suppressGroove = false;

    const sub = this.currentSub();
    // 切换伴奏配器音色但保持全局 126 BPM 鼓点连贯不断！
    ctx.beat.grooveStyle = isFirst ? sub.meta.groove : sub.meta.groove;

    if (!isFirst) {
      ctx.audio.playDrumFill();
      ctx.juice.flash('#FFFFFF', 0.38);
    }

    sub.onEnter(this.wrapContext(ctx));
    ctx.flashCommand(
      `REMIX ${this.stageIdx + 1}/${this.totalStages}：${sub.meta.promptText}`,
      '#FFBE0B',
      0.88
    );
  }

  private wrapContext(ctx: LevelContext): LevelContext {
    return {
      get width() {
        return ctx.width;
      },
      get height() {
        return ctx.height;
      },
      get audio() {
        return ctx.audio;
      },
      get juice() {
        return ctx.juice;
      },
      get beat() {
        return ctx.beat;
      },
      get isSlowMo() {
        return ctx.isSlowMo;
      },
      get combo() {
        return ctx.combo;
      },
      get maxCombo() {
        return ctx.maxCombo;
      },
      get mistakes() {
        return ctx.mistakes;
      },
      get maxMistakes() {
        return ctx.maxMistakes;
      },
      get progress() {
        return ctx.progress;
      },
      get isPointerHeld() {
        return ctx.isPointerHeld;
      },
      setProgress: () => {
        // 总进度由 Remix 统一按总拍数推进
      },
      addCombo: (popupText?: string, x?: number, y?: number, color?: string) =>
        ctx.addCombo(popupText, x, y, color),
      resetCombo: () => ctx.resetCombo(),
      damage: (reason: string, popupText?: string, x?: number, y?: number) =>
        ctx.damage(reason, popupText, x, y),
      flashCommand: (text: string, color?: string, dur?: number) =>
        ctx.flashCommand(text, color, dur),
      win: () => {
        ctx.addCombo('⚡ 提前满贯!', ctx.width / 2, 240, '#FFBE0B');
        this.advanceStage(ctx);
      },
      fail: (reason: string) => {
        ctx.damage(reason, '💥 混音失误!', ctx.width / 2, 340);
      },
    };
  }

  private advanceStage(ctx: LevelContext): void {
    this.stageIdx += 1;
    if (this.stageIdx >= this.totalStages) {
      ctx.beat.clearListeners();
      ctx.beat.suppressGroove = false;
      ctx.setProgress(1);
      ctx.win(
        '节奏天国·人间节拍器真神',
        '126 BPM 六段混音无缝切换全部踩在点上，你的手指已经长出了独立乐感！'
      );
      return;
    }

    const alignedNext = Math.ceil(ctx.beat.beat);
    this.nextSwitchBeat = alignedNext + this.beatsPerStage;
    this.enterCurrentStage(ctx, false);
  }

  public onPointerDown(ctx: LevelContext, x: number, y: number): void {
    this.currentSub().onPointerDown(this.wrapContext(ctx), x, y);
  }

  public onPointerUp(ctx: LevelContext, x: number, y: number): void {
    this.currentSub().onPointerUp(this.wrapContext(ctx), x, y);
  }

  public onUpdate(ctx: LevelContext, dt: number): void {
    const b = ctx.beat.beat;
    const totalBeats = this.totalStages * this.beatsPerStage;
    const elapsed = Math.max(0, b - this.startBeat);
    ctx.setProgress(Math.min(1, elapsed / totalBeats));

    if (b >= this.nextSwitchBeat) {
      ctx.addCombo('🎵 过门换关!', ctx.width / 2, 235, '#06D6A0');
      this.advanceStage(ctx);
      return;
    }

    this.currentSub().onUpdate(this.wrapContext(ctx), dt);
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const sub = this.currentSub();
    sub.onRender(this.wrapContext(ctx), g);

    const beatsLeft = Math.max(0, Math.ceil(this.nextSwitchBeat - ctx.beat.beat));
    drawCard(g, 58, 806, ctx.width - 116, 28, 13, '#2B193D', 3, 2.5);
    drawOutlinedText(
      g,
      `👑 REMIX ${this.stageIdx + 1}/${this.totalStages} · ${sub.meta.title} (剩 ${beatsLeft} 拍换关)`,
      ctx.width / 2,
      820,
      '900 11.5px "PingFang SC", sans-serif',
      '#FFD166',
      3
    );
  }
}
