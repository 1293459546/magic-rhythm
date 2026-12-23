import {
  drawActionLines,
  drawBeatCueBar,
  drawCard,
  drawWorkerAvatar,
  INK,
  roundRectPath,
} from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type PhraseKind = 'STANDARD_4' | 'FEINT_4' | 'QUICK_2';

interface SlashPhrase {
  kind: PhraseKind;
  startBeat: number;
  strikeBeat: number;
  resolved: boolean;
  caught: boolean;
  bonked: boolean;
}

const PHRASE_ORDER: PhraseKind[] = [
  'STANDARD_4',
  'STANDARD_4',
  'FEINT_4',
  'QUICK_2',
  'STANDARD_4',
  'FEINT_4',
];

/**
 * 第 1 关（节拍重构版）：《空手接白刃》
 * 致敬《武士斩鬼》/《空手道家》：严格踩太鼓 4 拍子口令：1(嘿) - 2(哈) - 3(咻) - 【4·夹住！】
 * 混入第2拍假动作虚晃斩、以及“奇奇”双响快刀斩！
 */
export class Level1BladeCatch implements ILevel {
  public readonly meta: LevelMeta = {
    id: 1,
    title: '空手接白刃',
    subtitle: '听太鼓口令，第4拍刀落瞬间卡拍夹住',
    promptText: '卡拍夹刀！',
    controlHint: '听口令 1-2-3-【4!】正拍点击夹住大刀',
    archetype: '太鼓四拍卡点',
    bpm: 118,
    groove: 'taiko',
    accentColor: '#EF476F',
    bgTint: '#FFE5EC',
    icon: '⚔️',
    maxMistakes: 3,
  };

  private targetCatches = 6;
  private catches = 0;
  private phraseCounter = 0;
  private phrase!: SlashPhrase;

  private bladeY = 185;
  private clapTimer = 0;
  private numbCooldown = 0;

