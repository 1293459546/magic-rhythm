import { drawBeatCueBar, drawCard, drawOutlinedText, INK, roundRectPath } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type RunnerSpeed = 'NORMAL_4' | 'EXPRESS_2' | 'SLOW_BOSS_5';

interface ElevatorRunner {
  kind: RunnerSpeed;
  spawnBeat: number;
  arriveBeat: number;
  icon: string;
  name: string;
  saved: boolean;
  resolved: boolean;
}

/**
 * 第 9 关（全新脑洞关卡）：《电梯卡点侠》
 * 致敬《节奏天国·赛博拍照快门 Freeze Frame》不同车速听音预判卡点！
 * - 普通同事（3步脚步音）：1(哒) - 2(哒) - 3(哒) -> 【第 4 拍】冲到门口准点按开门键！
 * - 闪电外卖侠（高音双喇叭）：1(哔-哔!) -> 【第 2 拍】1拍瞬间闪现到门口立刻按开门！
 * - 端咖啡慢动作总监（跨小节慢步）：1(咳~) - 3(嗯~) -> 【第 5 拍(下小节重拍)】慢悠悠走到门口再按！
 */
export class Level9ElevatorHero implements ILevel {
  public readonly meta: LevelMeta = {
    id: 9,
    title: '电梯卡点侠',
    subtitle: '听来人快慢脚步，冲到门缝那一拍准点按开门',
    promptText: '卡拍挡门！',
    controlHint: '同事第【4】拍到；双喇叭外卖第【2】拍闪到；慢总监跨拍【5】到！',
    archetype: '多速听音预判',
    bpm: 122,
    groove: 'march',
    accentColor: '#10B981',
    bgTint: '#D1FAE5',
    icon: '🚪',
    maxMistakes: 3,
  };

  private schedulePlan: RunnerSpeed[] = [
    'NORMAL_4',
    'NORMAL_4',
    'EXPRESS_2',
    'NORMAL_4',
    'SLOW_BOSS_5',
    'EXPRESS_2',
    'SLOW_BOSS_5',
  ];

  private idx = 0;
  private runner!: ElevatorRunner;
  private savedCount = 0;
  private doorOpenAnim = 0;

