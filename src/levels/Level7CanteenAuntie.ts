import { drawBeatCueBar, drawCard, drawOutlinedText, INK } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type ScoopPattern = 'SINGLE_MEAT' | 'TRIPLE_SHAKE';

interface MeatTarget {
  launchBeat: number;
  catchBeat: number;
  label: string;
  state: 'PENDING' | 'CAUGHT' | 'DROPPED';
}

/**
 * 第 7 关（全新脑洞关卡）：《食堂抖勺姨》
 * 致敬《节奏天国·节奏叉子 Fork Lifter / 听音呼应 Call & Response》：
 * - 单块红烧肉（三拍子）：阿姨喊 1(来—) - 2(咯—) -> 玩家第【3】拍准点伸餐盘接住！
 * - 极限三连抖勺（半拍三连音呼应）：阿姨高速抖三下 1(抖)-1.5(抖)-2(抖) -> 玩家紧跟在【3 - 3.5 - 4】连点三下把抖掉的三颗狮子头全接进盘里！
 */
export class Level7CanteenAuntie implements ILevel {
  public readonly meta: LevelMeta = {
    id: 7,
    title: '食堂抖勺姨',
    subtitle: '听大妈抖勺节奏，复刻卡拍把抖掉的红烧肉全接住',
    promptText: '听音接肉！',
    controlHint: '单肉：来(1)-咯(2)-【接!(3)】；三连抖勺：听抖-抖-抖跟打【啪-啪-啪】',
    archetype: '听音呼应接物',
    bpm: 118,
    groove: 'funk',
    accentColor: '#EA580C',
    bgTint: '#FFEDD5',
    icon: '🍖',
    maxMistakes: 3,
  };

  private phraseList: ScoopPattern[] = [
    'SINGLE_MEAT',
    'SINGLE_MEAT',
    'TRIPLE_SHAKE',
    'SINGLE_MEAT',
    'TRIPLE_SHAKE',
    'TRIPLE_SHAKE',
  ];

  private phraseIdx = 0;
  private phraseStartBeat = 0;
  private currentPattern: ScoopPattern = 'SINGLE_MEAT';
  private meats: MeatTarget[] = [];
  private caughtTotal = 0;
  private requiredTotal = 12; // 3个单肉(3) + 3组三连(9) = 12块肉！
  private plateAnim = 0;
  private spoonShake = 0;