  public onEnter(ctx: LevelContext): void {
    this.catches = 0;
    this.phraseCounter = 0;
    this.bladeY = 185;
    this.clapTimer = 0;
    this.numbCooldown = 0;
    ctx.setProgress(0);

    const firstStart = Math.ceil(ctx.beat.beat);
    this.schedulePhrase(firstStart, 'STANDARD_4');

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      if (!this.phrase || this.phrase.resolved) return;
      const rel = b - this.phrase.startBeat;

      if (this.phrase.kind === 'STANDARD_4') {
        if (rel === 0) ctx.audio.playCuePip(523.25, 0.2);
        else if (rel === 1) ctx.audio.playCuePip(659.25, 0.2);
        else if (rel === 2) ctx.audio.playCuePip(783.99, 0.24);
      } else if (this.phrase.kind === 'FEINT_4') {
        if (rel === 0) ctx.audio.playCuePip(523.25, 0.2);
        else if (rel === 1) ctx.audio.playCuePip(311.13, 0.25); // 滑稽虚晃低音骗拍！
        else if (rel === 2) ctx.audio.playCuePip(783.99, 0.24);
      } else if (this.phrase.kind === 'QUICK_2') {
        // 猴子时钟式高音双连提示：奇-奇！(第0拍 + 第0.5拍) -> 第2拍快劈！
        if (rel === 0) ctx.audio.playKiKiCue(false);
        else if (rel === 0.5) ctx.audio.playKiKiCue(true);
        else if (rel === 1) ctx.audio.playCuePip(880, 0.22);
      }
    });
  }

  private schedulePhrase(startBeat: number, kind: PhraseKind): void {
    const strikeOffset = kind === 'QUICK_2' ? 2 : 3;
    this.phrase = {
      kind,
      startBeat,
      strikeBeat: startBeat + strikeOffset,
      resolved: false,
      caught: false,
      bonked: false,
    };
  }

  private nextPhrase(currentBeat: number): void {
    const nextStart = Math.max(Math.ceil(currentBeat + 0.6), this.phrase.strikeBeat + 1);
    // 对齐偶数拍让律动更舒服
    const aligned = nextStart % 2 === 0 ? nextStart : nextStart + 1;
    const kind = PHRASE_ORDER[this.phraseCounter % PHRASE_ORDER.length];
    this.schedulePhrase(aligned, kind);
  }

  public onPointerDown(ctx: LevelContext): void {
    if (this.numbCooldown > 0) {
      ctx.juice.popup(ctx.width / 2, 520, '抢拍手麻中！听准第4拍！', '#94A3B8', 0.9);
      return;
    }
    if (this.phrase.resolved) return;

    this.clapTimer = 0.28;
    ctx.audio.playSlap(false);

    const { result, deltaBeats } = ctx.beat.judge(this.phrase.strikeBeat, 0.28, 0.45);

    if (result !== 'MISS') {
      this.phrase.resolved = true;
      this.phrase.caught = true;
      this.bladeY = 505;
      this.catches += 1;
      this.phraseCounter += 1;

      const isPerfect = result === 'PERFECT';
      ctx.audio.playBladeClang(ctx.combo + 1);
      ctx.juice.hitstop(isPerfect ? 0.065 : 0.04);
      ctx.juice.shake(isPerfect ? 10 : 6);
      ctx.juice.flash('#FFF8DC', 0.32);
      ctx.juice.burst(ctx.width / 2, 502, '#FFD166', 18, 280, 'star');
      ctx.addCombo(
        isPerfect ? '🎵 PERFECT 踩拍夹刀!!' : deltaBeats < 0 ? '👏 略早 GOOD!' : '👏 略晚 GOOD!',
        ctx.width / 2,
        415,
        isPerfect ? '#FFBE0B' : '#06D6A0'
      );

      ctx.setProgress(Math.min(1, this.catches / this.targetCatches));
      return;
    }

    // 抢拍太早（比如被第2拍虚晃骗到了！）
    if (ctx.beat.beat < this.phrase.strikeBeat - 0.45) {
      this.numbCooldown = 0.42;
      ctx.resetCombo();
      const tricked =
        this.phrase.kind === 'FEINT_4' &&
        Math.abs(ctx.beat.beat - (this.phrase.startBeat + 1)) < 0.55;
      ctx.juice.popup(
        ctx.width / 2,
        455,
        tricked ? '🤣 第2拍是虚晃！第4拍才劈！' : '抢拍太早！跟住鼓点！',
        '#F72585',
        0.95
      );
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.clapTimer > 0) this.clapTimer = Math.max(0, this.clapTimer - dt);
    if (this.numbCooldown > 0) this.numbCooldown = Math.max(0, this.numbCooldown - dt);

    const b = ctx.beat.beat;
    const p = this.phrase;

    if (!p.resolved) {
      const rel = b - p.startBeat;
      const strikeOffset = p.strikeBeat - p.startBeat; // 3 或 2

      if (rel < 0) {
        this.bladeY = 185;
      } else if (rel < strikeOffset - 0.55) {
        // 蓄力阶段：按拍一格一格蓄势，如果是 FEINT_4 在第1拍猛地虚晃一下！
        if (p.kind === 'FEINT_4' && rel >= 1.0 && rel < 1.65) {
          this.bladeY = 278;
        } else {
          this.bladeY = 185 - Math.min(1, rel / strikeOffset) * 34;
        }
      } else {
        // 最后 0.55 拍高速垂直劈落，在 b === p.strikeBeat 时精准到达黄金夹刀点 y=505！
        const slashT = (rel - (strikeOffset - 0.55)) / 0.55;
        this.bladeY = 160 + slashT * (505 - 160);
      }

      // 超过判定晚窗口仍未夹住 -> 漏拍挨劈！
      if (b > p.strikeBeat + 0.45) {
        p.resolved = true;
        p.bonked = true;
        this.bladeY = 580;
        this.phraseCounter += 1;
        const dead = ctx.damage(
          '漏掉了第4拍重鼓点，大侠卡着节拍一刀把你刘海削平了！',
          '💥 漏拍挨劈!! -1❤️',
          ctx.width / 2,
          500
        );
        if (dead) return;
      }
    } else {
      // 结算演出停留 0.85 拍后进入下一乐句
      if (b >= p.strikeBeat + 0.85) {
        if (this.catches >= this.targetCatches) {
          ctx.win('太鼓达人·空手接刃宗师', '闭着眼睛听太鼓 1-2-3-4 都能刀刀精准夹住！');
          return;
        }
        this.nextPhrase(b);
      }
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;

    const grad = g.createLinearGradient(0, 0, 0, ctx.height);
    grad.addColorStop(0, '#FFF0F3');
    grad.addColorStop(1, '#FFE5D9');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    drawActionLines(g, cx, 500, ctx.beat.beat * 0.5, 'rgba(239, 71, 111, 0.06)');

    // 顶部《节奏天国》四拍口令灯条
    const p = this.phrase;
    const relBeat = Math.floor(ctx.beat.beat - p.startBeat);
    const labels =
      p.kind === 'QUICK_2'
        ? ['1·急急!', '2·蓄势!', '3·快夹!!']
        : p.kind === 'FEINT_4'
          ? ['1·嘿', '2·虚晃!', '3·咻', '4·夹刀!']
          : ['1·嘿', '2·哈', '3·咻', '4·夹刀!'];
    const activeIdx = Math.max(-1, Math.min(labels.length - 1, relBeat));
    drawBeatCueBar(g, cx, 122, labels, activeIdx, pulse, labels.length - 1);

    // 大侠角色（随节拍律动点头）
    this.drawSwordsman(g, cx, 192 + pulse * 4, p);

    // 黄金夹刀线 (y = 505)
    const distToBeat = Math.abs(ctx.beat.beat - p.strikeBeat);
    const inSweet = !p.resolved && distToBeat <= 0.38;
    g.save();
    roundRectPath(g, 56, 462, ctx.width - 112, 86, 22);
    g.fillStyle = inSweet ? 'rgba(255, 190, 11, 0.36)' : 'rgba(255, 190, 11, 0.12)';
    g.fill();
    g.setLineDash([8, 6]);
    g.lineWidth = inSweet ? 4 : 2.5;
    g.strokeStyle = inSweet ? '#FF2A55' : '#F59E0B';
    g.stroke();
    g.restore();

    g.fillStyle = inSweet ? '#E11D48' : 'rgba(180, 83, 9, 0.65)';
    g.font = '900 13px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(inSweet ? '🎵 正拍到了！夹！！' : '--- 正拍黄金夹刀线 ---', cx, 505);

    // 大白刃绘制
    this.drawGiantBlade(g, cx, this.bladeY, p.caught);

    // 打工人角色（随节拍点头晃动！）
    const mood = p.bonked
      ? 'ko'
      : p.caught
        ? 'cool'
        : this.numbCooldown > 0 || distToBeat < 0.6
          ? 'panic'
          : 'normal';
    drawWorkerAvatar(g, cx, 650, 1.22, mood, pulse);

    const isClapped = p.caught || this.clapTimer > 0.08;
    const spread = isClapped ? 16 : this.numbCooldown > 0 ? 52 : 96 - pulse * 6;
    this.drawPalm(g, cx - spread, 505, -1, this.numbCooldown > 0);
    this.drawPalm(g, cx + spread, 505, 1, this.numbCooldown > 0);

    // 底部进度球
    for (let i = 0; i < this.targetCatches; i++) {
      const bx = cx - ((this.targetCatches - 1) * 32) / 2 + i * 32;
      const by = 774;
      g.beginPath();
      g.arc(bx, by, 10, 0, Math.PI * 2);
      g.fillStyle = i < this.catches ? '#06D6A0' : '#FFFFFF';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = INK;
      g.stroke();
    }
  }

  private drawSwordsman(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    p: SlashPhrase
  ): void {
    g.save();
    g.translate(cx, cy);
    g.beginPath();
    g.arc(0, 0, 25, 0, Math.PI * 2);
    g.fillStyle = '#FFD6A5';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();

    g.fillStyle = p.kind === 'QUICK_2' ? '#7209B7' : '#EF476F';
    g.fillRect(-25, -15, 50, 9);
    g.strokeRect(-25, -15, 50, 9);

    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(-15, -4);
    g.lineTo(-4, 1);
    g.moveTo(15, -4);
    g.lineTo(4, 1);
    g.stroke();

    g.beginPath();
    g.moveTo(0, 9);
    g.quadraticCurveTo(-12, 6, -16, 15);
    g.moveTo(0, 9);
    g.quadraticCurveTo(12, 6, 16, 15);
    g.stroke();
    g.restore();
  }

  private drawGiantBlade(
    g: CanvasRenderingContext2D,
    cx: number,
    tipY: number,
    caught: boolean
  ): void {
    const topY = 200;
    const bladeLen = Math.max(65, tipY - topY);
    g.save();
    if (caught) {
      g.translate(Math.sin(performance.now() * 0.08) * 2.5, 0);
    }
    drawCard(g, cx - 8, topY - 32, 16, 30, 4, '#7F1D1D', 0, 2.5);
    drawCard(g, cx - 22, topY - 6, 44, 10, 4, '#F59E0B', 0, 2.5);

    g.beginPath();
    g.moveTo(cx - 15, topY + 4);
    g.lineTo(cx + 15, topY + 4);
    g.lineTo(cx + 19, topY + bladeLen - 26);
    g.lineTo(cx, tipY);
    g.lineTo(cx - 19, topY + bladeLen - 26);
    g.closePath();

    const bladeGrad = g.createLinearGradient(cx - 18, 0, cx + 18, 0);
    bladeGrad.addColorStop(0, '#E2E8F0');
    bladeGrad.addColorStop(0.5, '#FFFFFF');
    bladeGrad.addColorStop(1, '#94A3B8');
    g.fillStyle = bladeGrad;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  }

  private drawPalm(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    dir: -1 | 1,
    numb: boolean
  ): void {
    g.save();
    g.translate(x, y);
    roundRectPath(g, -13, -34, 26, 68, 12);
    g.fillStyle = numb ? '#FCA5A5' : '#FFD6A5';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.arc(dir * 12, -8, 8, 0, Math.PI * 2);
    g.fillStyle = numb ? '#FCA5A5' : '#FFD6A5';
    g.fill();
    g.stroke();
    g.restore();
  }
}