  public onEnter(ctx: LevelContext): void {
    this.idx = 0;
    this.savedCount = 0;
    this.doorOpenAnim = 0;
    ctx.setProgress(0);

    const start = Math.ceil(ctx.beat.beat);
    this.spawnRunner(start, this.schedulePlan[0]);

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      if (!this.runner || this.runner.resolved) return;
      const rel = b - this.runner.spawnBeat;

      if (this.runner.kind === 'NORMAL_4') {
        if (rel === 0 || rel === 1 || rel === 2) {
          ctx.audio.playCuePip(659.25, 0.2);
        }
      } else if (this.runner.kind === 'EXPRESS_2') {
        // 闪电外卖骑手：第0拍 + 第0.5拍高音双喇叭 "哔-哔!" -> 第1拍(即第2拍数)瞬间到！
        if (rel === 0) ctx.audio.playKiKiCue(false);
        else if (rel === 0.5) ctx.audio.playKiKiCue(true);
      } else if (this.runner.kind === 'SLOW_BOSS_5') {
        // 慢动作端咖啡大老板：每 2 拍才迈一步低沉大提琴音 (0, 2 -> 4拍到！)
        if (rel === 0) ctx.audio.playCuePip(261.63, 0.25);
        else if (rel === 2) ctx.audio.playCuePip(329.63, 0.25);
        else if (rel === 3) ctx.audio.playCuePip(392.0, 0.22);
      }
    });
  }

  private spawnRunner(startBeat: number, kind: RunnerSpeed): void {
    if (kind === 'NORMAL_4') {
      this.runner = {
        kind,
        spawnBeat: startBeat,
        arriveBeat: startBeat + 3, // 1, 2, 3, 【4!】
        icon: '🏃‍♂️',
        name: '狂奔同事(第4拍到)',
        saved: false,
        resolved: false,
      };
    } else if (kind === 'EXPRESS_2') {
      this.runner = {
        kind,
        spawnBeat: startBeat,
        arriveBeat: startBeat + 1, // 1(哔哔!), 【2!】
        icon: '🛵',
        name: '闪电外卖王(第2拍秒到!)',
        saved: false,
        resolved: false,
      };
    } else {
      this.runner = {
        kind,
        spawnBeat: startBeat,
        arriveBeat: startBeat + 4, // 1, 2, 3, 4, 【5!跨小节重拍】
        icon: '☕',
        name: '太空步总监(慢走第5拍到!)',
        saved: false,
        resolved: false,
      };
    }
  }

  public onPointerDown(ctx: LevelContext): void {
    if (this.runner.resolved) return;
    this.doorOpenAnim = 0.45;
    ctx.audio.playTap(1.2);

    const { result } = ctx.beat.judge(this.runner.arriveBeat, 0.27, 0.44);
    if (result !== 'MISS') {
      this.runner.resolved = true;
      this.runner.saved = true;
      this.savedCount += 1;

      ctx.audio.playCoin();
      ctx.juice.hitstop(0.05);
      ctx.juice.shake(6);
      ctx.juice.burst(ctx.width / 2, 430, '#10B981', 18, 240, 'star');
      ctx.addCombo(
        result === 'PERFECT' ? '🚪 神级卡点开门!!' : '👍 好人一生平安!',
        ctx.width / 2,
        310,
        '#059669'
      );
      ctx.setProgress(Math.min(1, this.savedCount / this.schedulePlan.length));
      return;
    }

    // 按太早（比如慢动作总监还在半路你就按开门，门开了又合上直接夹洒热美式！）
    if (ctx.beat.beat < this.runner.arriveBeat - 0.44) {
      this.runner.resolved = true;
      ctx.damage(
        this.runner.kind === 'SLOW_BOSS_5'
          ? '总监端着热美式太空步还没走到呢，你提前按完开门键电梯门正好合上夹了总监一脸咖啡！'
          : '开门键按早了一拍，电梯门二次回弹把同事脑袋夹成了扁平足！',
        '🚪 抢拍关门夹人啦!!',
        ctx.width / 2,
        330
      );
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.doorOpenAnim > 0) this.doorOpenAnim = Math.max(0, this.doorOpenAnim - dt);

    const b = ctx.beat.beat;
    const r = this.runner;

    if (!r.resolved && b > r.arriveBeat + 0.44) {
      r.resolved = true;
      const dead = ctx.damage(
        `${r.name}都冲到电梯门上了你还没按开门，砰的一声在不锈钢门上撞出了人形拓印！`,
        '💥 晚拍撞门上啦! -1❤️',
        ctx.width / 2,
        340
      );
      if (dead) return;
    }

    if (r.resolved && b >= r.arriveBeat + 1.0) {
      this.idx += 1;
      if (this.idx >= this.schedulePlan.length) {
        ctx.win('写字楼金牌电梯门神', '不管是飙车外卖小哥还是太空步端咖啡总监，全被你卡拍迎进电梯！');
        return;
      }
      const nextBeat = Math.ceil(b + 0.4);
      const aligned = nextBeat % 2 === 0 ? nextBeat : nextBeat + 1;
      this.spawnRunner(aligned, this.schedulePlan[this.idx]);
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const r = this.runner;
    const rel = b - r.spawnBeat;

    g.fillStyle = '#F1F5F9';
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部对应速度的节拍灯条
    const cueLabels =
      r.kind === 'EXPRESS_2'
        ? ['1·哔-哔!', '2·【秒开!!】']
        : r.kind === 'SLOW_BOSS_5'
          ? ['1·慢步~', '2·端稳', '3·慢步~', '4·等一等', '5·【开门!】']
          : ['1·哒', '2·哒', '3·哒', '4·【开门!】'];
    const activeStep = Math.max(0, Math.min(cueLabels.length - 1, Math.floor(rel)));
    drawBeatCueBar(g, cx, 122, cueLabels, activeStep, pulse, cueLabels.length - 1);

    // 电梯门框 (y: 185 ~ 560)
    this.renderElevatorFrame(ctx, g, b, pulse);

    // 底部超大发光电梯【◄► 开门键】
    const nearArrive = !r.resolved && Math.abs(b - r.arriveBeat) <= 0.36;
    drawCard(
      g,
      82,
      625,
      ctx.width - 164,
      128,
      28,
      this.doorOpenAnim > 0 ? '#06D6A0' : nearArrive ? '#FFBE0B' : '#FFFFFF',
      6,
      3.5
    );
    drawOutlinedText(
      g,
      '◄ | ►',
      cx,
      674,
      '900 38px sans-serif',
      this.doorOpenAnim > 0 ? '#FFFFFF' : '#059669',
      5
    );
    g.fillStyle = INK;
    g.font = '900 14px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText('卡拍点击【开门挡门】', cx, 725);
  }

  private renderElevatorFrame(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    b: number,
    pulse: number
  ): void {
    const cx = ctx.width / 2;
    const ex = 44;
    const ey = 178;
    const ew = ctx.width - 88;
    const eh = 385;
    const r = this.runner;

    // 电梯外框与走廊纵深内部
    drawCard(g, ex, ey, ew, eh, 18, '#334155', 6, 3.5);
    roundRectPath(g, ex + 14, ey + 38, ew - 28, eh - 52, 10);
    g.save();
    g.clip();

    // 走廊地板透视线
    g.fillStyle = '#FFFBEB';
    g.fillRect(ex + 14, ey + 38, ew - 28, eh - 52);
    g.fillStyle = '#FDE68A';
    g.beginPath();
    g.moveTo(cx - 45, ey + 170);
    g.lineTo(cx + 45, ey + 170);
    g.lineTo(ex + ew, ey + eh);
    g.lineTo(ex, ey + eh);
    g.closePath();
    g.fill();

    // 冲刺来人按节拍由远及近放大！(t = 0 在走廊尽头, t = 1 冲到电梯门缝正面前！)
    const totalBeats = Math.max(1, r.arriveBeat - r.spawnBeat);
    const t = Math.max(0, Math.min(1.15, (b - r.spawnBeat) / totalBeats));
    const scale = 0.38 + t * 1.15;
    const ry = ey + 185 + t * 145 - pulse * 8;

    g.save();
    g.translate(cx, ry);
    g.scale(scale, scale);
    g.font = '68px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(r.icon, 0, 0);
    g.restore();

    // 来人头顶身份提示牌
    drawCard(g, cx - 96, ey + 52, 192, 28, 10, '#1E293B', 0, 0);
    g.fillStyle = '#FFD166';
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(r.name, cx, ey + 66);

    // 左右两扇随节拍缓缓合拢的不锈钢电梯门！
    const doorHalfW = (ew - 28) / 2;
    let gapHalf = 95; // 门缝半宽
    if (this.doorOpenAnim > 0 || r.saved) {
      gapHalf = 118;
    } else {
      // 随 t 接近 1.0，两扇门步步紧逼关向中央！
      gapHalf = Math.max(14, 108 - t * 82);
    }

    const innerLeft = ex + 14;
    const innerRight = ex + ew - 14;
    const leftDoorW = Math.max(8, cx - gapHalf - innerLeft);
    const rightDoorW = Math.max(8, innerRight - (cx + gapHalf));

    g.fillStyle = '#94A3B8';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.fillRect(innerLeft, ey + 38, leftDoorW, eh - 52);
    g.strokeRect(innerLeft, ey + 38, leftDoorW, eh - 52);

    g.fillRect(innerRight - rightDoorW, ey + 38, rightDoorW, eh - 52);
    g.strokeRect(innerRight - rightDoorW, ey + 38, rightDoorW, eh - 52);

    g.restore();

    // 电梯顶楼层液晶屏
    g.fillStyle = '#EF4444';
    g.font = '900 14px monospace';
    g.textAlign = 'center';
    g.fillText('▼ 18F · 早高峰满载预警', cx, ey + 21);
  }
}