  public onEnter(ctx: LevelContext): void {
    this.phraseIdx = 0;
    this.caughtTotal = 0;
    this.plateAnim = 0;
    this.spoonShake = 0;
    ctx.setProgress(0);

    const start = Math.ceil(ctx.beat.beat);
    this.setupPhrase(start, this.phraseList[0]);

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      const rel = b - this.phraseStartBeat;

      if (this.currentPattern === 'SINGLE_MEAT') {
        if (rel === 0) {
          ctx.audio.playCuePip(523.25, 0.22); // "来—"
          this.spoonShake = 0.2;
        } else if (rel === 1) {
          ctx.audio.playCuePip(659.25, 0.24); // "咯—" (抛出!)
          this.spoonShake = 0.35;
        }
      } else {
        // TRIPLE_SHAKE: 0, 0.5, 1.0 三声急促抖勺音 -> 2.0, 2.5, 3.0 玩家三连接肉！
        if (rel === 0 || rel === 0.5 || rel === 1.0) {
          ctx.audio.playKiKiCue(rel > 0);
          this.spoonShake = 0.3;
        }
      }
    });
  }

  private setupPhrase(startBeat: number, pattern: ScoopPattern): void {
    this.phraseStartBeat = startBeat;
    this.currentPattern = pattern;

    if (pattern === 'SINGLE_MEAT') {
      this.meats = [
        {
          launchBeat: startBeat + 1,
          catchBeat: startBeat + 2,
          label: '🥩大块红烧肉',
          state: 'PENDING',
        },
      ];
    } else {
      this.meats = [
        { launchBeat: startBeat + 0, catchBeat: startBeat + 2.0, label: '🧆丸1', state: 'PENDING' },
        { launchBeat: startBeat + 0.5, catchBeat: startBeat + 2.5, label: '🧆丸2', state: 'PENDING' },
        { launchBeat: startBeat + 1.0, catchBeat: startBeat + 3.0, label: '🧆丸3', state: 'PENDING' },
      ];
    }
  }

  public onPointerDown(ctx: LevelContext): void {
    this.plateAnim = 0.25;
    ctx.audio.playTap(1.1);

    let best: MeatTarget | null = null;
    let bestDiff = Infinity;
    for (const m of this.meats) {
      if (m.state !== 'PENDING') continue;
      const d = Math.abs(ctx.beat.beat - m.catchBeat);
      if (d < bestDiff) {
        bestDiff = d;
        best = m;
      }
    }

    if (!best) return;

    const { result } = ctx.beat.judge(best.catchBeat, 0.24, 0.38);
    if (result !== 'MISS') {
      best.state = 'CAUGHT';
      this.caughtTotal += 1;

      ctx.audio.playCoin();
      ctx.juice.hitstop(0.035);
      ctx.juice.shake(5);
      ctx.juice.burst(ctx.width / 2, 595, '#F59E0B', 12, 200, 'star');
      ctx.addCombo(
        this.currentPattern === 'TRIPLE_SHAKE'
          ? '🧆 反抖勺神接!!'
          : result === 'PERFECT'
            ? '🥩 稳接大块红烧肉!'
            : '🍛 接进盘里!',
        ctx.width / 2,
        510,
        '#EA580C'
      );

      ctx.setProgress(Math.min(1, this.caughtTotal / this.requiredTotal));
    } else if (ctx.beat.beat < best.catchBeat - 0.38) {
      ctx.juice.popup(ctx.width / 2, 520, '端盘太早！听准节奏再伸盘！', '#94A3B8', 0.9);
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.plateAnim > 0) this.plateAnim = Math.max(0, this.plateAnim - dt);
    if (this.spoonShake > 0) this.spoonShake = Math.max(0, this.spoonShake - dt);

    const b = ctx.beat.beat;

    for (const m of this.meats) {
      if (m.state === 'PENDING' && b > m.catchBeat + 0.39) {
        m.state = 'DROPPED';
        const dead = ctx.damage(
          '没踩准大妈抖勺的节拍，到嘴的大块红烧肉啪叽掉回菜盆里了，碗里只剩两根青菜！',
          '😭 肉被大妈抖掉啦! -1❤️',
          ctx.width / 2,
          535
        );
        if (dead) return;
      }
    }

    // 每小节 4 拍结束后切入下一组抖勺
    if (b >= this.phraseStartBeat + 4) {
      this.phraseIdx += 1;
      if (this.phraseIdx >= this.phraseList.length || this.caughtTotal >= this.requiredTotal) {
        ctx.win('食堂鬼见愁·接肉仙人', '任凭大妈帕金森八倍抖勺，连一滴红烧肉汤汁都没漏出你的餐盘！');
        return;
      }
      this.setupPhrase(this.phraseStartBeat + 4, this.phraseList[this.phraseIdx]);
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const rel = b - this.phraseStartBeat;

    const grad = g.createLinearGradient(0, 0, 0, ctx.height);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(1, '#FED7AA');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部呼应节拍灯条
    const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
    const labels =
      this.currentPattern === 'TRIPLE_SHAKE'
        ? ['1·抖-抖!', '2·抖!(飞)', '3·啪-啪!', '4·啪!(三连)']
        : ['1·来—', '2·咯—(抛)', '3·【接肉!】', '4·真香~'];
    drawBeatCueBar(
      g,
      cx,
      122,
      labels,
      activeBeat,
      pulse,
      this.currentPattern === 'TRIPLE_SHAKE' ? 2 : 2
    );

    // 食堂窗口与抖勺阿姨
    this.renderAuntieWindow(ctx, g, pulse);

    // 空中按精确节拍抛物线飞行的红烧肉 / 三连狮子头
    for (let i = 0; i < this.meats.length; i++) {
      const m = this.meats[i];
      if (m.state !== 'PENDING') continue;
      if (b < m.launchBeat) continue;

      const dur = Math.max(0.5, m.catchBeat - m.launchBeat);
      const t = (b - m.launchBeat) / dur;
      const startX = cx + 38;
      const startY = 278;
      const targetX = cx + (i - (this.meats.length - 1) / 2) * 32;
      const targetY = 595;

      const x = startX + (targetX - startX) * t;
      const y = startY + (targetY - startY) * t - Math.sin(Math.min(1.1, t) * Math.PI) * 75;

      g.save();
      g.translate(x, y);
      g.rotate(t * 4);
      g.font = '38px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(this.currentPattern === 'TRIPLE_SHAKE' ? '🧆' : '🥩', 0, 0);
      g.restore();
    }

    // 下方不锈钢快餐盘 + 接肉判定高光圈
    this.renderLunchTray(ctx, g, pulse);

    g.fillStyle = '#7C2D12';
    g.font = '900 13.5px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(`🍛 餐盘已抢救红烧肉：${this.caughtTotal} / ${this.requiredTotal} 块`, cx, 792);
  }

  private renderAuntieWindow(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    pulse: number
  ): void {
    const cx = ctx.width / 2;
    drawCard(g, 28, 162, ctx.width - 56, 175, 20, '#FFFFFF', 5, 3.2);
    drawCard(g, 42, 172, ctx.width - 84, 30, 10, '#EA580C', 0, 0);
    g.fillStyle = '#FFFFFF';
    g.font = '900 13px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🏪 帕金森金牌打饭窗口 · 李阿姨', cx, 187);

    // 阿姨白帽与口罩萌脸
    g.save();
    g.translate(cx - 32, 265 + pulse * 4);
    g.beginPath();
    g.arc(0, -26, 24, Math.PI, 0);
    g.fillStyle = '#F8FAFC';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.fillStyle = '#FED7AA';
    g.fill();
    g.stroke();

    // 白口罩
    drawCard(g, -20, 2, 40, 20, 8, '#FFFFFF', 0, 2.5);
    g.restore();

    // 疯狂抖动的大铁勺！
    g.save();
    const jitter = this.spoonShake > 0 ? Math.sin(performance.now() * 0.12) * 10 : 0;
    g.translate(cx + 42 + jitter, 276 - jitter * 0.5);
    g.rotate(-0.2 + (this.spoonShake > 0 ? 0.25 : 0));
    drawCard(g, -46, -6, 52, 12, 5, '#94A3B8', 0, 2.8);
    g.beginPath();
    g.arc(16, 0, 24, 0, Math.PI);
    g.fillStyle = '#64748B';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  }

  private renderLunchTray(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    pulse: number
  ): void {
    const cx = ctx.width / 2;
    const ty = 610 - (this.plateAnim > 0 ? 14 : 0) + pulse * 3;

    // 接肉判定圈
    g.beginPath();
    g.ellipse(cx, ty - 14, 96, 30, 0, 0, Math.PI * 2);
    g.fillStyle = this.plateAnim > 0 ? 'rgba(6, 214, 160, 0.35)' : 'rgba(245, 158, 11, 0.18)';
    g.fill();
    g.setLineDash([8, 5]);
    g.lineWidth = 3;
    g.strokeStyle = this.plateAnim > 0 ? '#059669' : '#D97706';
    g.stroke();
    g.setLineDash([]);

    // 不锈钢分格快餐盘
    drawCard(g, cx - 115, ty, 230, 82, 20, '#E2E8F0', 6, 3.5);
    drawCard(g, cx - 102, ty + 10, 204, 62, 14, '#CBD5E1', 0, 2.5);

    // 盘里已经接到的红烧肉堆叠展示！
    const visibleMeats = Math.min(8, this.caughtTotal);
    g.font = '24px sans-serif';
    g.textAlign = 'center';
    for (let i = 0; i < visibleMeats; i++) {
      const mx = cx - 72 + (i % 4) * 48;
      const my = ty + 32 + Math.floor(i / 4) * 20;
      g.fillText(i % 2 === 0 ? '🥩' : '🧆', mx, my);
    }

    drawOutlinedText(
      g,
      '👆 卡拍点屏幕举盘接肉！',
      cx,
      ty + 112,
      '900 15px "PingFang SC", sans-serif',
      '#EA580C',
      4
    );
  }
}
