import { drawCard, drawOutlinedText, INK } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

interface ClockTarget {
  /** 指针到达该工位的精确目标拍数 */
  beat: number;
  /** 表盘刻度槽位（支持 0.5 半格对应紫粉反拍小人！） */
  slotStep: number;
  /** NORMAL=两拍一格蓝工牌, OFFBEAT_PAIR=奇奇高音双连击紫粉工牌 */
  kind: 'NORMAL' | 'OFFBEAT_1' | 'OFFBEAT_2';
  state: 'PENDING' | 'HIT' | 'MISSED';
}

/**
 * 第 6 关（全新核心代表作）：《夺命打卡钟》
 * 深度致敬《节奏天国·猴子时钟 Monkey Watch》旋转时钟玩法！
 * - 常规节奏：指针每拍走半圈格，每 2 拍（第 2、4、6... 拍）遇到蓝色打卡小人：滴 — 【啪！】 — 滴 — 【啪！】
 * - 反拍乱入（紫粉急件小人）：提前一拍喊出高音双响“急-急！(Ki-Ki!)”，紧接着正拍+半拍反拍打出【啪-啪！】双连击！
 * - 动态表盘旋转镜头：中后段整个大钟表会跟着指针动态偏转与微缩放，逼你用耳朵跟住律动盲打！
 */
export class Level6MonkeyClock implements ILevel {
  public readonly meta: LevelMeta = {
    id: 6,
    title: '夺命打卡钟',
    subtitle: '致敬旋转时钟：两拍一打卡，听“急急”打反拍双连！',
    promptText: '跟钟打卡！',
    controlHint: '常规：滴-【啪!】两拍一次；听“急-急!”立刻打【啪-啪!】双连',
    archetype: '旋转时钟反拍',
    bpm: 120,
    groove: 'clock',
    accentColor: '#8B5CF6',
    bgTint: '#EDE9FE',
    icon: '⏰',
    maxMistakes: 3,
  };

  private targets: ClockTarget[] = [];
  private baseBeat = 0;
  private hitCount = 0;
  private totalRequired = 12;
  private cameraRot = 0;
  private slapFlash = 0;

  public onEnter(ctx: LevelContext): void {
    this.hitCount = 0;
    this.cameraRot = 0;
    this.slapFlash = 0;
    ctx.setProgress(0);

    // 对齐偶数拍起手，第 +2 拍开始第一个蓝色打卡点
    const raw = Math.ceil(ctx.beat.beat);
    this.baseBeat = raw % 2 === 0 ? raw : raw + 1;
    this.buildClockChart(this.baseBeat);
    this.totalRequired = this.targets.length;

    // 注册半拍口令调度器：提前 1 拍为紫粉双连小人播放 "急-急!(Ki-Ki!)" 高音提示！
    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      for (const t of this.targets) {
        if (t.kind === 'OFFBEAT_1') {
          // 例如目标在 beat 8.0 & 8.5 -> 在 beat 7.0 和 7.5 喊出 "奇-奇!"
          if (b === t.beat - 1.0) {
            ctx.audio.playKiKiCue(false);
            ctx.juice.popup(ctx.width / 2, 200, '⚡ 急-急！(准备双连拍!)', '#D946EF', 1.05);
          } else if (b === t.beat - 0.5) {
            ctx.audio.playKiKiCue(true);
          }
        }
      }
    });
  }

  /**
   * 编排一段原汁原味的《猴子时钟》谱面：
   * 滴 - 啪(2) - 滴 - 啪(4) - 滴 - 啪(6) - [奇-奇!] - 啪(8)-啪(8.5) - 滴 - 啪(10) ...
   */
  private buildClockChart(base: number): void {
    this.targets = [];
    // 偶数拍槽位序列，穿插 3 组紫粉反拍双连击 (8&8.5, 14&14.5, 20&20.5)
    const doubleBeats = new Set([8, 14, 20]);
    let slotCursor = 1;

    for (let offset = 2; offset <= 22; offset += 2) {
      const b = base + offset;
      if (doubleBeats.has(offset)) {
        this.targets.push({
          beat: b,
          slotStep: slotCursor,
          kind: 'OFFBEAT_1',
          state: 'PENDING',
        });
        this.targets.push({
          beat: b + 0.5,
          slotStep: slotCursor + 0.5,
          kind: 'OFFBEAT_2',
          state: 'PENDING',
        });
      } else {
        this.targets.push({
          beat: b,
          slotStep: slotCursor,
          kind: 'NORMAL',
          state: 'PENDING',
        });
      }
      slotCursor += 1;
    }
  }

  public onPointerDown(ctx: LevelContext): void {
    this.slapFlash = 0.22;
    ctx.audio.playTap(1.15);

    // 寻找时间轴上最近的一个 PENDING 目标点
    let bestTarget: ClockTarget | null = null;
    let bestAbs = Infinity;

    for (const t of this.targets) {
      if (t.state !== 'PENDING') continue;
      const diff = Math.abs(ctx.beat.beat - t.beat);
      if (diff < bestAbs) {
        bestAbs = diff;
        bestTarget = t;
      }
    }

    if (!bestTarget) return;

    // 双连半拍间隔为 0.5 拍，采用 ±0.24 拍 PERFECT、±0.37 拍 GOOD 既宽容又不会串拍
    const { result } = ctx.beat.judge(bestTarget.beat, 0.24, 0.37);
    if (result !== 'MISS') {
      bestTarget.state = 'HIT';
      this.hitCount += 1;

      const isOffbeat = bestTarget.kind !== 'NORMAL';
      const isPerfect = result === 'PERFECT';

      ctx.audio.playSlap(false);
      ctx.juice.hitstop(isOffbeat ? 0.03 : 0.045);
      ctx.juice.shake(isPerfect ? 7 : 4);

      const pos = this.getSlotScreenPos(ctx, bestTarget.slotStep);
      ctx.juice.burst(
        pos.x,
        pos.y,
        isOffbeat ? '#E879F9' : '#FFBE0B',
        14,
        220,
        'star'
      );

      ctx.addCombo(
        isOffbeat
          ? bestTarget.kind === 'OFFBEAT_2'
            ? '⚡ 反拍双连 PERFECT!!'
            : '⚡ 急件连击!'
          : isPerfect
            ? '⏰ 准点打卡!!'
            : '👏 踩点打卡!',
        ctx.width / 2,
        235,
        isOffbeat ? '#D946EF' : '#FFBE0B'
      );

      ctx.setProgress(Math.min(1, this.hitCount / this.totalRequired));
    } else if (ctx.beat.beat < bestTarget.beat - 0.37) {
      ctx.resetCombo();
      ctx.juice.popup(ctx.width / 2, 240, '抢拍啦！等指针指到头顶！', '#94A3B8', 0.9);
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.slapFlash > 0) this.slapFlash = Math.max(0, this.slapFlash - dt);

    const b = ctx.beat.beat;

    // 还原《猴子时钟》精髓：第 4 次打卡后，整个大表盘开始跟随秒针动态偏转视角！
    const relBeat = Math.max(0, b - this.baseBeat);
    if (relBeat > 7) {
      const targetRot = Math.sin((relBeat - 7) * 0.35) * 0.58 - (relBeat - 7) * 0.06;
      this.cameraRot += (targetRot - this.cameraRot) * Math.min(1, dt * 3.5);
    }

    // 检查是否有漏拍错过的工位小人
    for (const t of this.targets) {
      if (t.state === 'PENDING' && b > t.beat + 0.38) {
        t.state = 'MISSED';
        const dead = ctx.damage(
          t.kind === 'NORMAL'
            ? '秒针指到工位没按打卡，09:00:01 迟到一秒全勤奖飞了！'
            : '紫粉急件小人喊了“急-急！”没跟上反拍双连击，考勤机冒烟了！',
          t.kind === 'NORMAL' ? '⏰ 漏拍迟到! -1❤️' : '⚡ 漏了反拍双连!',
          ctx.width / 2,
          245
        );
        if (dead) return;
      }
    }

    // 谱面结束结算
    const lastTarget = this.targets[this.targets.length - 1];
    if (lastTarget && b > lastTarget.beat + 1.0) {
      ctx.win('人体原子钟·踩点打卡王', '哪怕表盘天旋地转、反拍急件乱入，你也能闭眼卡准每一秒！');
    }
  }

  private getHandAngle(beat: number): number {
    // baseBeat 时指针在 slot 0 (12点方向 = -PI/2)
    // 每 2 拍顺时针走 1 个主刻度 (30° = PI/6)，即每 1 拍走 PI/12
    const steps = (beat - this.baseBeat) / 2;
    return -Math.PI / 2 + steps * ((Math.PI * 2) / 12);
  }

  private getSlotScreenPos(ctx: LevelContext, slotStep: number): { x: number; y: number } {
    const cx = ctx.width / 2;
    const cy = 485;
    const r = 136;
    const angle = -Math.PI / 2 + slotStep * ((Math.PI * 2) / 12) + this.cameraRot;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const cy = 485;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;

    // 梦幻紫金律动表盘背景
    const grad = g.createRadialGradient(cx, cy, 30, cx, cy, 440);
    grad.addColorStop(0, '#FAF5FF');
    grad.addColorStop(1, '#DDD6FE');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 背景同心节拍波纹圈
    for (let ring = 1; ring <= 3; ring++) {
      g.beginPath();
      g.arc(cx, cy, 90 * ring + pulse * 10, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(139, 92, 246, 0.12)';
      g.lineWidth = 3;
      g.stroke();
    }

    // 顶部口令提示卡
    const nextPending = this.targets.find((t) => t.state === 'PENDING');
    const isNextOffbeat = nextPending && nextPending.kind !== 'NORMAL';
    drawCard(
      g,
      28,
      114,
      ctx.width - 56,
      54,
      16,
      isNextOffbeat ? '#FAE8FF' : '#FFFFFF',
      3,
      2.8
    );
    g.fillStyle = isNextOffbeat ? '#A21CAF' : INK;
    g.font = '900 14px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      isNextOffbeat
        ? '⚡ 紫粉急件出现！听“急-急”打【啪-啪】反拍双连！'
        : '⏰ 跟着钟摆：滴(预备) — 【啪!(正拍击掌打卡)】',
      cx,
      141
    );

    // ======= 旋转大表盘主体（带动态视角旋转与节拍Q弹缩放！） =======
    g.save();
    const zoom = (Math.abs(this.cameraRot) > 0.08 ? 1.05 : 1.0) + pulse * 0.025;
    g.translate(cx, cy);
    g.scale(zoom, zoom);
    g.rotate(this.cameraRot);

    // 表盘外框阴影与金边圆盘
    g.beginPath();
    g.arc(0, 6, 166, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();

    g.beginPath();
    g.arc(0, 0, 166, 0, Math.PI * 2);
    g.fillStyle = '#FFBE0B';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, 148, 0, Math.PI * 2);
    g.fillStyle = '#FFFDF7';
    g.fill();
    g.lineWidth = 3;
    g.stroke();

    // 表盘中央 08:59 电子屏
    drawCard(g, -54, -56, 108, 30, 10, '#1E1E2C', 0, 0);
    g.fillStyle = '#06D6A0';
    g.font = '900 14px monospace';
    g.textAlign = 'center';
    g.fillText('08:59:59', 0, -40);

    // 12 个基础整点刻度圆孔
    for (let s = 0; s < 12; s++) {
      const ang = -Math.PI / 2 + (s * Math.PI * 2) / 12;
      const sx = Math.cos(ang) * 124;
      const sy = Math.sin(ang) * 124;
      g.beginPath();
      g.arc(sx, sy, 9, 0, Math.PI * 2);
      g.fillStyle = '#E2E8F0';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#94A3B8';
      g.stroke();
    }

    // 绘制即将到来和刚打完的打卡小人（类似《猴子时钟》从表盘孔探出头！）
    for (const t of this.targets) {
      // 只显示当前窗口附近 (-2.5拍 ~ +6拍) 的槽位避免绕圈重叠
      if (t.beat < b - 2.2 || t.beat > b + 6.5) continue;

      const ang = -Math.PI / 2 + (t.slotStep * Math.PI * 2) / 12;
      const r = t.kind === 'OFFBEAT_2' ? 124 : 124;
      const mx = Math.cos(ang) * r;
      const my = Math.sin(ang) * r;

      this.drawClockWorkerNode(g, mx, my, t, b, pulse);
    }

    // 中心旋转巨型考勤秒针（支持阶跃机械感 + 击掌发光！）
    const handAngle = this.getHandAngle(b);
    g.save();
    g.rotate(handAngle);

    // 指针尾端配重
    drawCard(g, -28, -7, 28, 14, 6, '#EF476F', 0, 2.5);
    // 指针主杆
    drawCard(g, 0, -6, 114, 12, 6, this.slapFlash > 0 ? '#06D6A0' : '#EF476F', 0, 2.8);
    // 指针尖端大巴掌准星圈
    g.beginPath();
    g.arc(124, 0, this.slapFlash > 0 ? 22 : 17, 0, Math.PI * 2);
    g.fillStyle = this.slapFlash > 0 ? 'rgba(6, 214, 160, 0.45)' : 'rgba(255, 190, 11, 0.28)';
    g.fill();
    g.lineWidth = 3.5;
    g.strokeStyle = this.slapFlash > 0 ? '#059669' : '#FB5607';
    g.stroke();
    g.restore();

    // 中心轴帽
    g.beginPath();
    g.arc(0, 0, 15, 0, Math.PI * 2);
    g.fillStyle = '#7209B7';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();

    g.restore();
    // ======= 表盘结束 =======

    // 底部操作说明与已打卡计数
    drawCard(g, 44, 756, ctx.width - 88, 46, 15, '#2B193D', 4, 3);
    g.fillStyle = '#FFD166';
    g.font = '900 14px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(`🎵 已准点打卡：${this.hitCount} / ${this.totalRequired} 人`, cx, 779);
  }

  private drawClockWorkerNode(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    t: ClockTarget,
    currentBeat: number,
    pulse: number
  ): void {
    const isOff = t.kind !== 'NORMAL';
    const isReady = t.state === 'PENDING' && Math.abs(currentBeat - t.beat) < 0.45;

    g.save();
    g.translate(x, y);
    // 抵消表盘旋转让小人脑袋始终朝上好认！
    g.rotate(-this.cameraRot);
    const popScale =
      t.state === 'HIT'
        ? 1.18
        : isReady
          ? 1.12 + pulse * 0.12
          : 0.96 + pulse * 0.05;
    g.scale(popScale, popScale);

    const radius = isOff ? 17 : 20;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fillStyle =
      t.state === 'HIT'
        ? '#06D6A0'
        : t.state === 'MISSED'
          ? '#94A3B8'
          : isOff
            ? '#D946EF'
            : '#3A86FF';
    g.fill();
    g.lineWidth = 2.8;
    g.strokeStyle = INK;
    g.stroke();

    g.font = isOff ? '14px sans-serif' : '16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const icon =
      t.state === 'HIT' ? '🙌' : t.state === 'MISSED' ? '😭' : isOff ? '⚡' : '🙋';
    g.fillText(icon, 0, 1);
    g.restore();
  }
}
